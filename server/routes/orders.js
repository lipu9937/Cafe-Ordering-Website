const router = require('express').Router();
const mongoose = require('mongoose');
const Payment = require('../models/Payment'), Order = require('../models/Order'), Menu = require('../models/MenuItem'), Table = require('../models/Table');
const { protect, allow } = require('../middleware/auth');
const gateway = require('../services/gateway');
const { buildItems, total } = require('../services/items');
router.use(protect);

const NEXT = { Pending: ['Preparing', 'Cancelled'], Preparing: ['Ready', 'Cancelled'], Ready: ['Served'], Served: [], Cancelled: [] };
const WHO = { cook: ['Preparing', 'Ready'], waiter: ['Served', 'Cancelled'], admin: ['Preparing', 'Ready', 'Served', 'Cancelled'] };
const populate = q => q.populate('table', 'tableNumber').populate('waiter', 'name');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

// A prepaid order can only be cancelled by the admin, and the money then has to be refunded
const blockPaidCancel = (order, req) => {
  if (order.isPaid && req.user.role !== 'admin') throw fail('This order is already paid. Ask the admin to cancel and refund it.', 403);
};
const flagRefund = order => order.isPaid && Payment.updateOne({ orders: order._id, status: 'Paid' }, { refundDue: true });

router.get('/', allow('cook', 'admin'), async (req, res) => {
  const filter = req.query.active ? { status: { $in: ['Pending', 'Preparing', 'Ready'] } } : {};
  res.json(await populate(Order.find(filter).sort({ createdAt: req.query.active ? 1 : -1 }).limit(200)));
});
router.get('/:id', async (req, res) => {
  const o = mongoose.isValidObjectId(req.params.id) && await populate(Order.findById(req.params.id));
  o ? res.json(o) : res.status(404).json({ message: 'Order not found.' });
});
router.post('/', allow('waiter', 'admin'), async (req, res) => {
  const table = mongoose.isValidObjectId(req.body.tableId) && await Table.findOne({ _id: req.body.tableId, isActive: true });
  if (!table) return res.status(400).json({ message: 'Choose a valid table.' });
  const items = await buildItems(req.body.items);
  // more food ordered: the open bill is stale. Close its QR so it cannot be paid, keep the bill number.
  for (const p of await Payment.find({ table: table._id, status: 'Pending', voided: { $ne: true } })) if (p.gatewayQrId) await gateway.closeQr(p.gatewayQrId);
  await Payment.updateMany({ table: table._id, status: 'Pending' }, { $set: { voided: true, gatewayQrId: '', gatewayImageUrl: '', gatewayUpiLink: '', gatewayAmount: 0 } });
  res.status(201).json(await Order.create({ table: table._id, waiter: req.user._id, items, totalAmount: total(items) }));
});
router.patch('/:id/items', allow('waiter', 'admin'), async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (order.isPaid) return res.status(400).json({ message: 'This order is already paid. Add a new order instead.' });
  if (order.status !== 'Pending') return res.status(400).json({ message: 'The kitchen has started this order.' });
  order.items = await buildItems(req.body.items);
  order.totalAmount = total(order.items);
  res.json(await order.save());
});
router.patch('/:id/status', async (req, res) => {
  const { status } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (!(WHO[req.user.role] || []).includes(status)) return res.status(403).json({ message: 'You cannot set that status.' });
  if (!NEXT[order.status].includes(status)) return res.status(400).json({ message: `Cannot move from ${order.status} to ${status}.` });
  if (req.user.role === 'waiter' && status === 'Cancelled' && order.status !== 'Pending')
    return res.status(400).json({ message: 'Only pending orders can be cancelled by waiters.' });
  if (status === 'Cancelled') blockPaidCancel(order, req);
  order.status = status;
  await order.save();
  if (status === 'Cancelled') await flagRefund(order);
  res.json(order);
});
// Orders are cancelled, never deleted, to keep an audit trail
router.delete('/:id', allow('admin'), async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (!NEXT[order.status].includes('Cancelled')) return res.status(400).json({ message: 'This order can no longer be cancelled.' });
  order.status = 'Cancelled';
  await order.save();
  await flagRefund(order);
  res.json(order);
});
module.exports = router;
