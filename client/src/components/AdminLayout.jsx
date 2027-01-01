import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Package,
  BookOpen,
  ChefHat,
  CreditCard,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Bell,
  QrCode,
  Volume2,
  VolumeX,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import api from '../api/axios';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

// ฟังก์ชันสร้างเสียงแจ้งเตือน "ติ๊ง-หน่อง" ด้วย Web Audio API (ไม่ต้องใช้ไฟล์เสียงภายนอก)
function playNotificationSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const playTone = (freq, startTime, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.25, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const now = ctx.currentTime;
    playTone(880, now, 0.25);        // โน้ต A5 (ติ๊ง)
    playTone(1174.66, now + 0.18, 0.4); // โน้ต D6 (หน่อง)
  } catch (err) {
    console.warn('เบราว์เซอร์บล็อกเสียงอัตโนมัติ จนกว่าผู้ใช้จะคลิกหน้าจอ:', err);
  }
}

export default function AdminLayout({ children, title, subtitle }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);

  const notifRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const location = useLocation();
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem('user') || '{"fullname":"ผู้จัดการร้าน","role":"Admin"}');

  // ดึงข้อมูลออเดอร์รอทำ + วัตถุดิบใกล้หมดมารวมไว้ที่ศูนย์แจ้งเตือน
  const fetchNotifications = async () => {
    try {
      const [ordersRes, ingRes] = await Promise.all([
        api.get('/orders'),
        api.get('/inventory/ingredients'),
      ]);

      const pending = (ordersRes.data || []).filter((o) => o.status === 'pending');
      const lowStock = (ingRes.data || []).filter((i) => i.quantity <= i.min_threshold);

      setPendingOrders(pending);
      setLowStockItems(lowStock);
    } catch (err) {
      console.error('โหลดข้อมูลแจ้งเตือนไม่สำเร็จ:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();

    const socket = io(SOCKET_URL);

    // เมื่อมีออเดอร์ใหม่เข้ามา -> เล่นเสียง + อัปเดตตัวเลขและรายการทันที ไม่ต้องรอ API
    socket.on('new_order', (newOrder) => {
      if (soundEnabledRef.current) {
        playNotificationSound();
      }

      if (newOrder && newOrder._id && newOrder.status === 'pending') {
        setPendingOrders((prev) =>
          prev.some((o) => o._id === newOrder._id) ? prev : [newOrder, ...prev]
        );
      }

      // หน่วง 400ms แล้วค่อยซิงค์ยอดกับฐานข้อมูลอีกครั้ง
      setTimeout(() => fetchNotifications(), 400);
    });

    // เมื่อมีการเปลี่ยนสถานะออเดอร์ -> อัปเดตออกจากคิวทันทีถ้าไม่ใช่ pending แล้ว
    socket.on('order_status_updated', (updatedOrder) => {
      if (updatedOrder && updatedOrder._id) {
        setPendingOrders((prev) => {
          if (updatedOrder.status === 'pending') {
            return prev.some((o) => o._id === updatedOrder._id)
              ? prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
              : [updatedOrder, ...prev];
          }
          return prev.filter((o) => o._id !== updatedOrder._id);
        });
      }
      setTimeout(() => fetchNotifications(), 400);
    });

    socket.on('order_paid', (paidOrder) => {
      if (paidOrder && paidOrder._id) {
        setPendingOrders((prev) => prev.filter((o) => o._id !== paidOrder._id));
      }
      setTimeout(() => fetchNotifications(), 400);
    });

    socket.on('low_stock_alert', (updatedIng) => {
      if (soundEnabledRef.current) {
        playNotificationSound();
      }
      if (updatedIng && updatedIng._id) {
        setLowStockItems((prev) => {
          const exists = prev.some((i) => i._id === updatedIng._id);
          if (updatedIng.quantity <= updatedIng.min_threshold) {
            return exists
              ? prev.map((i) => (i._id === updatedIng._id ? updatedIng : i))
              : [updatedIng, ...prev];
          }
          return prev.filter((i) => i._id !== updatedIng._id);
        });
      }
      setTimeout(() => fetchNotifications(), 400);
    });

    return () => socket.disconnect();
  }, []);

  // ปิดกล่องแจ้งเตือนเมื่อคลิกพื้นที่ด้านนอก
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'Manager'] },
    { path: '/menus', label: 'เมนูอาหาร', icon: UtensilsCrossed, roles: ['Admin', 'Manager'] },
    { path: '/inventory', label: 'วัตถุดิบและสต็อก', icon: Package, roles: ['Admin', 'Manager', 'Kitchen'] },
    { path: '/recipes', label: 'สูตรอาหาร', icon: BookOpen, roles: ['Admin', 'Manager'] },
    { path: '/kitchen', label: 'คิวครัว (KDS)', icon: ChefHat, roles: ['Admin', 'Manager', 'Kitchen'] },
    { path: '/pos', label: 'ชำระเงิน (POS)', icon: CreditCard, roles: ['Admin', 'Manager', 'Cashier'] },
    { path: '/users', label: 'จัดการผู้ใช้งาน/สิทธิ์', icon: ShieldCheck, roles: ['Admin', 'Manager'] },
  ];

  const filteredMenu = navItems.filter((item) => item.roles.includes(user.role));
  const totalNotifCount = pendingOrders.length + lowStockItems.length;

  return (
    <div className="min-h-screen flex bg-[#FDFBF7] text-gray-800">
      {/* Overlay สำหรับมือถือ */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar สีน้ำตาลแดงเข้ม */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-30 w-64 bg-[#5A1515] text-white flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* โลโก้ร้าน */}
          <div className="p-5 flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center text-2xl shadow">
                🐷
              </div>
              <div>
                <h1 className="font-bold text-base leading-tight">ขาหมูเราเพราให้</h1>
                <p className="text-[10px] tracking-wider text-amber-200/80">KHA MOO RAO PHRAO HAI</p>
              </div>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* เมนูนำทาง */}
          <nav className="p-3 space-y-1 mt-2">
            {filteredMenu.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              const isKitchen = item.path === '/kitchen';
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#7D2222] text-white shadow-sm border-l-4 border-amber-400'
                      : 'text-red-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </div>

                  {isKitchen && pendingOrders.length > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 bg-amber-400 text-[#5A1515] text-xs font-bold rounded-full flex items-center justify-center shadow-sm animate-pulse">
                      {pendingOrders.length}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* ปุ่มทางลัดเปิดหน้าลูกค้าสแกน QR สั่งอาหาร */}
            <Link
              to="/order/1"
              target="_blank"
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-amber-300 hover:bg-white/10 transition mt-4 border border-amber-400/30"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>จำลอง QR สั่งอาหาร (โต๊ะ 1)</span>
            </Link>
          </nav>
        </div>

        {/* การ์ดเมนูแนะนำด้านล่าง Sidebar + ปุ่มออกจากระบบ */}
        <div className="p-4 space-y-3">
          <div className="bg-[#450E0E] rounded-2xl p-3.5 border border-white/10 hidden sm:block">
            <img
              src="https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=400&auto=format&fit=crop"
              alt="ขาหมูพิเศษ"
              className="w-full h-24 object-cover rounded-xl mb-2.5"
            />
            <p className="text-xs font-semibold text-amber-300">ขาหมูเราเพราให้</p>
            <p className="text-[11px] text-red-100/70">อร่อยเข้มข้น ทุกจานประทับใจ</p>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-950 hover:text-white transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* พื้นที่หลักฝั่งขวา */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header ด้านบน */}
        <header className="bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-gray-800">{title}</h2>
              {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
            </div>
          </div>

          {/* ศูนย์แจ้งเตือน + ข้อมูลโปรไฟล์มุมขวาบน */}
          <div className="flex items-center gap-4">
            {/* ปุ่มกระดิ่งแจ้งเตือนรวม */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-gray-600 hover:bg-stone-100 rounded-full cursor-pointer transition"
                title="การแจ้งเตือนออเดอร์และสต็อกวัตถุดิบ"
              >
                <Bell className="w-5 h-5" />
                {totalNotifCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center absolute -top-0.5 -right-0.5 shadow">
                    {totalNotifCount}
                  </span>
                )}
              </button>

              {/* กล่อง Dropdown สรุปแจ้งเตือนรวม */}
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden z-50">
                  {/* หัวกล่องแจ้งเตือน + ปุ่มเปิด/ปิดเสียง */}
                  <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-gray-800">ศูนย์แจ้งเตือนร้านค้า</h4>
                      <p className="text-[11px] text-gray-500">
                        ออเดอร์รอทำ {pendingOrders.length} • วัตถุดิบใกล้หมด {lowStockItems.length}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextState = !soundEnabled;
                        setSoundEnabled(nextState);
                        if (nextState) playNotificationSound(); // ทดสอบเสียงทันทีเมื่อกดเปิด
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                        soundEnabled
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                      }`}
                      title={soundEnabled ? 'คลิกเพื่อปิดเสียงแจ้งเตือน' : 'คลิกเพื่อเปิดเสียงแจ้งเตือน'}
                    >
                      {soundEnabled ? (
                        <>
                          <Volume2 className="w-3.5 h-3.5" /> เปิดเสียง
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-3.5 h-3.5" /> ปิดเสียง
                        </>
                      )}
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
                    {/* 1. หมวดออเดอร์ที่รอรับ (Pending Orders) */}
                    <div className="p-3">
                      <p className="text-xs font-bold text-blue-800 flex items-center gap-1.5 mb-2">
                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                        ออเดอร์ใหม่รอเข้าครัว ({pendingOrders.length})
                      </p>
                      {pendingOrders.length > 0 ? (
                        <div className="space-y-1.5">
                          {pendingOrders.map((order) => (
                            <button
                              key={order._id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate('/kitchen');
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl bg-blue-50/70 hover:bg-blue-100/80 transition flex items-center justify-between cursor-pointer"
                            >
                              <div>
                                <span className="font-bold text-xs text-gray-800">
                                  {Number(order.table_number) === 0
                                    ? 'กลับบ้าน'
                                    : `โต๊ะ ${order.table_number}`}
                                </span>
                                <span className="text-[11px] text-gray-500 ml-1.5">
                                  (#{order.order_number})
                                </span>
                                <p className="text-[11px] text-gray-600 truncate max-w-[200px]">
                                  {order.items.map((i) => `${i.menu_name} x${i.quantity}`).join(', ')}
                                </p>
                              </div>
                              <span className="text-[11px] font-bold text-blue-700 shrink-0">
                                ไปหน้าครัว →
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400 py-2 text-center">ไม่มีออเดอร์ค้างรอทำ</p>
                      )}
                    </div>

                    {/* 2. หมวดวัตถุดิบใกล้หมด / หมดสต็อก */}
                    <div className="p-3">
                      <p className="text-xs font-bold text-red-800 flex items-center gap-1.5 mb-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                        วัตถุดิบใกล้หมด / หมดสต็อก ({lowStockItems.length})
                      </p>
                      {lowStockItems.length > 0 ? (
                        <div className="space-y-1.5">
                          {lowStockItems.map((item) => {
                            const isOut = item.quantity <= 0;
                            return (
                              <button
                                key={item._id}
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  navigate('/inventory');
                                }}
                                className="w-full text-left px-3 py-2 rounded-xl bg-red-50/70 hover:bg-red-100/80 transition flex items-center justify-between cursor-pointer"
                              >
                                <div>
                                  <p className="font-bold text-xs text-gray-800">{item.name}</p>
                                  <p className="text-[11px] text-red-600 font-semibold">
                                    {isOut
                                      ? 'หมดสต็อกแล้ว! (0)'
                                      : `เหลือ ${Number(item.quantity.toFixed(3))} ${item.unit} (เกณฑ์ ${item.min_threshold} ${item.unit})`}
                                  </p>
                                </div>
                                <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-lg shrink-0">
                                  เติมของ
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-emerald-600 py-2 text-center">
                          วัตถุดิบทุกรายการอยู่ในเกณฑ์ปกติ
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pl-3 border-l border-gray-200">
              <div className="w-9 h-9 rounded-full bg-[#6B1D1D] text-white flex items-center justify-center font-bold text-sm">
                {user.fullname?.charAt(0) || 'A'}
              </div>
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-gray-800 leading-none">{user.fullname}</p>
                <p className="text-xs text-[#6B1D1D] font-medium mt-1">{user.role}</p>
              </div>
            </div>
          </div>
        </header>

        {/* เนื้อหาแต่ละหน้า */}
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}