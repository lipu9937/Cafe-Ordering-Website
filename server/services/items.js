const mongoose = require('mongoose');
const Menu = require('../models/MenuItem');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

// Names and prices always come from the database, never from the browser
async function buildItems(raw) {
  if (!Array.isArray(raw) || !raw.length) throw fail('Add at least one item.');
  if (raw.length > 50) throw fail('Too many items in one order.');
  const items = [];
  for (const r of raw) {
    const qty = Number(r && r.quantity);
    if (!mongoose.isValidObjectId(r && r.menuItemId) || !Number.isInteger(qty) || qty < 1 || qty > 50) throw fail('Invalid item or quantity.');
    const m = await Menu.findById(r.menuItemId);
    if (!m || !m.isAvailable) throw fail(`${m ? m.name : 'An item'} is not available.`);
    items.push({ menuItem: m._id, name: m.name, quantity: qty, unitPrice: m.price, notes: String(r.notes || '').slice(0, 200) });
  }
  return items;
}
const total = items => items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
module.exports = { buildItems, total };
