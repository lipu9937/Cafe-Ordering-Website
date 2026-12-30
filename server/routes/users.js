const router = require('express').Router();
const bcrypt = require('bcryptjs'), mongoose = require('mongoose');
const User = require('../models/User'), Order = require('../models/Order');
const { protect, allow } = require('../middleware/auth');
router.use(protect, allow('admin'));
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const ROLES = ['waiter', 'cook', 'admin'];
const clean = u => ({ _id: u._id, name: u.name, email: u.email, role: u.role, isActive: u.isActive });
const otherAdmins = id => User.countDocuments({ role: 'admin', isActive: true, _id: { $ne: id } });
const find = async id => { const u = mongoose.isValidObjectId(id) && await User.findById(id); if (!u) throw fail('Staff member not found.', 404); return u; };
const checkPassword = p => { if (String(p).length < 6) throw fail('Password must be at least 6 characters.'); return bcrypt.hash(String(p), 10); };
const checkEmail = e => { const v = String(e || '').trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(v)) throw fail('Enter a valid email.'); return v; };

router.get('/', async (req, res) => res.json(await User.find().select('-password').sort({ role: 1, name: 1 })));
router.post('/', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!String(name || '').trim()) throw fail('Name is required.');
  if (!ROLES.includes(role)) throw fail('Choose a role.');
  const user = await User.create({ name: String(name).trim(), email: checkEmail(email), password: await checkPassword(password), role });
  res.status(201).json(clean(user));
});
router.put('/:id', async (req, res) => {
  const u = await find(req.params.id), b = req.body, self = String(u._id) === String(req.user._id);
  if (b.name !== undefined) { if (!String(b.name).trim()) throw fail('Name is required.'); u.name = String(b.name).trim(); }
  if (b.email !== undefined) u.email = checkEmail(b.email);
  if (b.role !== undefined && b.role !== u.role) {
    if (!ROLES.includes(b.role)) throw fail('Choose a role.');
    if (self) throw fail('You cannot change your own role.');
    if (u.role === 'admin' && !(await otherAdmins(u._id))) throw fail('There must be at least one admin.');
    u.role = b.role;
  }
  if (b.isActive !== undefined && !!b.isActive !== u.isActive) {
    if (!b.isActive) {
      if (self) throw fail('You cannot turn off your own account.');
      if (u.role === 'admin' && !(await otherAdmins(u._id))) throw fail('There must be at least one active admin.');
    }
    u.isActive = !!b.isActive;
  }
  if (b.password) u.password = await checkPassword(b.password);
  await u.save(); res.json(clean(u));
});
// Staff who took orders are turned off instead of deleted, so old orders still show who served them.
router.delete('/:id', async (req, res) => {
  const u = await find(req.params.id);
  if (String(u._id) === String(req.user._id)) throw fail('You cannot remove your own account.');
  if (u.role === 'admin' && !(await otherAdmins(u._id))) throw fail('There must be at least one admin.');
  if (await Order.exists({ waiter: u._id })) { u.isActive = false; await u.save(); return res.json({ ok: true, archived: true }); }
  await u.deleteOne(); res.json({ ok: true });
});
module.exports = router;
