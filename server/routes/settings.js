const router = require('express').Router();
const { protect, allow } = require('../middleware/auth');
const { getSettings } = require('../services/billing');
router.use(protect);
const fail = message => Object.assign(new Error(message), { status: 400 });

router.get('/', async (req, res) => res.json(await getSettings()));
router.put('/', allow('admin'), async (req, res) => {
  const b = req.body, doc = await getSettings();
  if (b.cafeName !== undefined) { if (!String(b.cafeName).trim()) throw fail('Cafe name is required.'); doc.cafeName = String(b.cafeName).trim().slice(0, 80); }
  for (const k of ['address', 'phone', 'footer']) if (b[k] !== undefined) doc[k] = String(b[k]).trim().slice(0, 160);
  if (b.gstin !== undefined) {
    const g = String(b.gstin).trim().toUpperCase();
    if (g && !/^[0-9A-Z]{15}$/.test(g)) throw fail('GSTIN must be 15 letters and digits.');
    doc.gstin = g;
  }
  if (b.gstRate !== undefined) { const r = Number(b.gstRate); if (!(r >= 0 && r <= 28)) throw fail('GST rate must be between 0 and 28.'); doc.gstRate = r; }
  if (b.paperWidth !== undefined) { const w = Number(b.paperWidth); if (![58, 80].includes(w)) throw fail('Paper width must be 58 or 80 mm.'); doc.paperWidth = w; }
  await doc.save(); res.json(doc);
});
module.exports = router;
