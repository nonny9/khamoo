const express = require('express');
const Order = require('../models/Order');
const Menu = require('../models/Menu');
const Recipe = require('../models/Recipe');
const Ingredient = require('../models/Ingredient');
const Transaction = require('../models/Transaction');
const { protect, authorize } = require('../middleware/authMiddleware');
const { convertUnit } = require('../utils/unitConverter');
const { sendOrderStatusNotification } = require('../utils/lineService');

const router = express.Router();

// 1. สร้างออเดอร์ใหม่ (ลูกค้าสแกน QR สั่งเองได้ ไม่ต้องใช้ Token) + ตัดสต็อกอัตโนมัติ
router.post('/', async (req, res) => {
  try {
    // รับได้ทั้ง table_number หรือ table_no
    const table_number = req.body.table_number || req.body.table_no;
    const { items, line_user_id, line_display_name } = req.body;

    if (!table_number) {
      return res.status(400).json({ message: 'กรุณาระบุเลขโต๊ะ (table_number)' });
    }
    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'กรุณาเลือกรายการอาหารอย่างน้อย 1 รายการ' });
    }

    let total_amount = 0;
    const orderItems = [];
    let hasKitchenItem = false;

    // ตรวจสอบราคาและคำนวณยอดรวมจากฐานข้อมูลจริง
    for (const item of items) {
      const menu = await Menu.findById(item.menu_id);
      if (!menu) return res.status(404).json({ message: `ไม่พบเมนูรหัส ${item.menu_id}` });
      if (menu.status === 'out_of_stock') {
        return res.status(400).json({ message: `เมนู "${menu.name}" หมดชั่วคราว` });
      }

      if (menu.category !== 'เครื่องดื่ม') {
        hasKitchenItem = true;
      }

      total_amount += menu.price * item.quantity;
      orderItems.push({
        menu_id: menu._id,
        menu_name: menu.name,
        category: menu.category,
        price: menu.price,
        quantity: item.quantity,
        note: menu.category === 'เครื่องดื่ม' ? '' : (item.note || ''),
      });

      // ตัดสต็อกวัตถุดิบตามสูตร (Recipe) ของเมนูนี้ พร้อมแปลงหน่วยอัตโนมัติ
      const recipe = await Recipe.findOne({ menu_id: menu._id });
      if (recipe && recipe.ingredients_used.length > 0) {
        for (const ing of recipe.ingredients_used) {
          const stockItem = await Ingredient.findById(ing.ingredient_id);
          if (!stockItem) continue;

          // แปลงหน่วยจากสูตร (เช่น กรัม) -> หน่วยในคลัง (เช่น กิโลกรัม)
          const convertedPerDish = convertUnit(ing.amount, ing.unit, stockItem.unit);
          const totalDeduct = Number((convertedPerDish * item.quantity).toFixed(4));

          const updatedIng = await Ingredient.findByIdAndUpdate(
            ing.ingredient_id,
            { $inc: { quantity: -totalDeduct } },
            { new: true }
          );

          // แจ้งเตือน Real-time หากวัตถุดิบต่ำกว่าเกณฑ์ขั้นต่ำ
          if (updatedIng && updatedIng.quantity <= updatedIng.min_threshold) {
            const io = req.app.get('io');
            if (io) io.emit('low_stock_alert', updatedIng);
          }
        }
      }
    }

    const order_number = `ORD-${Date.now().toString().slice(-6)}`;

    // ถ้าออเดอร์นี้มีแต่เครื่องดื่มล้วน ให้เป็น served ทันที (ไม่ต้องไปค้างหน้าครัว)
    const initialStatus = hasKitchenItem ? 'pending' : 'served';

    const newOrder = await Order.create({
      order_number,
      table_number,
      items: orderItems,
      total_amount,
      status: initialStatus,
      line_user_id: line_user_id || null,
      line_display_name: line_display_name || '',
    });

    const io = req.app.get('io');
    if (io) io.emit('new_order', newOrder);

    res.status(201).json(newOrder);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 2. ดึงรายการออเดอร์ทั้งหมด (สำหรับหน้าครัว KDS และ แคชเชียร์)
router.get('/', protect, async (req, res) => {
  try {
    const { status } = req.query;
    let filter = {};
    if (status) filter.status = status;

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 3. ดึงออเดอร์ตาม ID (ให้ฝั่งลูกค้าใช้โหลดสถานะกลับมาหลังรีเฟรชหน้าเว็บหรือกลับมาจาก LINE)
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'ไม่พบข้อมูลออเดอร์นี้' });
    res.json(order);
  } catch (error) {
    res.status(400).json({ message: 'รหัสออเดอร์ไม่ถูกต้อง' });
  }
});

// 4. เพิ่มรายการลงในออเดอร์เดิม (สำหรับ POS เพิ่มเครื่องดื่ม/รายการเสริมเข้าบิลโต๊ะ)
router.post('/:id/items', protect, authorize('Admin', 'Manager', 'Cashier'), async (req, res) => {
  try {
    const { items } = req.body;
    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'กรุณาเลือกรายการที่ต้องการเพิ่ม' });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'ไม่พบออเดอร์นี้' });
    if (order.payment_status === 'paid') {
      return res.status(400).json({ message: 'บิลนี้ชำระเงินแล้ว ไม่สามารถเพิ่มรายการได้' });
    }

    let addedTotal = 0;
    for (const item of items) {
      const menu = await Menu.findById(item.menu_id);
      if (!menu) continue;

      addedTotal += menu.price * item.quantity;
      order.items.push({
        menu_id: menu._id,
        menu_name: menu.name,
        category: menu.category,
        price: menu.price,
        quantity: item.quantity,
        note: item.note || '',
      });
    }

    order.total_amount += addedTotal;
    await order.save();

    const io = req.app.get('io');
    if (io) io.emit('order_status_updated', order);

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 5. อัปเดตสถานะการทำอาหาร (ครัวกดเปลี่ยน: pending -> cooking -> ready -> served)
router.put('/:id/status', protect, authorize('Admin', 'Manager', 'Kitchen', 'Cashier'), async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!order) return res.status(404).json({ message: 'ไม่พบออเดอร์นี้' });

    // แจ้งเตือนสถานะออเดอร์เปลี่ยนแบบ Real-time
    const io = req.app.get('io');
    if (io) io.emit('order_status_updated', order);

    // ส่งแจ้งเตือนเข้าแชท LINE ลูกค้า (ถ้าเป็น Guest จะข้ามไปเอง)
    sendOrderStatusNotification(order);

    res.json(order);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// 6. ชำระเงินและปิดบิล
router.post('/:id/pay', protect, authorize('Admin', 'Manager', 'Cashier'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'ไม่พบข้อมูลออเดอร์' });
    if (order.payment_status === 'paid') {
      return res.status(400).json({ message: 'ออเดอร์นี้ชำระเงินเรียบร้อยแล้ว' });
    }

    // แปลงค่า payment_method ให้ตรงกับ enum ['Cash', 'PromptPay'] ใน Transaction.js
    const rawMethod = (req.body.payment_method || '').toLowerCase();
    const mappedMethod = rawMethod === 'cash' ? 'Cash' : 'PromptPay';

    const transaction = await Transaction.create({
      order_id: order._id,
      cashier_id: req.user._id || req.user.id,
      payment_method: mappedMethod,
      amount_paid: order.total_amount,
      slip_verified: true,
    });

    order.payment_status = 'paid';
    order.payment_method = mappedMethod;
    order.status = 'served';
    await order.save();

    const io = req.app.get('io');
    if (io) io.emit('order_paid', order);

    res.json({ message: 'ชำระเงินสำเร็จ', order, transaction });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;