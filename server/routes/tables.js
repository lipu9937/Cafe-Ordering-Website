const router = require('express').Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const Table = require('../models/Table'), Order = require('../models/Order'), Payment = require('../models/Payment');
const { protect, allow } = require('../middleware/auth');
router.use(protect);
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
// An order stays on its table until it is paid AND served (QR orders are paid before they are cooked)
const OPEN = { status: { $ne: 'Cancelled' }, $or: [{ isPaid: false }, { status: { $in: ['Pending', 'Preparing', 'Ready'] } }] };
const hasOpenOrders = id => Order.exists({ table: id, ...OPEN });
const newToken = () => crypto.randomBytes(12).toString('hex');

// state: Free | Kitchen (food being made) | Ready (waiter should serve) | Billing (all served, awaiting payment)
// Waiters see active tables only; admin can pass ?all=1 to also see turned-off tables.
router.get('/', async (req, res) => {
  const filter = req.query.all && req.user.role === 'admin' ? {} : { isActive: true };
  const tables = await Table.find(filter).sort({ tableNumber: 1 }).lean();
  const open = await Order.find(OPEN).select('table status totalAmount isPaid').lean();
  // only the admin gets the QR links; tables created before QR ordering get one now
  for (const t of tables) {
    if (req.user.role !== 'admin') delete t.qrToken;
    else if (!t.qrToken) { t.qrToken = newToken(); await Table.updateOne({ _id: t._id }, { qrToken: t.qrToken }); }
  }
  const bills = await Payment.find({ status: 'Pending', voided: { $ne: true } }).select('table').lean();
  res.json(tables.map(t => {
    const mine = open.filter(o => String(o.table) === String(t._id));
    const n = list => mine.filter(o => list.includes(o.status)).length;
    const counts = { cooking: n(['Pending', 'Preparing']), ready: n(['Ready']), served: n(['Served']) };
    const state = !mine.length ? 'Free' : counts.ready ? 'Ready' : counts.cooking ? 'Kitchen' : 'Billing';
    return { ...t, state, counts, amount: mine.filter(o => !o.isPaid).reduce((s, o) => s + o.totalAmount, 0),
      billGenerated: bills.some(b => String(b.table) === String(t._id)) };
  }));
});
router.get('/:id/orders', async (req, res) =>
  res.json(await Order.find({ table: req.params.id, ...OPEN }).sort('createdAt')));

// New QR for a table: the old printed code stops working
router.post('/:id/qr', allow('admin'), async (req, res) => {
  const t = mongoose.isValidObjectId(req.params.id) && await Table.findByIdAndUpdate(req.params.id, { qrToken: newToken() }, { new: true });
  if (!t) throw fail('Table not found.', 404);
  res.json(t);
});

const number = v => { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 999) throw fail('Table number must be a whole number from 1 to 999.'); return n; };
const seats = v => { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 50) throw fail('Seats must be a whole number from 1 to 50.'); return n; };

router.post('/', allow('admin'), async (req, res) => {
  const tableNumber = number(req.body.tableNumber), capacity = seats(req.body.capacity || 4);
  if (await Table.exists({ tableNumber })) throw fail(`Table ${tableNumber} already exists. If it is not in the waiter list, it is turned off: turn it on instead.`);
  res.status(201).json(await Table.create({ tableNumber, capacity, qrToken: newToken() }));
});
router.put('/:id', allow('admin'), async (req, res) => {
  const t = mongoose.isValidObjectId(req.params.id) && await Table.findById(req.params.id);
  if (!t) throw fail('Table not found.', 404);
  const b = req.body;
  if (b.capacity !== undefined) t.capacity = seats(b.capacity);
  if (b.tableNumber !== undefined && Number(b.tableNumber) !== t.tableNumber) {
    const n = number(b.tableNumber);
    if (await Table.exists({ tableNumber: n, _id: { $ne: t._id } })) throw fail(`Table ${n} already exists.`);
    t.tableNumber = n;
  }
  if (b.isActive !== undefined) {
    if (!b.isActive && t.isActive && await hasOpenOrders(t._id)) throw fail('This table has unpaid orders. Finish or cancel them first.');
    t.isActive = !!b.isActive;
  }
  await t.save(); res.json(t);
});
// A table with past orders is hidden instead of deleted, so order and bill history keeps its table number.
router.delete('/:id', allow('admin'), async (req, res) => {
  const t = mongoose.isValidObjectId(req.params.id) && await Table.findById(req.params.id);
  if (!t) throw fail('Table not found.', 404);
  if (await hasOpenOrders(t._id)) throw fail('This table has unpaid orders. Finish or cancel them first.');
  if (await Order.exists({ table: t._id }) || await Payment.exists({ table: t._id })) {
    t.isActive = false; await t.save(); return res.json({ ok: true, archived: true });
  }
  await t.deleteOne(); res.json({ ok: true });
});
module.exports = router;
