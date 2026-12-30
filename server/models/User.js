const { Schema, model } = require('mongoose');
module.exports = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['waiter', 'cook', 'admin'], required: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true }));
