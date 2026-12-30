const Payment = require('../models/Payment'), Order = require('../models/Order');
const gateway = require('./gateway');
const lastCheck = new Map();

// Idempotent: only the first caller (webhook, status poll, or staff) closes a bill
async function markPaid(id, fields = {}) {
  const p = await Payment.findOneAndUpdate({ _id: id, status: 'Pending' },
    { $set: { status: 'Paid', paidAt: new Date(), ...fields } }, { new: true });
  if (p) await Order.updateMany({ _id: { $in: p.orders } }, { isPaid: true });
  return p;
}

// Ask Razorpay whether this bill's QR has been paid; marks the bill paid if so
async function verify(payment, { force = false } = {}) {
  if (payment.status !== 'Pending' || payment.voided || !payment.gatewayQrId || !gateway.enabled()) return payment;
  const key = String(payment._id);
  if (!force && Date.now() - (lastCheck.get(key) || 0) < 2500) return payment;
  lastCheck.set(key, Date.now());
  try {
    const found = await gateway.findCaptured(payment.gatewayQrId, payment.amount);
    if (found) return (await markPaid(payment._id, { method: 'UPI', reference: found.id, gatewayPaymentId: found.id })) || (await Payment.findById(payment._id));
  } catch (e) { console.error('Gateway check failed:', e.message); }
  return payment;
}
module.exports = { markPaid, verify };
