const { Schema, model } = require('mongoose');
module.exports = model('Table', new Schema({
  tableNumber: { type: Number, required: true, unique: true },
  capacity: { type: Number, default: 4 },
  isActive: { type: Boolean, default: true },
  qrToken: { type: String, default: '' }                     // secret part of the table's ordering link
}));
