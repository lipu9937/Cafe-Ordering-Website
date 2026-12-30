const { Schema, model } = require('mongoose');
module.exports = model('Settings', new Schema({
  cafeName: { type: String, default: 'My Cafe' },
  address: { type: String, default: '' },
  phone: { type: String, default: '' },
  gstin: { type: String, default: '' },
  gstRate: { type: Number, default: 5, min: 0, max: 28 },     // percent of GST already included in menu prices (split into CGST + SGST)
  paperWidth: { type: Number, default: 80 },                   // thermal paper width in mm (58 or 80)
  footer: { type: String, default: 'Thank you! Visit again.' }
}));
