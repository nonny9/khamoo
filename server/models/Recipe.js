const mongoose = require('mongoose');

const recipeSchema = new mongoose.Schema({
  menu_id: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Menu', 
    required: true, 
    unique: true 
  },
  ingredients_used: [
    {
      ingredient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Ingredient', required: true },
      amount: { type: Number, required: true, min: 0 }, // ปริมาณที่ใช้ต่อ 1 จาน
    },
  ],
}, { timestamps: true });

module.exports = mongoose.model('Recipe', recipeSchema);