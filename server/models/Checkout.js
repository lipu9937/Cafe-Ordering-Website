const { Schema, model } = require('mongoose');
// A customer's cart while it is being paid for. It becomes a kitchen order only after payment.
module.exports = model('Checkout', new Schema({
  ref: { type: String, required: true, unique: true },          // secret the customer's phone uses to follow the order
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true },
  items: [{ menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem' }, name: String, quantity: Number, unitPrice: Number, notes: String }],
  customerName: { type: String, default: '' },
  amountPaise: { type: Number, required: true },
  rzpOrderId: { type: String, required: true, unique: true },
  status: { type: String, enum: ['created', 'paid'], default: 'created' },
  // ids are fixed up front, so the same payment can never create two orders
  orderId: { type: Schema.Types.ObjectId, required: true },
  paymentId: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true }));
