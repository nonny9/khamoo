const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  password: { type: String, required: true },
  fullname: { type: String, required: true },
  role: {
    type: String,
    enum: ['Admin', 'Manager', 'Kitchen', 'Cashier'],
    default: 'Cashier',
  },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);