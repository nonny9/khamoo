const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  order_number: { type: String },
  // 1-12 = โต๊ะหน้าร้าน, 0 = ออเดอร์กลับบ้าน (Takeaway)
  table_number: { type: Number, required: true },
  status: {
    type: String,
    enum: ['pending', 'cooking', 'ready', 'completed', 'cancelled', 'served'],
    default: 'pending',
  },
  items: [
    {
      menu_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Menu', required: true },
      menu_name: { type: String, required: true },
      category: { type: String, default: '' },
      quantity: { type: Number, required: true, min: 1 },
      price: { type: Number, required: true },
      note: { type: String, default: '' },
    },
  ],
  total_amount: { type: Number, required: true },
  payment_status: {
    type: String,
    enum: ['unpaid', 'paid'],
    default: 'unpaid',
  },
  payment_method: {
    type: String,
    enum: ['Cash', 'PromptPay'],
  },
  // ข้อมูลลูกค้าจาก LINE (ถ้าสั่งแบบ Walk-in / Guest จะเป็น null)
  line_user_id: {
    type: String,
    default: null,
  },
  line_display_name: {
    type: String,
    default: '',
  },
}, { timestamps: true });

// เพิ่ม Index เพื่อช่วยให้หน้าครัว (KDS) และหน้าแคชเชียร์ดึงบิลของวันนี้ได้รวดเร็ว
orderSchema.index({ createdAt: -1 });
orderSchema.index({ table_number: 1, payment_status: 1 });

module.exports = mongoose.model('Order', orderSchema);