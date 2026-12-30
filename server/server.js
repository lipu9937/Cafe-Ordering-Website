process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
});

process.on('unhandledRejection', (err) => {
    console.error('UNHANDLED REJECTION:', err);
});

console.log('Starting Cafe Server...');



const path = require('path'), os = require('os');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('express-async-errors');
const express = require('express'), cors = require('cors');
const connectDB = require('./config/db');
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true }));
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/tables', require('./routes/tables'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/payments/webhook', require('./routes/webhook'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/users', require('./routes/users'));
app.use('/api/public', require('./routes/public'));
// The same server also serves the website (built into client/dist by "npm run build")
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));
const site = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(site));
app.use((err, req, res, next) => {
  const dup = err.code === 11000;
  const status = err.status || (dup || ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ message: dup ? 'That email or number is already in use.' : status < 500 ? err.message : 'Something went wrong on the server.' });
});
const PORT = process.env.PORT || 5000;
connectDB().then(() => require('./services/checkout').startSweeper()).then(() => app.listen(PORT, () => {
    console.log(`Cafe app running: http://localhost:${PORT}`);
    for (const n of Object.values(os.networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`Phones on the same Wi-Fi: http://${n.address}:${PORT}`);
    if (!require('fs').existsSync(path.join(site, 'index.html'))) console.warn('Website not built yet. Run "npm run build" in the main folder.');
    if (!require('./services/gateway').enabled()) console.warn('WARNING: customer QR ordering is OFF. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
  }))
  .catch(e => { console.error('Database connection failed:', e.message); process.exit(1); });
