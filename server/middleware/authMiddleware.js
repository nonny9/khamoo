const jwt = require('jsonwebtoken');

// ตรวจสอบว่าผู้ใช้ส่ง Token มาถูกต้องหรือไม่
const protect = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ message: 'ไม่พบ Token กรุณาเข้าสู่ระบบก่อนใช้งาน' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // เก็บข้อมูล id, role, fullname ไว้ใช้ในด่านถัดไป
    next();
  } catch (error) {
    res.status(401).json({ message: 'Token ไม่ถูกต้องหรือหมดอายุแล้ว' });
  }
};

// ตรวจสอบตำแหน่ง (RBAC) เช่น authorize('Admin', 'Manager')
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `สิทธิ์ตำแหน่ง ${req.user.role} ไม่สามารถเข้าถึงส่วนนี้ได้` 
      });
    }
    next();
  };
};

module.exports = { protect, authorize };