import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
} from 'lucide-react';

export default function AdminLayout({ children, title, subtitle }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem('user') || '{"fullname":"ผู้จัดการร้าน","role":"Admin"}');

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
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#7D2222] text-white shadow-sm border-l-4 border-amber-400'
                      : 'text-red-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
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

          {/* ข้อมูลโปรไฟล์มุมขวาบน */}
          <div className="flex items-center gap-4">
            <div className="relative p-2 text-gray-500 hover:bg-gray-100 rounded-full cursor-pointer">
              <Bell className="w-5 h-5" />
              <span className="w-2 h-2 bg-red-600 rounded-full absolute top-2 right-2" />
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