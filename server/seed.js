require('dotenv').config();
const bcrypt = require('bcryptjs'), mongoose = require('mongoose');
const Order = require('./models/Order'), Payment = require('./models/Payment'), Method = require('./models/PaymentMethod');
const Counter = require('./models/Counter'), Settings = require('./models/Settings');
const User = require('./models/User'), Menu = require('./models/MenuItem'), Table = require('./models/Table');
(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const hash = p => bcrypt.hashSync(p, 10);
  await Order.deleteMany({}); await Payment.deleteMany({}); await Method.deleteMany({}); await User.deleteMany({}); await Counter.deleteMany({}); await Settings.deleteMany({}); await Settings.create({}); await Menu.deleteMany({}); await Table.deleteMany({});
  await User.insertMany([
    { name: 'Admin', email: 'admin@cafe.com', password: hash('admin123'), role: 'admin' },
    { name: 'Cook', email: 'cook@cafe.com', password: hash('cook123'), role: 'cook' },
    { name: 'Waiter', email: 'waiter@cafe.com', password: hash('waiter123'), role: 'waiter' }
  ]);
  await Table.insertMany([1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ tableNumber: n, capacity: n <= 4 ? 2 : 4 })));
  const m = (category, name, price, description = '') => ({ category, name, price, description });
  await Menu.insertMany([
    m('Coffee', 'Espresso', 90), m('Coffee', 'Cappuccino', 140, 'Double shot, steamed milk'), m('Coffee', 'Cold Coffee', 160),
    m('Tea', 'Masala Chai', 60), m('Tea', 'Green Tea', 80),
    m('Snacks', 'Veg Sandwich', 120), m('Snacks', 'French Fries', 110), m('Snacks', 'Paneer Wrap', 170),
    m('Dessert', 'Brownie', 130, 'Warm, with ice cream'), m('Dessert', 'Cheesecake', 180)
  ]);
  await Method.insertMany([{ type: 'Cash', label: 'Cash' }, { type: 'Card', label: 'Card' }]);
  console.log('Seeded. Logins: admin@cafe.com / admin123, cook@cafe.com / cook123, waiter@cafe.com / waiter123');
  process.exit(0);
})();
