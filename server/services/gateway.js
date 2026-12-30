const crypto = require('crypto');
const BASE = 'https://api.razorpay.com/v1';
const paise = rupees => Math.round(rupees * 100);

exports.enabled = () => !!((process.env.RAZORPAY_KEY_ID || '').trim() && (process.env.RAZORPAY_KEY_SECRET || '').trim());

async function call(path, { method = 'GET', body } = {}) {
  const auth = Buffer.from(`${(process.env.RAZORPAY_KEY_ID || '').trim()}:${(process.env.RAZORPAY_KEY_SECRET || '').trim()}`).toString('base64');
  const res = await fetch(BASE + path, {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` }, body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error((data.error && data.error.description) || 'Payment gateway error'), { status: 502 });
  return data;
}

// One single-use UPI QR per bill, fixed to the exact bill amount, valid for 30 minutes
exports.createQr = (amountRupees, label, ref) => call('/payments/qr_codes', { method: 'POST', body: {
  type: 'upi_qr', name: label, usage: 'single_use', fixed_amount: true, payment_amount: paise(amountRupees),
  description: label, close_by: Math.floor(Date.now() / 1000) + 30 * 60, notes: { billRef: String(ref) }
} });
exports.closeQr = id => call(`/payments/qr_codes/${id}/close`, { method: 'POST' }).catch(() => null);

// The money is real only when Razorpay itself lists a captured payment of the exact amount on this QR
exports.findCaptured = async (qrId, amountRupees) => {
  const data = await call(`/payments/qr_codes/${qrId}/payments?count=10`);
  return (data.items || []).find(p => p.status === 'captured' && p.amount === paise(amountRupees)) || null;
};

// Razorpay Checkout (used by customers ordering from the table QR)
exports.keyId = () => (process.env.RAZORPAY_KEY_ID || '').trim();
exports.createOrder = (amountPaise, receipt) => call('/orders', { method: 'POST', body: { amount: amountPaise, currency: 'INR', receipt } });
exports.orderPayments = async orderId => (await call(`/orders/${encodeURIComponent(orderId)}/payments`)).items || [];
exports.capture = (paymentId, amountPaise) => call(`/payments/${encodeURIComponent(paymentId)}/capture`, { method: 'POST', body: { amount: amountPaise, currency: 'INR' } });
exports.verifyCheckout = (orderId, paymentId, signature) => !!paymentId &&
  exports.verifySignature(`${orderId}|${paymentId}`, signature, (process.env.RAZORPAY_KEY_SECRET || '').trim());

exports.verifySignature = (rawBody, signature, secret) => {
  if (!rawBody || !signature || !secret) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(String(signature));
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};
