const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// 1. API สมัครสมาชิก / สร้างบัญชีพนักงานใหม่ (POST /api/auth/register)
router.post('/register', async (req, res) => {
  try {
    const { username, password, fullname, role } = req.body;

    // เช็กว่ามี username นี้หรือยัง
    const userExists = await User.findOne({ username });
    if (userExists) {
      return res.status(400).json({ message: 'ชื่อผู้ใช้นี้มีในระบบแล้ว' });
    }

    // เข้ารหัสรหัสผ่านก่อนบันทึกลงฐานข้อมูล
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      username,
      password: hashedPassword,
      fullname,
      role: role || 'Cashier',
    });

    res.status(201).json({
      message: 'สร้างบัญชีสำเร็จ',
      user: {
        id: user._id,
        username: user.username,
        fullname: user.fullname,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 2. API เข้าสู่ระบบ (POST /api/auth/login)
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username });

    if (user && (await bcrypt.compare(password, user.password))) {
      // สร้าง JWT Token อายุ 1 วัน
      const token = jwt.sign(
        { id: user._id, role: user.role, fullname: user.fullname },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
      );

      res.json({
        message: 'เข้าสู่ระบบสำเร็จ',
        token,
        user: {
          id: user._id,
          username: user.username,
          fullname: user.fullname,
          role: user.role,
        },
      });
    } else {
      res.status(401).json({ message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// 3. API ดึงข้อมูลผู้ใช้ปัจจุบันจาก Token (GET /api/auth/me)
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});
// ดึงรายชื่อผู้ใช้งานทั้งหมด (Admin, Manager)
router.get('/users', protect, authorize('Admin', 'Manager'), async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ลบบัญชีผู้ใช้งาน (Admin)
router.delete('/users/:id', protect, authorize('Admin'), async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'ลบบัญชีผู้ใช้งานเรียบร้อยแล้ว' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;