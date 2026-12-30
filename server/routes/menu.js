const router = require('express').Router();
const Menu = require('../models/MenuItem');
const { protect, allow } = require('../middleware/auth');
router.use(protect);
router.get('/', async (req, res) => {
  const filter = req.query.all && req.user.role === 'admin' ? {} : { isAvailable: true };
  res.json(await Menu.find(filter).sort({ category: 1, name: 1 }));
});
const pick = b => ({ name: b.name, description: b.description, price: Number(b.price), category: b.category, image: b.image, isAvailable: b.isAvailable });
router.post('/', allow('admin'), async (req, res) => res.status(201).json(await Menu.create(pick(req.body))));
router.put('/:id', allow('admin'), async (req, res) =>
  res.json(await Menu.findByIdAndUpdate(req.params.id, pick(req.body), { new: true, runValidators: true })));
router.patch('/:id/availability', allow('admin'), async (req, res) =>
  res.json(await Menu.findByIdAndUpdate(req.params.id, { isAvailable: !!req.body.isAvailable }, { new: true })));
router.delete('/:id', allow('admin'), async (req, res) => { await Menu.findByIdAndDelete(req.params.id); res.json({ ok: true }); });
module.exports = router;
