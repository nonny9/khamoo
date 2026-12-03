const express = require('express');
const Ingredient = require('../models/Ingredient');
const Recipe = require('../models/Recipe');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// 1. ดูรายการวัตถุดิบทั้งหมดในคลัง
router.get('/ingredients', protect, async (req, res) => {
  try {
    const ingredients = await Ingredient.find().sort({ name: 1 });
    res.json(ingredients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 2. เพิ่มวัตถุดิบใหม่เข้าคลัง (Admin, Manager)
router.post('/ingredients', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const ingredient = await Ingredient.create(req.body);
    res.status(201).json(ingredient);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 3. เติมสต็อก หรือ แก้ไขจำนวนวัตถุดิบ (Admin, Manager, Kitchen)
router.put('/ingredients/:id', protect, authorize('Admin', 'Manager', 'Kitchen'), async (req, res) => {
  try {
    const updated = await Ingredient.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'ไม่พบวัตถุดิบนี้' });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 4. ดูสูตรอาหารทั้งหมด
router.get('/recipes', protect, async (req, res) => {
  try {
    const recipes = await Recipe.find()
      .populate('menu_id', 'name price category')
      .populate('ingredients_used.ingredient_id', 'name unit quantity');
    res.json(recipes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 5. สร้างหรืออัปเดตสูตรอาหารของเมนู
router.post('/recipes', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const { menu_id, ingredients_used } = req.body;
    const recipe = await Recipe.findOneAndUpdate(
      { menu_id },
      { menu_id, ingredients_used },
      { new: true, upsert: true, runValidators: true }
    );
    res.status(201).json(recipe);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;