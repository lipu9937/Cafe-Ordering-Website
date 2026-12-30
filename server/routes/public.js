// Routes for customers who scan a table QR. No sign-in: the secret table token identifies the table.
const router = require('express').Router();
const crypto = require('crypto'), mongoose = require('mongoose');
const Table = require('../models/Table'), Menu = require('../models/MenuItem'), Order = require('../models/Order'),
  Payment = require('../models/Payment'), Checkout = require('../models/Checkout');
const gateway = require('../services/gateway');
const { buildItems, total } = require('../services/items');
const { getSettings } = require('../services/billing');
const { reconcile } = require('../services/checkout');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

const findTable = async token => {
  const t = /^[a-f0-9]{24}$/.test(token) && await Table.findOne({ qrToken: token, isActive: true });
  if (!t) throw fail('This QR code is no longer valid. Please ask a staff member.', 404);
  return t;
};
const findCheckout = async ref => {
  const c = /^[a-f0-9]{32}$/.test(String(ref)) && await Checkout.findOne({ ref });
  if (!c) throw fail('Order not found.', 404);
  return c;
};

router.get('/table/:token', async (req, res) => {
  const t = await findTable(req.params.token), cfg = await getSettings();
  const menu = await Menu.find({ isAvailable: true }).select('name description price category').sort({ category: 1, name: 1 });
  res.json({ table: t.tableNumber, cafeName: cfg.cafeName, payments: gateway.enabled(), menu });
});

// at most 30 payment attempts per table per minute
const hits = new Map();
const limit = key => {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < 60000);
  if (list.length >= 30) throw fail('Too many attempts. Please wait a minute.', 429);
  hits.set(key, [...list, now]);
};

// Step 1: price the cart and open a Razorpay order. Nothing goes to the kitchen yet.
router.post('/table/:token/checkout', async (req, res) => {
  const t = await findTable(req.params.token);
  if (!gateway.enabled()) throw fail('Online payment is not set up yet. Please order with a staff member.');
  limit(String(t._id));
  const items = await buildItems(req.body.items);
  const amountPaise = Math.round(total(items) * 100);
  if (amountPaise < 100) throw fail('The smallest online payment is ₹1.');
  const ref = crypto.randomBytes(16).toString('hex');
  const rzp = await gateway.createOrder(amountPaise, ref);
  await Checkout.create({ ref, table: t._id, items, amountPaise, rzpOrderId: rzp.id, customerName: String(req.body.name || '').trim().slice(0, 40),
    orderId: new mongoose.Types.ObjectId(), paymentId: new mongoose.Types.ObjectId() });
  const cfg = await getSettings();
  res.status(201).json({ ref, keyId: gateway.keyId(), rzpOrderId: rzp.id, amount: amountPaise, cafeName: cfg.cafeName, table: t.tableNumber });
});

async function summary(c) {
  const t = await Table.findById(c.table);
  const order = c.status === 'paid' && await Order.findById(c.orderId);
  const payment = c.status === 'paid' && await Payment.findById(c.paymentId);
  return { paid: c.status === 'paid', table: t && t.tableNumber, amount: c.amountPaise / 100,
    status: order ? order.status : null, billNo: payment ? payment.billNo : null,
    items: c.items.map(i => ({ name: i.name, quantity: i.quantity })) };
}

// Step 2: the phone reports success. The signature is checked, then the payment is confirmed with Razorpay.
router.post('/checkout/:ref/verify', async (req, res) => {
  let c = await findCheckout(req.params.ref);
  const { razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (!gateway.verifyCheckout(c.rzpOrderId, paymentId, signature)) throw fail('Payment could not be verified.');
  c = await reconcile(c);
  res.json(await summary(c));
});

// Followed by the customer's screen: payment confirmation first, then cooking progress
const lastCheck = new Map();
router.get('/checkout/:ref', async (req, res) => {
  let c = await findCheckout(req.params.ref);
  if (c.status !== 'paid' && Date.now() - (lastCheck.get(c.ref) || 0) > 2500) {
    lastCheck.set(c.ref, Date.now());
    try { c = await reconcile(c); } catch (e) { console.error('Checkout check failed:', e.message); }
  }
  res.json(await summary(c));
});
module.exports = router;
