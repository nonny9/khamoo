const mongoose = require('mongoose');

const menuSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true }, // เช่น ขาหมู, กะเพรา, กับข้าว, เครื่องดื่ม
  price: { type: Number, required: true, min: 0 },
  image_url: { type: String, default: '' },
  status: {
    type: String,
    enum: ['available', 'out_of_stock'],
    default: 'available',
  },
}, { timestamps: true });

menuSchema.index({ category: 1, status: 1 });

module.exports = mongoose.model('Menu', menuSchema);