const mongoose = require('mongoose');

const ingredientSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, default: 0, min: 0 }, // เก็บเป็นหน่วยย่อยสุด เช่น กรัม
  unit: { type: String, required: true }, // เช่น g, ml, ฟอง
  min_threshold: { type: Number, required: true, default: 500 },
  cost_per_unit: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Ingredient', ingredientSchema);