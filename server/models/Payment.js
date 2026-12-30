const { Schema, model } = require('mongoose');
module.exports = model('Payment', new Schema({
  table: { type: Schema.Types.ObjectId, ref: 'Table', required: true },
  orders: [{ type: Schema.Types.ObjectId, ref: 'Order' }],
  amount: { type: Number, required: true },
  billNo: String,
  mode: { type: String, enum: ['Online', 'Offline'] },
  subtotal: Number, gstRate: Number, gstAmount: Number, roundOff: Number,
  voided: { type: Boolean, default: false },   // bill cancelled because the table ordered more; number is reused
  status: { type: String, enum: ['Pending', 'Paid'], default: 'Pending' },
  method: { type: String, enum: ['UPI', 'Cash', 'Card', 'NetBanking', 'Wallet', 'Online'] },
  refundDue: { type: Boolean, default: false },   // a paid QR order was cancelled
  reference: { type: String, default: '' },
  upiId: { type: String, default: '' },
  gatewayQrId: { type: String, default: '' },
  gatewayImageUrl: { type: String, default: '' },
  gatewayUpiLink: { type: String, default: '' },
  gatewayAmount: { type: Number, default: 0 },
  gatewayPaymentId: { type: String, default: '' },
  expiresAt: Date,
  paidAt: Date,
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  confirmedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true }));
