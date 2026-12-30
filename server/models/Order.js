const { Schema, model } = require('mongoose');
module.exports = model('Order', new Schema({
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true },
  waiter: { type: Schema.Types.ObjectId, ref: 'User' },           // empty for orders placed by the customer
  source: { type: String, enum: ['staff', 'qr'], default: 'staff' },
  customerName: { type: String, default: '' },
  items: [{
    menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem' },
    name: String, quantity: { type: Number, min: 1 }, unitPrice: Number, notes: { type: String, default: '' }
  }],
  totalAmount: { type: Number, default: 0 },
  status: { type: String, enum: ['Pending', 'Preparing', 'Ready', 'Served', 'Cancelled'], default: 'Pending' },
  isPaid: { type: Boolean, default: false }
}, { timestamps: true }));
