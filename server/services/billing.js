const Counter = require('../models/Counter'), Settings = require('../models/Settings');
const toP = r => Math.round(r * 100), fromP = p => p / 100;   // money is calculated in paise to avoid float errors

exports.getSettings = () => Settings.findOneAndUpdate({}, {}, { upsert: true, new: true, setDefaultsOnInsert: true });

// Sequential bill numbers: B-0001, B-0002, ...
exports.nextBillNo = async () => {
  const c = await Counter.findOneAndUpdate({ _id: 'bill' }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return 'B-' + String(c.seq).padStart(4, '0');
};

// Menu prices are marked prices that ALREADY INCLUDE GST, so the customer pays exactly the sum of the marked prices.
// The GST inside that total is worked out backwards: taxable = total / (1 + rate), GST = total - taxable,
// split equally into CGST and SGST. Nothing is added on top.
exports.computeBill = (orders, gstRate) => {
  const map = new Map();
  for (const o of orders) for (const i of o.items) {
    const k = `${i.name}|${i.unitPrice}`;
    const e = map.get(k) || { name: i.name, unitPrice: i.unitPrice, quantity: 0 };
    e.quantity += i.quantity; map.set(k, e);
  }
  const items = [...map.values()].map(i => ({ ...i, amount: fromP(toP(i.unitPrice) * i.quantity) }));
  const totalP = items.reduce((s, i) => s + toP(i.unitPrice) * i.quantity, 0);
  const taxableP = Math.round(totalP * 100 / (100 + gstRate));
  const gstP = totalP - taxableP;
  const cgstP = Math.round(gstP / 2), sgstP = gstP - cgstP;
  return { items, taxable: fromP(taxableP), gstRate, gst: fromP(gstP), cgst: fromP(cgstP), sgst: fromP(sgstP), total: fromP(totalP) };
};
