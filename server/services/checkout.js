const Checkout = require('../models/Checkout'), Order = require('../models/Order'), Payment = require('../models/Payment');
const gateway = require('./gateway');
const { getSettings, computeBill, nextBillNo } = require('./billing');

const METHOD = { upi: 'UPI', card: 'Card', netbanking: 'NetBanking', wallet: 'Wallet' };
const running = new Map();   // one fulfilment per checkout at a time

// Places the kitchen order for a checkout whose payment has been confirmed. Safe to call many times.
function fulfil(checkout, rzpPayment) {
  const key = String(checkout._id);
  if (!running.has(key)) running.set(key, place(checkout._id, rzpPayment).finally(() => running.delete(key)));
  return running.get(key);
}
async function place(id, rzp) {
  const c = await Checkout.findById(id);
  if (c.status === 'paid') return c;
  const amount = c.amountPaise / 100;
  if (!(await Order.exists({ _id: c.orderId })))
    await Order.create({ _id: c.orderId, table: c.table, source: 'qr', customerName: c.customerName, items: c.items, totalAmount: amount, isPaid: true });
  if (!(await Payment.exists({ _id: c.paymentId }))) {
    const cfg = await getSettings();
    const bill = computeBill([{ items: c.items }], cfg.gstRate);
    await Payment.create({ _id: c.paymentId, table: c.table, orders: [c.orderId], amount, billNo: await nextBillNo(), mode: 'Online',
      subtotal: bill.taxable, gstRate: cfg.gstRate, gstAmount: bill.gst, status: 'Paid', method: METHOD[rzp.method] || 'Online',
      reference: rzp.id, gatewayPaymentId: rzp.id, paidAt: new Date() });
  }
  c.status = 'paid';
  return c.save();
}

// Asks Razorpay whether this checkout has been paid. Only Razorpay's answer counts.
async function reconcile(c) {
  if (c.status === 'paid' || !gateway.enabled()) return c;
  const list = (await gateway.orderPayments(c.rzpOrderId)).filter(p => p.amount === c.amountPaise);
  let paid = list.find(p => p.status === 'captured');
  if (!paid) {
    const held = list.find(p => p.status === 'authorized');     // accounts without auto-capture
    if (held) { const done = await gateway.capture(held.id, c.amountPaise); if (done.status === 'captured') paid = done; }
  }
  return paid ? fulfil(c, paid) : c;
}

// Safety net for phones that close or lose signal after paying: check unpaid checkouts in the background.
// Recent ones every 20 seconds, older ones (up to a day) every 5 minutes.
const checkedAt = new Map();
async function sweep() {
  if (!gateway.enabled()) return;
  const pending = await Checkout.find({ status: 'created', createdAt: { $gt: new Date(Date.now() - 24 * 3600e3) } }).sort({ createdAt: -1 }).limit(500);
  for (const c of pending) {
    const key = String(c._id), recent = Date.now() - c.createdAt < 15 * 60e3;
    if (!recent && Date.now() - (checkedAt.get(key) || 0) < 5 * 60e3) continue;
    checkedAt.set(key, Date.now());
    try { await reconcile(c); } catch (e) { console.error('Checkout check failed:', e.message); }
  }
}
let busy = false;
const startSweeper = () => setInterval(async () => {
  if (busy) return;
  busy = true;
  try { await sweep(); } catch (e) { console.error(e.message); } finally { busy = false; }
}, 20000).unref();

module.exports = { fulfil, reconcile, sweep, startSweeper };
