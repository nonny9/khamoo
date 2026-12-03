require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const orderRoutes = require('./routes/orderRoutes');

// เชื่อมต่อฐานข้อมูล
connectDB();

const app = express();
const server = http.createServer(app);

// ตั้งค่า Socket.io
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

app.use(cors());
app.use(express.json());
app.set('io', io);

// ใช้งาน Routes ทั้งหมด
app.use('/api/auth', authRoutes);
app.use('/api/menus', menuRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);

// ทดสอบหน้าแรก
app.get('/', (req, res) => {
  res.send('API ระบบบริหารจัดการร้านขาหมูเราเพราให้ พร้อมทำงาน!');
});

io.on('connection', (socket) => {
  console.log(`Client เชื่อมต่อเข้ามาแล้ว: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`Client ตัดการเชื่อมต่อ: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server กำลังทำงานที่พอร์ต ${PORT}`);
});