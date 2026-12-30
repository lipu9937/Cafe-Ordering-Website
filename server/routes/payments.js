const router = require('express').Router();
const mongoose = require('mongoose');
const Payment = require('../models/Payment'), Method = require('../models/PaymentMethod');
const Order = require('../models/Order'), Table = require('../models/Table');
const gateway = require('../services/gateway');
const { markPaid, verify } = require('../services/payments');
const { getSettings, computeBill, nextBillNo } = require('../services/billing');
const { protect, allow } = require('../middleware/auth');
router.use(protect);

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const isAdmin = req => req.user.role === 'admin';

function apply(doc, b) {
  for (const k of ['type', 'label', 'payeeName', 'isActive', 'isDefault']) if (b[k] !== undefined) doc[k] = b[k];
  if (b.upiId !== undefined) doc.upiId = String(b.upiId).trim();
  if (doc.type === 'UPI') {
    if (!UPI_RE.test(doc.upiId || '')) throw fail('Enter a valid UPI ID, like name@bank.');
    if (!String(doc.payeeName || '').trim()) throw fail('Payee name is required for UPI.');
  } else { doc.upiId = ''; doc.payeeName = ''; doc.isDefault = false; }
}
const keepOneDefault = doc => doc.isDefault && Method.updateMany({ type: 'UPI', _id: { $ne: doc._id } }, { isDefault: false });

// ----- Payment methods (admin manages, everyone signed in can see active ones) -----
router.get('/methods', async (req, res) => {
  const list = await Method.find(req.query.all && isAdmin(req) ? {} : { isActive: true }).sort({ type: 1, createdAt: 1 });
  res.json(isAdmin(req) ? list : list.map(m => ({ _id: m._id, type: m.type, label: m.label })));
});
router.post('/methods', allow('admin'), async (req, res) => {
  const doc = new Method(); apply(doc, req.body);
  if (doc.type === 'UPI' && !(await Method.exists({ type: 'UPI' }))) doc.isDefault = true;
  await doc.save(); await keepOneDefault(doc);
  res.status(201).json(doc);
});
router.put('/methods/:id', allow('admin'), async (req, res) => {
  const doc = mongoose.isValidObjectId(req.params.id) && await Method.findById(req.params.id);
  if (!doc) throw fail('Payment method not found.', 404);
  apply(doc, req.body); await doc.save(); await keepOneDefault(doc);
  res.json(doc);
});
router.delete('/methods/:id', allow('admin'), async (req, res) => { await Method.findByIdAndDelete(req.params.id); res.json({ ok: true }); });

// ----- Bill for a table: online (QR) or offline (printed bill). Marked prices already include GST -----
router.post('/bill/:tableId', allow('waiter', 'admin'), async (req, res) => {
  const mode = req.body.mode === 'offline' ? 'Offline' : 'Online';
  const table = mongoose.isValidObjectId(req.params.tableId) && await Table.findById(req.params.tableId);
  if (!table) throw fail('Table not found.', 404);

  let payment = await Payment.findOne({ table: table._id, status: 'Pending' });
  if (payment && payment.gatewayQrId) {            // the customer may have paid a moment ago
    payment = await verify(payment, { force: true });
    if (payment.status === 'Paid') return res.json({ paid: true, payment });
  }
  const orders = await Order.find({ table: table._id, isPaid: false, status: { $ne: 'Cancelled' } }).sort('createdAt');
  if (!orders.length) throw fail('There is nothing to bill for this table.');
  if (orders.some(o => o.status !== 'Served')) throw fail('Mark every order as served before generating the bill.');
  const cfg = await getSettings();
  const bill = computeBill(orders, cfg.gstRate);
  const amount = bill.total;
  const upi = await Method.findOne({ type: 'UPI', isActive: true }).sort({ isDefault: -1, createdAt: 1 });

  payment = payment || new Payment({ table: table._id, billNo: await nextBillNo() });
  Object.assign(payment, { orders: orders.map(o => o._id), amount, subtotal: bill.taxable, gstRate: cfg.gstRate, gstAmount: bill.gst,
    mode, voided: false, upiId: upi ? upi.upiId : '', createdBy: req.user._id });
  let warning = '';
  if (mode === 'Offline') {
    if (payment.gatewayQrId) await gateway.closeQr(payment.gatewayQrId);   // an old online QR must not stay payable
    Object.assign(payment, { gatewayQrId: '', gatewayImageUrl: '', gatewayUpiLink: '', gatewayAmount: 0 });
  } else if (gateway.enabled()) {
    const reuse = payment.gatewayQrId && payment.gatewayAmount === amount && payment.expiresAt && payment.expiresAt.getTime() > Date.now() + 5 * 60000;
    if (!reuse) {
      if (payment.gatewayQrId) await gateway.closeQr(payment.gatewayQrId);
      Object.assign(payment, { gatewayQrId: '', gatewayImageUrl: '', gatewayUpiLink: '', gatewayAmount: 0 });
      try {
        const qr = await gateway.createQr(amount, `Table ${table.tableNumber}`, payment._id);
        Object.assign(payment, { gatewayQrId: qr.id, gatewayImageUrl: qr.image_url || '', gatewayUpiLink: qr.image_content || '', gatewayAmount: amount,
          expiresAt: new Date((qr.close_by || Math.floor(Date.now() / 1000) + 1800) * 1000) });
      } catch (e) { warning = `Automatic payment detection is unavailable (${e.message}). Confirm UPI payments by hand.`; }
    }
  }
  await payment.save();

  const auto = !!payment.gatewayQrId, online = mode === 'Online';
  const enc = encodeURIComponent;
  const staticLink = online && upi ? `upi://pay?pa=${upi.upiId}&pn=${enc(upi.payeeName)}&am=${amount.toFixed(2)}&cu=INR&tn=${enc('Table ' + table.tableNumber)}` : null;
  const types = await Method.distinct('type', { isActive: true });
  const receipt = {
    billNo: payment.billNo, table: table.tableNumber, waiter: req.user.name,
    cafe: { name: cfg.cafeName, address: cfg.address, phone: cfg.phone, gstin: cfg.gstin, footer: cfg.footer, paperWidth: cfg.paperWidth },
    orderedAt: orders[0].createdAt, billedAt: new Date(), ...bill
  };
  res.json({
    payment, auto, warning, receipt,
    upiLink: auto ? (payment.gatewayUpiLink || null) : staticLink,
    qrImage: auto ? payment.gatewayImageUrl : '',
    upi: !auto && online && upi ? { payeeName: upi.payeeName, upiId: upi.upiId } : null,
    methods: types.filter(m => !(auto && m === 'UPI'))   // automatic QR payments are never confirmed by hand
  });
});

// ----- Polled by the waiter screen: has this bill been paid? -----
router.get('/:id/status', allow('waiter', 'admin'), async (req, res) => {
  let p = mongoose.isValidObjectId(req.params.id) && await Payment.findById(req.params.id);
  if (!p || p.voided) throw fail('Bill not found.', 404);
  p = await verify(p);
  res.json({ status: p.status, method: p.method, amount: p.amount, paidAt: p.paidAt, expiresAt: p.expiresAt });
});

// ----- Staff confirms Cash / Card (or UPI when automatic detection is off) -----
router.post('/:id/confirm', allow('waiter', 'admin'), async (req, res) => {
  const { method } = req.body;
  const open = mongoose.isValidObjectId(req.params.id) && await Payment.findOne({ _id: req.params.id, status: 'Pending', voided: { $ne: true } });
  if (!open) throw fail('This bill is no longer open. Generate it again.', 404);
  if (open.gatewayQrId && method === 'UPI') throw fail('UPI payments on this QR are confirmed automatically.');
  if (!['UPI', 'Cash', 'Card'].includes(method) || !(await Method.exists({ type: method, isActive: true })))
    throw fail('That payment method is not active.');
  const payment = await markPaid(open._id, { method, reference: String(req.body.reference || '').slice(0, 60), confirmedBy: req.user._id });
  if (!payment) throw fail('This bill was already closed.', 409);
  if (payment.gatewayQrId) await gateway.closeQr(payment.gatewayQrId);   // stop the QR being paid twice
  res.json(payment);
});

// ----- Admin: all bills + totals (?from= is the start of the viewer's day) -----
router.get('/', allow('admin'), async (req, res) => {
  const d = new Date(req.query.from);
  const from = isNaN(d) ? new Date(new Date().setUTCHours(0, 0, 0, 0)) : d;
  const [payments, paid, pending] = await Promise.all([
    Payment.find({ voided: { $ne: true } }).sort({ createdAt: -1 }).limit(200).populate('table', 'tableNumber').populate('confirmedBy', 'name'),
    Payment.aggregate([{ $match: { status: 'Paid', paidAt: { $gte: from } } }, { $group: { _id: '$method', total: { $sum: '$amount' } } }]),
    Payment.aggregate([{ $match: { status: 'Pending', voided: { $ne: true } } }, { $group: { _id: null, total: { $sum: '$amount' } } }])
  ]);
  res.json({ payments, gateway: gateway.enabled(), summary: {
    byMethod: Object.fromEntries(paid.map(p => [p._id, p.total])),
    paidTotal: paid.reduce((s, p) => s + p.total, 0),
    pendingTotal: pending[0] ? pending[0].total : 0 } });
});
module.exports = router;
