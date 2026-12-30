const { Schema, model } = require('mongoose');
module.exports = model('PaymentMethod', new Schema({
  type: { type: String, enum: ['UPI', 'Cash', 'Card'], required: true },
  label: { type: String, required: true, trim: true },
  payeeName: { type: String, default: '', trim: true },
  upiId: { type: String, default: '', trim: true },
  isActive: { type: Boolean, default: true },
  isDefault: { type: Boolean, default: false }
}, { timestamps: true }));
