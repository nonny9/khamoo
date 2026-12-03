const express = require('express');
const Menu = require('../models/Menu');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// 1. ดึงรายการเมนูทั้งหมด
router.get('/', async (req, res) => {
  try {
    const { category, status } = req.query;
    let filter = {};
    if (category) filter.category = category;
    if (status) filter.status = status;

    const menus = await Menu.find(filter).sort({ category: 1, createdAt: -1 });
    res.json(menus);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 2. เพิ่มเมนูอาหารใหม่ (Admin, Manager)
router.post('/', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const { name, category, price, image_url, status } = req.body;
    const menu = await Menu.create({ name, category, price, image_url, status });
    res.status(201).json(menu);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 3. แก้ไขเมนู / ปรับสถานะสินค้าหมด (Admin, Manager, Kitchen)
router.put('/:id', protect, authorize('Admin', 'Manager', 'Kitchen'), async (req, res) => {
  try {
    const updatedMenu = await Menu.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!updatedMenu) return res.status(404).json({ message: 'ไม่พบเมนูนี้' });

    const io = req.app.get('io');
    if (io) io.emit('menu_updated', updatedMenu);

    res.json(updatedMenu);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 4. ลบเมนูอาหาร (Admin, Manager)
router.delete('/:id', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const deletedMenu = await Menu.findByIdAndDelete(req.params.id);
    if (!deletedMenu) return res.status(404).json({ message: 'ไม่พบเมนูนี้' });
    res.json({ message: 'ลบเมนูเรียบร้อยแล้ว' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;