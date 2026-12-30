// The page a customer sees after scanning the QR on their table: menu, cart, pay, follow the order.
import { useState, useEffect } from 'react';
import { api } from './api';
import { foodIcon, colorClass } from './effects';

const rupees = n => '₹' + Number(n).toLocaleString('en-IN');
const store = {
  get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } }
};
const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = resolve;
  s.onerror = () => { s.remove(); reject(new Error('Could not load the payment screen. Check your internet and try again.')); };
  document.body.appendChild(s);
});
const STEPS = ['Pending', 'Preparing', 'Ready', 'Served'];
const PROGRESS = { Pending: 'Sent to the kitchen', Preparing: 'Being prepared', Ready: 'Ready, coming to your table', Served: 'Served. Enjoy!', Cancelled: 'Cancelled. Please speak to a staff member about your refund.' };

export default function Customer({ token }) {
  const key = `checkout-${token}`;
  const [info, setInfo] = useState(null);
  const [cart, setCart] = useState({});
  const [cat, setCat] = useState('All');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState(() => store.get(key));
  const [order, setOrder] = useState(null);
  const [waiting, setWaiting] = useState(false);   // payment made, confirmation on the way

  useEffect(() => { api(`/public/table/${token}`).then(setInfo).catch(e => setError(e.message)); }, [token]);

  // Follow the latest checkout: it may have been paid even if this page was reloaded or closed
  useEffect(() => {
    if (!ref) return;
    let stop = false;
    const check = () => api(`/public/checkout/${ref}`).then(o => { if (!stop) { setOrder(o); if (o.paid) { setWaiting(false); setCart({}); } } })
      .catch(e => { if (!stop && /not found/i.test(e.message)) forget(); });
    check();
    const t = setInterval(check, 4000);
    return () => { stop = true; clearInterval(t); };
  }, [ref]);

  const forget = () => { store.set(key, ''); setRef(''); setOrder(null); setWaiting(false); };
  const change = (item, d) => setCart(c => {
    const q = (c[item._id]?.quantity || 0) + d, n = { ...c };
    if (q <= 0) delete n[item._id]; else n[item._id] = { item, quantity: Math.min(q, 50), notes: c[item._id]?.notes || '' };
    return n;
  });
  const lines = Object.values(cart);
  const total = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);

  const pay = async () => {
    setError(''); setBusy(true);
    try {
      await loadRazorpay();
      const c = await api(`/public/table/${token}/checkout`, { method: 'POST', body: { name, items: lines.map(l => ({ menuItemId: l.item._id, quantity: l.quantity, notes: l.notes })) } });
      store.set(key, c.ref); setOrder(null); setRef(c.ref);
      const rz = new window.Razorpay({
        key: c.keyId, order_id: c.rzpOrderId, amount: c.amount, currency: 'INR', name: c.cafeName,
        description: `Table ${c.table}`, prefill: { name }, theme: { color: '#12806f' }, timeout: 600,
        handler: async r => {
          setWaiting(true);
          try { const o = await api(`/public/checkout/${c.ref}/verify`, { method: 'POST', body: r }); setOrder(o); if (o.paid) { setWaiting(false); setCart({}); } }
          catch { /* the status check above and the server keep trying */ }
          setBusy(false);
        },
        modal: { ondismiss: () => setBusy(false) }
      });
      rz.on('payment.failed', r => setError(r.error?.description || 'Payment failed. You have not been charged for this order. Please try again.'));
      rz.open();
    } catch (e) { setError(e.message); setBusy(false); }
  };

  if (order?.paid) return (
    <main><div className="success" role="status">
      <div className="tick" aria-hidden="true">✓</div>
      <h2>Order placed</h2>
      <p className="big">{rupees(order.amount)}</p>
      <p className="hint">Paid. Table {order.table} · Bill {order.billNo}</p>
      <p><b key={order.status}>{PROGRESS[order.status]}</b></p>
      {STEPS.includes(order.status) && <div className="steps" aria-hidden="true">{STEPS.map((s, i) => <span key={s} className={i <= STEPS.indexOf(order.status) ? 'done' : ''}><i>{['🧾', '👨‍🍳', '🛎️', '😋'][i]}</i>{s === 'Pending' ? 'Sent' : s}</span>)}</div>}
      <p className="hint">{order.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</p>
      <button onClick={() => { forget(); setCart({}); }}>Order something more</button>
    </div></main>
  );
  if (waiting) return <main><div className="success" role="status"><h2>Confirming your payment…</h2><p className="hint">Your order is placed automatically once the payment is confirmed. Please don't pay again.</p></div></main>;
  if (!info) return <main>{error ? <div className="err" role="alert">{error}</div> : <p className="empty">Loading the menu…</p>}</main>;

  const cats = ['All', ...new Set(info.menu.map(m => m.category))];
  return (
    <>
      <header className="top"><h1>{info.cafeName}</h1><span>Table {info.table}</span></header>
      <main>
        <div className="hero">
          <div><h2>Hungry? Order from your seat</h2><p>Pick your favourites, pay, and we bring them to table {info.table}.</p></div>
          <div className="herofood" aria-hidden="true"><span>☕</span><span>🥪</span><span>🍰</span></div>
        </div>
        {!info.payments && <div className="err">Online ordering is not available right now. Please order with a staff member.</div>}
        <div className="split">
          <section>
            <div className="chips">{cats.map(c => <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
            <div className="menu" key={cat}>{info.menu.filter(m => cat === 'All' || m.category === cat).map(m => (
              <div className={`item ${colorClass(m.category)}`} key={m._id}>
                <span className="food" aria-hidden="true">{foodIcon(m)}</span><b>{m.name}</b><small>{m.description}</small>
                <div className="row"><span>{rupees(m.price)}</span><button onClick={() => change(m, 1)}>Add</button></div>
              </div>))}</div>
          </section>
          <aside className="panel" id="cart">
            <h3>Your order</h3>
            {!lines.length && <p className="empty">Add something from the menu.</p>}
            {lines.map(l => (
              <div className="line" key={l.item._id}>
                <div className="row"><b>{l.item.name}</b>
                  <div className="qty"><button className="ghost" onClick={() => change(l.item, -1)} aria-label={`Remove one ${l.item.name}`}>−</button>
                    <span className="bump" key={l.quantity}>{l.quantity}</span><button className="ghost" onClick={() => change(l.item, 1)} aria-label={`Add one ${l.item.name}`}>+</button></div></div>
                <input placeholder="Note for the kitchen" maxLength="200" value={l.notes}
                  onChange={e => setCart(c => ({ ...c, [l.item._id]: { ...l, notes: e.target.value } }))} />
              </div>))}
            {!!lines.length && <input placeholder="Your name (optional)" maxLength="40" value={name} onChange={e => setName(e.target.value)} style={{ marginTop: '.6rem' }} />}
            <div className="total"><span>Total</span><span className="bump" key={total}>{rupees(total)}</span></div>
            {error && <div className="err" role="alert">{error}</div>}
            <button style={{ width: '100%' }} disabled={!lines.length || busy || !info.payments} onClick={pay}>{busy ? 'Opening payment…' : 'Pay and place order'}</button>
          </aside>
        </div>
        {!!lines.length && <a className="cartbar" href="#cart">View order · {lines.reduce((s, l) => s + l.quantity, 0)} item(s) · {rupees(total)}</a>}
      </main>
    </>
  );
}
