const express = require('express');
const Ingredient = require('../models/Ingredient');
const Recipe = require('../models/Recipe');
const { protect, authorize } = require('../middleware/authMiddleware');
const { convertUnit } = require('../utils/unitConverter');

const router = express.Router();

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 1. ดูรายการวัตถุดิบทั้งหมดในคลัง
router.get('/ingredients', protect, async (req, res) => {
  try {
    const ingredients = await Ingredient.find().sort({ name: 1 });
    res.json(ingredients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 2. เพิ่มวัตถุดิบใหม่เข้าคลัง (รองรับแปลงหน่วยแจ้งเตือน + จดแหล่งนำเข้า + รวมยอดหากชื่อซ้ำ)
router.post('/ingredients', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const cleanName = (req.body.name || '').trim();
    const inputQty = Number(req.body.quantity) || 0;
    const inputUnit = (req.body.unit || '').trim();
    const inputThreshold = req.body.min_threshold !== undefined ? Number(req.body.min_threshold) : 0;
    const thresholdUnit = (req.body.threshold_unit || inputUnit).trim();
    const inputCost = req.body.cost_per_unit !== undefined ? Number(req.body.cost_per_unit) : 0;

    const importDate = req.body.import_date ? new Date(req.body.import_date) : new Date();
    const supplierName = (req.body.supplier_name || '').trim();
    const supplierPhone = (req.body.supplier_phone || '').trim();

    if (!cleanName) {
      return res.status(400).json({ message: 'กรุณาระบุชื่อวัตถุดิบ' });
    }

    const existing = await Ingredient.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(cleanName)}$`, 'i') },
    });

    if (existing) {
      // แปลงปริมาณที่เพิ่มใหม่ -> ให้ตรงกับหน่วยหลักในคลัง
      const convertedAddQty = convertUnit(inputQty, inputUnit, existing.unit);
      existing.quantity = Number((existing.quantity + convertedAddQty).toFixed(4));

      // แปลงจุดแจ้งเตือนขั้นต่ำ (ถ้ามีการกรอก) -> ให้ตรงกับหน่วยหลักในคลัง
      if (inputThreshold > 0) {
        existing.min_threshold = Number(convertUnit(inputThreshold, thresholdUnit, existing.unit).toFixed(4));
      }
      if (inputCost > 0) {
        existing.cost_per_unit = inputCost;
      }

      // อัปเดตข้อมูลนำเข้าล่าสุดและเก็บลงประวัติ
      existing.last_import_date = importDate;
      if (supplierName) existing.supplier_name = supplierName;
      if (supplierPhone) existing.supplier_phone = supplierPhone;

      existing.import_logs.push({
        import_date: importDate,
        amount_added: Number(convertedAddQty.toFixed(4)),
        unit: existing.unit,
        supplier_name: supplierName,
        supplier_phone: supplierPhone,
      });

      await existing.save();

      return res.status(200).json({
        merged: true,
        message: `พบ "${existing.name}" ในคลังแล้ว ระบบได้รวมยอดเพิ่มอีก ${Number(convertedAddQty.toFixed(4))} ${existing.unit} (รวมเป็น ${existing.quantity} ${existing.unit})`,
        ingredient: existing,
      });
    }

    // แปลงจุดแจ้งเตือนขั้นต่ำให้เป็นหน่วยเดียวกับหน่วยหลักในคลัง
    const convertedThreshold = Number(convertUnit(inputThreshold, thresholdUnit, inputUnit).toFixed(4));

    const ingredient = await Ingredient.create({
      name: cleanName,
      quantity: inputQty,
      unit: inputUnit,
      min_threshold: convertedThreshold,
      cost_per_unit: inputCost,
      last_import_date: importDate,
      supplier_name: supplierName,
      supplier_phone: supplierPhone,
      import_logs: [
        {
          import_date: importDate,
          amount_added: inputQty,
          unit: inputUnit,
          supplier_name: supplierName,
          supplier_phone: supplierPhone,
        },
      ],
    });

    res.status(201).json({
      merged: false,
      message: `เพิ่มวัตถุดิบ "${ingredient.name}" เรียบร้อยแล้ว`,
      ingredient,
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 3. เติมสต็อกพร้อมบันทึกวันที่/แหล่งนำเข้า/เบอร์ติดต่อ (Admin, Manager, Kitchen)
router.put('/ingredients/:id', protect, authorize('Admin', 'Manager', 'Kitchen'), async (req, res) => {
  try {
    const item = await Ingredient.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'ไม่พบวัตถุดิบนี้' });

    // กรณีส่งมาเป็นการเติมของเพิ่ม (มี add_quantity)
    if (req.body.add_quantity !== undefined) {
      const addQty = Number(req.body.add_quantity) || 0;
      const addUnit = (req.body.add_unit || item.unit).trim();
      const convertedAdd = Number(convertUnit(addQty, addUnit, item.unit).toFixed(4));

      const importDate = req.body.import_date ? new Date(req.body.import_date) : new Date();
      const supplierName = (req.body.supplier_name || '').trim();
      const supplierPhone = (req.body.supplier_phone || '').trim();

      item.quantity = Number((item.quantity + convertedAdd).toFixed(4));
      item.last_import_date = importDate;
      if (supplierName) item.supplier_name = supplierName;
      if (supplierPhone) item.supplier_phone = supplierPhone;

      item.import_logs.push({
        import_date: importDate,
        amount_added: convertedAdd,
        unit: item.unit,
        supplier_name: supplierName || item.supplier_name,
        supplier_phone: supplierPhone || item.supplier_phone,
      });

      await item.save();
      return res.json(item);
    }

    // กรณีแก้ไขฟิลด์ทั่วไป
    const updated = await Ingredient.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 4. ลบวัตถุดิบออกจากคลัง (Admin, Manager)
router.delete('/ingredients/:id', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const deleted = await Ingredient.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'ไม่พบวัตถุดิบนี้' });
    res.json({ message: `ลบ "${deleted.name}" เรียบร้อยแล้ว` });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 5. ดูสูตรอาหารทั้งหมด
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

// 6. สร้างหรืออัปเดตสูตรอาหารของเมนู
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