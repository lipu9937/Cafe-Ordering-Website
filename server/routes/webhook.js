const router = require('express').Router();
const Payment = require('../models/Payment');
const gateway = require('../services/gateway');
const { verify } = require('../services/payments');
const Checkout = require('../models/Checkout');
const { reconcile } = require('../services/checkout');

// Razorpay calls this when a QR is paid. The signature proves it came from Razorpay, and we still
// re-check the payment with Razorpay's API before marking the bill paid.
router.post('/', async (req, res) => {
  if (!gateway.verifySignature(req.rawBody, req.get('X-Razorpay-Signature'), process.env.RAZORPAY_WEBHOOK_SECRET))
    return res.status(400).json({ message: 'Invalid signature' });
  const qrId = req.body && req.body.payload && req.body.payload.qr_code && req.body.payload.qr_code.entity && req.body.payload.qr_code.entity.id;
  if (req.body.event === 'qr_code.credited' && qrId) {
    const payment = await Payment.findOne({ gatewayQrId: qrId, status: 'Pending' });
    if (payment) await verify(payment, { force: true });
  }
  // Customer QR orders: place the order even if the customer's phone closed before returning to the page
  const paid = req.body && req.body.payload && req.body.payload.payment && req.body.payload.payment.entity;
  if (['order.paid', 'payment.captured'].includes(req.body.event) && paid && paid.order_id) {
    const checkout = await Checkout.findOne({ rzpOrderId: paid.order_id, status: 'created' });
    // an error here returns a 500, so Razorpay sends the event again
    if (checkout) await reconcile(checkout);
  }
  res.json({ ok: true });
});
module.exports = router;
