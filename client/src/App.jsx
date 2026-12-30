import { useState, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from './api';
import Customer from './Customer';
import TableQRs from './TableQRs';
import { foodIcon } from './effects';

const rupees = n => '₹' + Number(n).toLocaleString('en-IN');
const ci = c => [...String(c)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 6;
const time = d => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function usePoll(fn, ms = 3000) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [at, setAt] = useState(null);
  const load = useCallback(() => fn().then(d => { setData(d); setError(''); setAt(new Date()); }).catch(e => setError(e.message)), [fn]);
  useEffect(() => {
    load();
    const t = setInterval(load, ms);
    const wake = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', wake); window.addEventListener('focus', wake);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); };
  }, [load, ms]);
  return [data, error, load, at];
}
const Live = ({ at, error }) => <span className={`live ${error ? 'off' : ''}`}>{error ? 'Offline, retrying' : at ? `Live · updated ${at.toLocaleTimeString()}` : 'Connecting…'}</span>;
const Status = ({ s }) => <span key={s} className={`status ${s}`}>{s}</span>;
const QrTag = ({ o }) => o.source === 'qr' ? <span className="qrtag">QR · Paid{o.customerName && ` · ${o.customerName}`}</span> : null;
const okToCancel = o => !o.isPaid || confirm('This order is already paid. Cancel it? You must then refund the money from your Razorpay dashboard.');
const Err = ({ msg }) => msg ? <div className="err" role="alert">{msg}</div> : null;

function Login({ onLogin }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    try { const r = await api('/auth/login', { method: 'POST', body: { email, password } }); localStorage.setItem('token', r.token); onLogin(r.user); }
    catch (err) { setError(err.message); }
  };
  return (
    <div className="loginwrap"><div className="floaters" aria-hidden="true">{['☕', '🍰', '🥪', '🍵', '🍩', '🍟', '🧁', '🍪'].map((e, i) => <span key={e} style={{ '--i': i }}>{e}</span>)}</div><form className="login" onSubmit={submit}>
      <div className="cup" aria-hidden="true"><i /><i /><i /><b /></div>
      <h1>Cafe Orders</h1>
      <p className="hint">Sign in to take or manage orders.</p>
      <Err msg={error} />
      <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></label>
      <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
      <button>Sign in</button>
    </form></div>
  );
}

const STATE_LABEL = { Free: 'Free', Kitchen: 'In kitchen', Ready: 'Food ready', Billing: 'Awaiting payment' };
function Waiter() {
  const [tables, tErr, reloadTables, at] = usePoll(useCallback(() => api('/tables'), []), 3000);
  const [table, setTable] = useState(null);
  if (table) return <TableOrder table={table} back={() => { setTable(null); reloadTables(); }} />;
  return (
    <main><div className="bar"><h2>Choose a table</h2><Live at={at} error={tErr} /></div><Err msg={tErr} />
      <div className="grid">{(tables || []).map(t => (
        <button key={t._id} className={`table ${t.state}`} onClick={() => setTable(t)}>
          <b>{t.tableNumber}</b><span>{STATE_LABEL[t.state]}</span>
          <small>{t.state === 'Free' ? `${t.capacity} seats` : [t.counts.cooking && `${t.counts.cooking} cooking`, t.counts.ready && `${t.counts.ready} ready`, t.counts.served && `${t.counts.served} served`].filter(Boolean).join(' · ')}</small>
          {t.amount > 0 && <small><b style={{ fontSize: '1rem' }}>{rupees(t.amount)}</b></small>}
        </button>))}</div></main>
  );
}

const money = n => Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const when = d => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// The printable bill. On screen it is a preview; when printing, only this block is printed.
function Receipt({ r, preview, paidVia }) {
  return (
    <div className={`receipt ${preview ? 'preview' : 'offscreen'}`} style={{ '--rw': `${r.cafe.paperWidth}mm` }}>
      <style>{`@media print{@page{size:${r.cafe.paperWidth}mm auto;margin:2mm}}`}</style>
      <h4>{r.cafe.name}</h4>
      {r.cafe.address && <p className="c">{r.cafe.address}</p>}
      {(r.cafe.phone || r.cafe.gstin) && <p className="c">{[r.cafe.phone && `Ph: ${r.cafe.phone}`, r.cafe.gstin && `GSTIN: ${r.cafe.gstin}`].filter(Boolean).join(' | ')}</p>}
      <hr />
      <div className="rl"><span>Bill No: {r.billNo}</span><span>Table: {r.table}</span></div>
      <div className="rl"><span>Order time</span><span>{when(r.orderedAt)}</span></div>
      <div className="rl"><span>Bill time</span><span>{when(r.billedAt)}</span></div>
      <div className="rl"><span>Served by</span><span>{r.waiter}</span></div>
      <hr />
      <table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
        <tbody>{r.items.map((i, k) => <tr key={k}><td>{i.name}</td><td>{i.quantity}</td><td>{money(i.unitPrice)}</td><td>{money(i.amount)}</td></tr>)}</tbody></table>
      <hr />
      <div className="rl t"><span>TOTAL (Rs.)</span><span>{money(r.total)}</span></div>
      <p className="c">(Prices include GST)</p>
      {r.gstRate > 0 && <>
        <hr />
        <p className="c">GST included in total</p>
        <div className="rl"><span>Taxable value</span><span>{money(r.taxable)}</span></div>
        <div className="rl"><span>CGST @ {r.gstRate / 2}%</span><span>{money(r.cgst)}</span></div>
        <div className="rl"><span>SGST @ {r.gstRate / 2}%</span><span>{money(r.sgst)}</span></div></>}
      {paidVia && <p className="c"><b>PAID by {paidVia}</b></p>}
      <hr />
      <p className="c">{r.cafe.footer}</p>
    </div>
  );
}

function PayPanel({ bill, onClose, onRefresh, onSwitch, onPay, onPaid, onStale }) {
  const [now, setNow] = useState(Date.now());
  const [imgFailed, setImgFailed] = useState(false);
  const id = bill.payment._id;
  const offline = bill.payment.mode === 'Offline';
  // Online QR with automatic detection: ask the server every 2 seconds whether the money has arrived
  useEffect(() => {
    if (!bill.auto) return;
    let stop = false;
    const t = setInterval(async () => {
      setNow(Date.now());
      try { const s = await api(`/payments/${id}/status`); if (!stop && s.status === 'Paid') onPaid(s); }
      catch (e) { if (!stop && /not found/i.test(e.message)) onStale(); }
    }, 2000);
    return () => { stop = true; clearInterval(t); };
  }, [id, bill.auto]);
  const expired = bill.auto && bill.payment.expiresAt && now > new Date(bill.payment.expiresAt).getTime();
  return (
    <div className="panel pay">
      <h3>{offline ? 'Offline bill' : 'Pay online'}: {rupees(bill.payment.amount)}</h3>
      {bill.warning && <div className="err">{bill.warning}</div>}
      {offline ? <Receipt r={bill.receipt} preview /> : (<>
        {expired ? <div className="err">This QR has expired. Tap Refresh bill for a new one.</div>
          : bill.auto ? (<>
            <div className="qr">{bill.upiLink ? <QRCodeSVG value={bill.upiLink} size={210} level="M" />
              : !imgFailed ? <img src={bill.qrImage} alt="UPI payment QR code" width="210" height="210" onError={() => setImgFailed(true)} />
              : <a href={bill.qrImage} target="_blank" rel="noreferrer">Open QR code</a>}</div>
            <p className="waiting" role="status">Waiting for payment… this screen updates by itself when the money is received.</p>
          </>) : bill.upiLink ? (<>
            <div className="qr"><QRCodeSVG value={bill.upiLink} size={210} level="M" /></div>
            <p className="hint">Scan with any UPI app. Paying {bill.upi.payeeName} ({bill.upi.upiId}). Automatic detection is off, so check your UPI app and confirm below.</p>
          </>) : <div className="err">No UPI method added yet. Ask the admin to add one, or take cash or card.</div>}
        <Receipt r={bill.receipt} /></>)}
      <div className="actions" style={{ margin: '.6rem 0' }}><button onClick={() => window.print()}>Print bill</button></div>
      {offline && <p className="hint">Print the bill, then confirm how the customer paid.</p>}
      <div className="actions">{bill.methods.map(m =>
        <button key={m} onClick={() => onPay(m)}>{m === 'UPI' && !offline ? 'UPI payment received' : `Paid by ${m}`}</button>)}</div>
      <div className="actions" style={{ marginTop: '.5rem' }}>
        <button className="ghost" onClick={onRefresh}>Refresh bill</button>
        <button className="ghost" onClick={onSwitch}>Online or offline</button>
        <button className="ghost" onClick={onClose}>Close</button></div>
    </div>
  );
}

function TableOrder({ table, back }) {
  const [menu] = usePoll(useCallback(() => api('/menu'), []), 30000);
  const [orders, oErr, reload, at] = usePoll(useCallback(() => api(`/tables/${table._id}/orders`), [table._id]), 3000);
  const [cart, setCart] = useState({}); const [cat, setCat] = useState('All'); const [error, setError] = useState('');
  const [bill, setBill] = useState(null);
  const [done, setDone] = useState(null);
  const [choosing, setChoosing] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(back, 15000); return () => clearTimeout(t); }, [done]);
  const cats = ['All', ...new Set((menu || []).map(m => m.category))];
  const lines = Object.values(cart);
  const cartTotal = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  const unpaid = (orders || []).filter(o => !o.isPaid);
  const billTotal = unpaid.reduce((s, o) => s + o.totalAmount, 0);
  const allServed = !!unpaid.length && unpaid.every(o => o.status === 'Served');
  const summary = ['Pending', 'Preparing', 'Ready', 'Served'].map(s => [s, (orders || []).filter(o => o.status === s).length])
    .filter(x => x[1]).map(([s, n]) => `${n} ${s.toLowerCase()}`).join(' · ') || 'No open orders';
  const change = (item, d) => setCart(c => {
    const q = (c[item._id]?.quantity || 0) + d; const n = { ...c };
    if (q <= 0) delete n[item._id]; else n[item._id] = { item, quantity: q, notes: c[item._id]?.notes || '' };
    return n;
  });
  const act = async fn => { try { setError(''); await fn(); reload(); } catch (e) { setError(e.message); } };
  const send = () => act(async () => {
    await api('/orders', { method: 'POST', body: { tableId: table._id, items: lines.map(l => ({ menuItemId: l.item._id, quantity: l.quantity, notes: l.notes })) } });
    setCart({}); setBill(null);
  });
  const setStatus = (id, status) => act(() => api(`/orders/${id}/status`, { method: 'PATCH', body: { status } }));
  const makeBill = mode => act(async () => {
    const r = await api(`/payments/bill/${table._id}`, { method: 'POST', body: { mode } });
    setChoosing(false);
    if (r.paid) { setDone({ amount: r.payment.amount, method: r.payment.method }); setBill(null); } else setBill(r);
  });
  const pay = method => act(async () => {
    await api(`/payments/${bill.payment._id}/confirm`, { method: 'POST', body: { method } });
    setDone({ amount: bill.payment.amount, method, receipt: bill.receipt }); setBill(null);
  });
  if (done) return (
    <main><div className="success" role="status">
      <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, k) => <i key={k} style={{ '--k': k }} />)}</div>
      <div className="tick" aria-hidden="true">✓</div>
      <h2>Payment successful</h2>
      <p className="big">{rupees(done.amount)}</p>
      <p className="hint">Paid by {done.method}. Table {table.tableNumber} is now free.</p>
      {done.receipt && <Receipt r={done.receipt} paidVia={done.method} />}
      <div className="actions">{done.receipt && <button onClick={() => window.print()}>Print receipt</button>}
        <button className="ghost" onClick={back}>Back to tables</button></div>
    </div></main>
  );
  return (
    <main>
      <p><button className="ghost" onClick={back}>Back to tables</button></p>
      <div className="bar"><h2>Table {table.tableNumber}</h2><Live at={at} error={oErr} /></div>
      <p className="hint">{summary}</p><Err msg={error || oErr} />
      <div className="split">
        <section>
          <div className="chips">{cats.map(c => <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
          <div className="menu" key={cat}>{(menu || []).filter(m => cat === 'All' || m.category === cat).map(m => (
            <div className={`item c${ci(m.category)}`} key={m._id}>
              <span className="food" aria-hidden="true">{foodIcon(m)}</span><b>{m.name}</b><small>{m.description}</small>
              <div className="row"><span>{rupees(m.price)}</span><button onClick={() => change(m, 1)}>Add</button></div>
            </div>))}</div>
        </section>
        <aside style={{ display: 'grid', gap: '1rem' }}>
          {choosing && (
            <div className="panel pay"><h3>How will the customer pay?</h3>
              <div className="choice">
                <button onClick={() => makeBill('online')}>Online<small>QR code, detected automatically</small></button>
                <button onClick={() => makeBill('offline')}>Offline<small>Print the bill, take cash or card</small></button>
              </div>
              <button className="ghost" style={{ marginTop: '.5rem' }} onClick={() => setChoosing(false)}>Cancel</button></div>)}
          {bill && !choosing && <PayPanel bill={bill} onClose={() => setBill(null)} onPay={pay}
            onRefresh={() => makeBill(bill.payment.mode === 'Offline' ? 'offline' : 'online')}
            onSwitch={() => setChoosing(true)}
            onPaid={st => { setDone({ amount: st.amount, method: st.method, receipt: bill.receipt }); setBill(null); }}
            onStale={() => { setBill(null); setError('The bill changed. Generate it again.'); }} />}
          <div className="panel">
            <h3>New order</h3>
            {!lines.length && <p className="empty">Add items from the menu to start an order.</p>}
            {lines.map(l => (
              <div className="line" key={l.item._id}>
                <div className="row"><b>{l.item.name}</b>
                  <div className="qty"><button className="ghost" onClick={() => change(l.item, -1)} aria-label={`Remove one ${l.item.name}`}>−</button>
                    <span className="bump" key={l.quantity}>{l.quantity}</span><button className="ghost" onClick={() => change(l.item, 1)} aria-label={`Add one ${l.item.name}`}>+</button></div></div>
                <input placeholder="Note for the kitchen" value={l.notes}
                  onChange={e => setCart(c => ({ ...c, [l.item._id]: { ...l, notes: e.target.value } }))} />
              </div>))}
            <div className="total"><span>Total</span><span className="bump" key={cartTotal}>{rupees(cartTotal)}</span></div>
            <button disabled={!lines.length} onClick={send} style={{ width: '100%' }}>Send to kitchen</button>
          </div>
          <div className="panel">
            <h3>Sent orders</h3>
            {!(orders || []).length && <p className="empty">Nothing sent for this table yet.</p>}
            {(orders || []).map(o => (
              <div className="line" key={o._id}>
                <div className="row"><span>{time(o.createdAt)}<QrTag o={o} /></span><Status s={o.status} /></div>
                <small>{o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</small>
                <div className="actions">
                  {o.status === 'Ready' && <button onClick={() => setStatus(o._id, 'Served')}>Mark served</button>}
                  {o.status === 'Pending' && !o.isPaid && <button className="ghost" onClick={() => setStatus(o._id, 'Cancelled')}>Cancel</button>}
                </div>
              </div>))}
            <div className="total"><span>Bill</span><span className="bump" key={billTotal}>{rupees(billTotal)}</span></div>
            <button disabled={!allServed} onClick={() => setChoosing(true)} style={{ width: '100%' }}>{bill ? 'Change or refresh bill' : 'Generate bill'}</button>
            {!!unpaid.length && !allServed && <p className="hint">Mark every order as served to generate the bill.</p>}
          </div>
        </aside>
      </div>
    </main>
  );
}

function Kitchen({ canCancel }) {
  const [orders, error, reload, at] = usePoll(useCallback(() => api('/orders?active=1'), []), 3000);
  const [err2, setErr2] = useState('');
  const move = async (id, status) => { try { setErr2(''); await api(`/orders/${id}/status`, { method: 'PATCH', body: { status } }); reload(); } catch (e) { setErr2(e.message); } };
  const byTable = {};
  (orders || []).forEach(o => (byTable[o.table?.tableNumber] ||= []).push(o));
  const nums = Object.keys(byTable).sort((a, b) => a - b);
  return (
    <main><div className="bar"><h2>Kitchen</h2><Live at={at} error={error} /></div><Err msg={error || err2} />
      {!nums.length && <p className="empty">No active orders. New orders appear here automatically.</p>}
      {nums.map(n => (
        <section key={n}><h3>Table {n}</h3>
          <div className="tickets">{byTable[n].map(o => (
            <div key={o._id} className={`ticket ${o.status}`}>
              <h3><span>{time(o.createdAt)}</span><Status s={o.status} /></h3>
              <QrTag o={o} />
              <ul>{o.items.map((i, k) => <li key={k}>{i.quantity}× {i.name}{i.notes && <div className="note">Note: {i.notes}</div>}</li>)}</ul>
              <div className="actions">
                {o.status === 'Pending' && <button onClick={() => move(o._id, 'Preparing')}>Start preparing</button>}
                {o.status === 'Preparing' && <button onClick={() => move(o._id, 'Ready')}>Mark ready</button>}
                {o.status === 'Ready' && <small>Waiting for the waiter to serve</small>}
                {canCancel && o.status !== 'Ready' && <button className="danger" onClick={() => okToCancel(o) && move(o._id, 'Cancelled')}>Cancel</button>}
              </div>
            </div>))}</div></section>))}
    </main>
  );
}

const blank = { name: '', category: '', price: '', description: '' };
function MenuAdmin() {
  const [items, error, reload] = usePoll(useCallback(() => api('/menu?all=1'), []), 20000);
  const [form, setForm] = useState(blank); const [editing, setEditing] = useState(null); const [err2, setErr2] = useState('');
  const run = async fn => { try { setErr2(''); await fn(); reload(); } catch (e) { setErr2(e.message); } };
  const save = e => { e.preventDefault(); run(async () => {
    await api(editing ? `/menu/${editing}` : '/menu', { method: editing ? 'PUT' : 'POST', body: { ...form, isAvailable: true } });
    setForm(blank); setEditing(null); }); };
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  return (
    <main><h2>Menu</h2><Err msg={error || err2} />
      <form className="panel form" onSubmit={save}>
        <input placeholder="Name" value={form.name} onChange={set('name')} required />
        <input placeholder="Category" value={form.category} onChange={set('category')} required />
        <input placeholder="Price incl. GST (₹)" type="number" min="0" value={form.price} onChange={set('price')} required />
        <input placeholder="Description" value={form.description} onChange={set('description')} />
        <button>{editing ? 'Save changes' : 'Add item'}</button>
        {editing && <button type="button" className="ghost" onClick={() => { setEditing(null); setForm(blank); }}>Cancel edit</button>}
      </form>
      <div className="panel"><table className="list"><thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Status</th><th></th></tr></thead>
        <tbody>{(items || []).map(m => (
          <tr key={m._id}><td>{m.name}</td><td>{m.category}</td><td>{rupees(m.price)}</td>
            <td>{m.isAvailable ? 'Available' : 'Hidden'}</td>
            <td className="actions">
              <button className="ghost" onClick={() => { setEditing(m._id); setForm({ name: m.name, category: m.category, price: m.price, description: m.description }); }}>Edit</button>
              <button className="ghost" onClick={() => run(() => api(`/menu/${m._id}/availability`, { method: 'PATCH', body: { isAvailable: !m.isAvailable } }))}>{m.isAvailable ? 'Hide' : 'Show'}</button>
              <button className="danger" onClick={() => confirm(`Remove ${m.name}?`) && run(() => api(`/menu/${m._id}`, { method: 'DELETE' }))}>Remove</button>
            </td></tr>))}</tbody></table></div>
    </main>
  );
}

function AllOrders() {
  const [orders, error, reload] = usePoll(useCallback(() => api('/orders'), []), 5000);
  const [err2, setErr2] = useState('');
  const cancel = async id => { try { setErr2(''); await api(`/orders/${id}`, { method: 'DELETE' }); reload(); } catch (e) { setErr2(e.message); } };
  const revenue = (orders || []).filter(o => o.status !== 'Cancelled').reduce((s, o) => s + o.totalAmount, 0);
  return (
    <main><h2>All orders</h2><Err msg={error || err2} />
      <p>Total across the latest orders: <b>{rupees(revenue)}</b></p>
      <div className="panel"><table className="list"><thead><tr><th>Time</th><th>Table</th><th>Items</th><th>Total</th><th>Status</th><th>Waiter</th><th></th></tr></thead>
        <tbody>{(orders || []).map(o => (
          <tr key={o._id}><td>{new Date(o.createdAt).toLocaleString()}</td><td>{o.table?.tableNumber}</td>
            <td>{o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}</td><td>{rupees(o.totalAmount)}</td>
            <td><Status s={o.status} /></td><td>{o.waiter?.name}<QrTag o={o} /></td>
            <td>{['Pending', 'Preparing'].includes(o.status) && <button className="danger" onClick={() => okToCancel(o) && cancel(o._id)}>Cancel</button>}</td></tr>))}</tbody></table></div>
    </main>
  );
}

const blankM = { type: 'UPI', label: '', payeeName: '', upiId: '' };
const dayStart = () => new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
function PaymentsAdmin() {
  const [methods, mErr, reloadM] = usePoll(useCallback(() => api('/payments/methods?all=1'), []), 10000);
  const [data, pErr, reloadP, at] = usePoll(useCallback(() => api('/payments?from=' + encodeURIComponent(dayStart())), []), 4000);
  const [form, setForm] = useState(blankM); const [editing, setEditing] = useState(null); const [err2, setErr2] = useState('');
  const run = async fn => { try { setErr2(''); await fn(); reloadM(); reloadP(); } catch (e) { setErr2(e.message); } };
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  const save = e => { e.preventDefault(); run(async () => {
    await api(editing ? `/payments/methods/${editing}` : '/payments/methods', { method: editing ? 'PUT' : 'POST', body: form });
    setForm(blankM); setEditing(null); }); };
  const patch = (m, body) => run(() => api(`/payments/methods/${m._id}`, { method: 'PUT', body }));
  const t = data?.summary;
  return (
    <main>
      <div className="bar"><h2>Payments</h2><Live at={at} error={pErr} /></div><Err msg={mErr || pErr || err2} />
      <div className={`gate ${data?.gateway ? 'on' : ''}`}>{data?.gateway
        ? 'Automatic payment detection is ON (Razorpay). The QR disappears and "Payment successful" appears when the money is received.'
        : 'Customer QR ordering and automatic payment detection are OFF. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server (server/.env, or your hosting settings), then restart it. Until then, staff take orders and confirm UPI payments by hand.'}</div>
      <div className="stats">
        <div className="panel stat"><small>Received today</small><b>{rupees(t?.paidTotal || 0)}</b></div>
        {['UPI', 'Cash', 'Card', ...['NetBanking', 'Wallet', 'Online'].filter(m => t?.byMethod?.[m])].map(m => <div className="panel stat" key={m}><small>{m} today</small><b>{rupees(t?.byMethod?.[m] || 0)}</b></div>)}
        <div className="panel stat"><small>Waiting for payment</small><b>{rupees(t?.pendingTotal || 0)}</b></div>
      </div>
      <h3>Payment methods</h3>
      <p className="hint">With automatic detection ON, QR payments go to your Razorpay account and the UPI ID below is not used. With it OFF, bill QR codes pay to the default active UPI ID, so add your own here.</p>
      <form className="panel form" onSubmit={save}>
        <select value={form.type} onChange={set('type')} aria-label="Method type"><option>UPI</option><option>Cash</option><option>Card</option></select>
        <input placeholder="Label (e.g. Cafe UPI)" value={form.label} onChange={set('label')} required />
        {form.type === 'UPI' && <>
          <input placeholder="Payee name shown in UPI app" value={form.payeeName} onChange={set('payeeName')} required />
          <input placeholder="UPI ID (name@bank)" value={form.upiId} onChange={set('upiId')} required /></>}
        <button>{editing ? 'Save changes' : 'Add method'}</button>
        {editing && <button type="button" className="ghost" onClick={() => { setEditing(null); setForm(blankM); }}>Cancel edit</button>}
      </form>
      <div className="panel"><table className="list"><thead><tr><th>Type</th><th>Label</th><th>Details</th><th>Status</th><th></th></tr></thead>
        <tbody>{(methods || []).map(m => (
          <tr key={m._id}><td>{m.type}</td><td>{m.label}</td><td>{m.type === 'UPI' ? `${m.payeeName} · ${m.upiId}` : '-'}</td>
            <td>{m.isActive ? 'On' : 'Off'}{m.isDefault && ' · Default'}</td>
            <td className="actions">
              <button className="ghost" onClick={() => { setEditing(m._id); setForm({ type: m.type, label: m.label, payeeName: m.payeeName, upiId: m.upiId }); }}>Edit</button>
              {m.type === 'UPI' && !m.isDefault && <button className="ghost" onClick={() => patch(m, { isDefault: true, isActive: true })}>Make default</button>}
              <button className="ghost" onClick={() => patch(m, { isActive: !m.isActive })}>{m.isActive ? 'Turn off' : 'Turn on'}</button>
              <button className="danger" onClick={() => confirm(`Remove ${m.label}?`) && run(() => api(`/payments/methods/${m._id}`, { method: 'DELETE' }))}>Remove</button>
            </td></tr>))}</tbody></table></div>
      <h3>Bills and payments</h3>
      <div className="panel"><table className="list"><thead><tr><th>Bill no</th><th>Time</th><th>Table</th><th>Mode</th><th>Bill amount (incl. GST)</th><th>Status</th><th>Method</th><th>Confirmed by</th></tr></thead>
        <tbody>{(data?.payments || []).map(p => (
          <tr key={p._id}><td>{p.billNo}</td><td>{new Date(p.paidAt || p.createdAt).toLocaleString()}</td><td>{p.table?.tableNumber}</td><td>{p.mode || '-'}</td>
            <td><b>{rupees(p.amount)}</b></td><td><Status s={p.status} />{p.refundDue && <b className="refund">Refund due</b>}</td><td>{p.method || '-'}</td><td>{p.confirmedBy?.name || (p.gatewayPaymentId ? 'Auto (Razorpay)' : '-')}</td></tr>))}</tbody></table>
        {!(data?.payments || []).length && <p className="empty">No bills yet.</p>}</div>
    </main>
  );
}

function SettingsAdmin() {
  const [form, setForm] = useState(null); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { api('/settings').then(setForm).catch(e => setErr(e.message)); }, []);
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  const save = async e => {
    e.preventDefault();
    try { setErr(''); setForm(await api('/settings', { method: 'PUT', body: form })); setMsg('Saved.'); } catch (x) { setErr(x.message); setMsg(''); }
  };
  if (!form) return <main><Err msg={err} /></main>;
  return (
    <main><h2>Cafe and bill settings</h2><Err msg={err} />{msg && <p className="live" role="status">{msg}</p>}
      <p className="hint">These details are printed on every bill. Menu prices already include GST, so the bill total is exactly the sum of the marked prices. The bill shows the GST inside that total, split equally into CGST and SGST. Set the rate to 0 to hide the GST breakup.</p>
      <form className="panel form" onSubmit={save}>
        <label>Cafe name<input value={form.cafeName} onChange={set('cafeName')} required /></label>
        <label>Address<input value={form.address} onChange={set('address')} /></label>
        <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
        <label>GSTIN<input value={form.gstin} onChange={set('gstin')} placeholder="15 characters" /></label>
        <label>GST rate included in prices (%)<input type="number" min="0" max="28" step="0.5" value={form.gstRate} onChange={set('gstRate')} /></label>
        <label>Paper width<select value={form.paperWidth} onChange={set('paperWidth')}><option value="80">80 mm</option><option value="58">58 mm</option></select></label>
        <label>Bill footer<input value={form.footer} onChange={set('footer')} /></label>
        <button>Save settings</button>
      </form>
    </main>
  );
}

function TablesAdmin() {
  const [tables, error, reload, at] = usePoll(useCallback(() => api('/tables?all=1'), []), 4000);
  const [form, setForm] = useState({ tableNumber: '', capacity: 4 }); const [err2, setErr2] = useState(''); const [note, setNote] = useState('');
  const run = async fn => { try { setErr2(''); setNote(''); await fn(); reload(); } catch (e) { setErr2(e.message); } };
  const add = e => { e.preventDefault(); run(async () => {
    await api('/tables', { method: 'POST', body: form }); setForm({ tableNumber: '', capacity: form.capacity }); }); };
  const patch = (t, body) => run(() => api(`/tables/${t._id}`, { method: 'PUT', body }));
  const remove = t => confirm(`Remove table ${t.tableNumber}?`) && run(async () => {
    const r = await api(`/tables/${t._id}`, { method: 'DELETE' });
    if (r.archived) setNote(`Table ${t.tableNumber} has past orders, so it was hidden from waiters instead of deleted. Its history is kept.`); });
  return (
    <main>
      <div className="bar"><h2>Tables</h2><Live at={at} error={error} /></div><Err msg={error || err2} />
      {note && <p className="gate on" role="status">{note}</p>}
      <form className="panel form" onSubmit={add}>
        <label>Table number<input type="number" min="1" max="999" value={form.tableNumber} onChange={e => setForm({ ...form, tableNumber: e.target.value })} required /></label>
        <label>Seats<input type="number" min="1" max="50" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} required /></label>
        <button style={{ alignSelf: 'end' }}>Add table</button>
      </form>
      <div className="panel"><table className="list"><thead><tr><th>Table</th><th>Seats</th><th>Right now</th><th>Shown to waiters</th><th></th></tr></thead>
        <tbody>{(tables || []).map(t => (
          <tr key={t._id}><td><b>{t.tableNumber}</b></td>
            <td><input className="mini" type="number" min="1" max="50" defaultValue={t.capacity} key={`${t._id}-${t.capacity}`} aria-label={`Seats for table ${t.tableNumber}`}
              onBlur={e => Number(e.target.value) !== t.capacity && patch(t, { capacity: e.target.value })} /></td>
            <td>{t.isActive ? STATE_LABEL[t.state] : '-'}</td><td>{t.isActive ? 'Yes' : 'Hidden'}</td>
            <td className="actions">
              <button className="ghost" onClick={() => patch(t, { isActive: !t.isActive })}>{t.isActive ? 'Turn off' : 'Turn on'}</button>
              <button className="danger" onClick={() => remove(t)}>Remove</button></td></tr>))}</tbody></table>
        {!(tables || []).length && <p className="empty">No tables yet. Add your first table above.</p>}</div>
      <TableQRs tables={(tables || []).filter(t => t.isActive && t.qrToken)} onRenew={t => confirm(`Make a new QR for table ${t.tableNumber}? The printed one will stop working.`) && run(() => api(`/tables/${t._id}/qr`, { method: 'POST' }))} />
    </main>
  );
}

const blankU = { name: '', email: '', password: '', role: 'waiter' };
function StaffAdmin({ me }) {
  const [users, error, reload] = usePoll(useCallback(() => api('/users'), []), 8000);
  const [form, setForm] = useState(blankU); const [editing, setEditing] = useState(null); const [err2, setErr2] = useState(''); const [note, setNote] = useState('');
  const run = async fn => { try { setErr2(''); setNote(''); await fn(); reload(); } catch (e) { setErr2(e.message); } };
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  const save = e => { e.preventDefault(); run(async () => {
    const body = { ...form }; if (editing && !body.password) delete body.password;
    await api(editing ? `/users/${editing}` : '/users', { method: editing ? 'PUT' : 'POST', body });
    setForm(blankU); setEditing(null); }); };
  const patch = (u, body) => run(() => api(`/users/${u._id}`, { method: 'PUT', body }));
  const remove = u => confirm(`Remove ${u.name}?`) && run(async () => {
    const r = await api(`/users/${u._id}`, { method: 'DELETE' });
    if (r.archived) setNote(`${u.name} has taken orders, so the account was turned off instead of deleted. Old orders keep their name.`); });
  return (
    <main><h2>Staff accounts</h2><Err msg={error || err2} />
      {note && <p className="gate on" role="status">{note}</p>}
      <form className="panel form" onSubmit={save}>
        <input placeholder="Full name" value={form.name} onChange={set('name')} required />
        <input type="email" placeholder="Email (used to sign in)" value={form.email} onChange={set('email')} required />
        <input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} required={!editing}
          placeholder={editing ? 'New password (blank keeps current)' : 'Password (min 6 characters)'} />
        <select value={form.role} onChange={set('role')} aria-label="Role" disabled={editing === me.id}>
          <option value="waiter">Waiter</option><option value="cook">Cook</option><option value="admin">Admin</option></select>
        <button>{editing ? 'Save changes' : 'Add staff'}</button>
        {editing && <button type="button" className="ghost" onClick={() => { setEditing(null); setForm(blankU); }}>Cancel edit</button>}
      </form>
      <div className="panel"><table className="list"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
        <tbody>{(users || []).map(u => (
          <tr key={u._id}><td>{u.name}{u._id === me.id && ' (you)'}</td><td>{u.email}</td><td style={{ textTransform: 'capitalize' }}>{u.role}</td>
            <td>{u.isActive ? 'Active' : 'Turned off'}</td>
            <td className="actions">
              <button className="ghost" onClick={() => { setEditing(u._id); setForm({ name: u.name, email: u.email, password: '', role: u.role }); }}>Edit</button>
              {u._id !== me.id && <>
                <button className="ghost" onClick={() => patch(u, { isActive: !u.isActive })}>{u.isActive ? 'Turn off' : 'Turn on'}</button>
                <button className="danger" onClick={() => remove(u)}>Remove</button></>}
            </td></tr>))}</tbody></table></div>
    </main>
  );
}

const tableToken = new URLSearchParams(window.location.search).get('t');
export default function App() {
  return tableToken ? <Customer token={tableToken} /> : <Staff />;
}

function Staff() {
  const [user, setUser] = useState(null); const [ready, setReady] = useState(false); const [tab, setTab] = useState('Kitchen');
  useEffect(() => { if (!localStorage.getItem('token')) return setReady(true);
    api('/auth/me').then(setUser).catch(() => localStorage.removeItem('token')).finally(() => setReady(true)); }, []);
  useEffect(() => { document.body.dataset.role = user ? user.role : ''; }, [user]);
  if (!ready) return null;
  if (!user) return <Login onLogin={setUser} />;
  const logout = () => { localStorage.removeItem('token'); setUser(null); };
  return (
    <>
      <header className="top"><h1>Cafe Orders</h1>
        {user.role === 'admin' && <nav className="tabs">{['Kitchen', 'Waiter', 'Orders', 'Menu', 'Tables', 'Payments', 'Staff', 'Settings'].map(t =>
          <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>}
        <span>{user.name} ({user.role})</span><button onClick={logout}>Sign out</button></header>
      {user.role === 'waiter' && <Waiter />}
      {user.role === 'cook' && <Kitchen />}
      {user.role === 'admin' && ({ Kitchen: <Kitchen canCancel />, Waiter: <Waiter />, Orders: <AllOrders />, Menu: <MenuAdmin />, Tables: <TablesAdmin />,
        Payments: <PaymentsAdmin />, Staff: <StaffAdmin me={user} />, Settings: <SettingsAdmin /> }[tab])}
    </>
  );
}
