const mongoose = require('mongoose');

const ingredientSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  quantity: {
    type: Number,
    required: true,
    default: 0,
  },
  unit: {
    type: String,
    required: true,
    default: 'kg',
  },
  min_threshold: {
    type: Number,
    required: true,
    default: 0,
  },
  cost_per_unit: {
    type: Number,
    default: 0,
  },
  // ข้อมูลการนำเข้าล่าสุด
  last_import_date: {
    type: Date,
    default: Date.now,
  },
  supplier_name: {
    type: String,
    default: '',
    trim: true,
  },
  supplier_phone: {
    type: String,
    default: '',
    trim: true,
  },
  // ประวัติการนำเข้าแต่ละรอบ
  import_logs: [
    {
      import_date: { type: Date, default: Date.now },
      amount_added: { type: Number, required: true },
      unit: { type: String },
      supplier_name: { type: String, default: '' },
      supplier_phone: { type: String, default: '' },
    },
  ],
}, { timestamps: true });

module.exports = mongoose.model('Ingredient', ingredientSchema);