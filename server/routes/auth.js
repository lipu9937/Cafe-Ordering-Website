const router = require('express').Router();
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
router.post('/login', async (req, res) => {
  const { email = '', password = '' } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase() });
  if (!user || !(await bcrypt.compare(String(password), user.password)))
    return res.status(401).json({ message: 'Wrong email or password.' });
  if (!user.isActive) return res.status(403).json({ message: 'This account is turned off. Ask the admin.' });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, user: { id: user._id, name: user.name, role: user.role } });
});
router.get('/me', protect, (req, res) => res.json({ id: req.user._id, name: req.user.name, role: req.user.role }));
module.exports = router;
