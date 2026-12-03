import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  Utensils,
  Clock,
  ChefHat,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

export default function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [menus, setMenus] = useState([]);

  const fetchData = async () => {
    try {
      const [orderRes, ingRes, menuRes] = await Promise.all([
        api.get('/orders'),
        api.get('/inventory/ingredients'),
        api.get('/menus'),
      ]);
      setOrders(orderRes.data);
      setIngredients(ingRes.data);
      setMenus(menuRes.data);
    } catch (err) {
      console.error('โหลดข้อมูล Dashboard ไม่สำเร็จ:', err);
    }
  };

  useEffect(() => {
    fetchData();

    // เชื่อมต่อ Socket.io เพื่ออัปเดตตัวเลขแบบ Real-time
    const socket = io('http://localhost:5000');
    socket.on('new_order', () => fetchData());
    socket.on('order_status_updated', () => fetchData());
    socket.on('order_paid', () => fetchData());
    socket.on('low_stock_alert', () => fetchData());

    return () => socket.disconnect();
  }, []);

  // คำนวณสถิติวันนี้
  const todayStr = new Date().toDateString();
  // ไม่นำบิลที่ยกเลิกมานับรวมในจำนวนออเดอร์วันนี้
    const todayOrders = orders.filter(
    (o) => new Date(o.createdAt).toDateString() === todayStr && o.status !== 'cancelled'
    );

  const todaySales = todayOrders
    .filter((o) => o.payment_status === 'paid')
    .reduce((sum, o) => sum + (o.total_amount || 0), 0);

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const cookingCount = orders.filter((o) => o.status === 'cooking').length;
  const readyCount = orders.filter((o) => o.status === 'ready').length;

  // กรองวัตถุดิบที่ต่ำกว่าหรือเท่ากับเกณฑ์ขั้นต่ำ
  const lowStockItems = ingredients.filter(
    (item) => item.quantity <= item.min_threshold
  );

  // คำนวณเมนูขายดี 5 อันดับแรก
  const menuSalesMap = {};
  todayOrders.forEach((order) => {
    order.items?.forEach((item) => {
      if (!menuSalesMap[item.menu_name]) {
        menuSalesMap[item.menu_name] = { name: item.menu_name, qty: 0, total: 0 };
      }
      menuSalesMap[item.menu_name].qty += item.quantity;
      menuSalesMap[item.menu_name].total += item.price * item.quantity;
    });
  });
  const topMenus = Object.values(menuSalesMap)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  return (
    <AdminLayout
      title="Dashboard ภาพรวมร้าน"
      subtitle="สรุปยอดขาย สถานะคิวครัว และแจ้งเตือนสต็อกแบบเรียลไทม์"
    >
      {/* การ์ดตัวเลขสรุป 4 ช่องด้านบน */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">ยอดขายที่ชำระแล้ววันนี้</p>
            <p className="text-2xl font-bold text-[#6B1D1D] mt-1">
              ฿{todaySales.toLocaleString()}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-red-50 text-[#6B1D1D] flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">ออเดอร์วันนี้ทั้งหมด</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">
              {todayOrders.length} <span className="text-sm font-normal text-gray-500">บิล</span>
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">เมนูพร้อมขายในร้าน</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">
              {menus.filter((m) => m.status === 'available').length}{' '}
              <span className="text-sm font-normal text-gray-500">/ {menus.length} เมนู</span>
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Utensils className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">วัตถุดิบใกล้หมดสต็อก</p>
            <p className={`text-2xl font-bold mt-1 ${lowStockItems.length > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {lowStockItems.length} <span className="text-sm font-normal text-gray-500">รายการ</span>
            </p>
          </div>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${lowStockItems.length > 0 ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-400'}`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* แถวกลาง: สถานะคิวครัวปัจจุบัน + แจ้งเตือนสต็อกใกล้หมด */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* สถานะคิวครัว */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-800">สถานะออเดอร์ในครัวปัจจุบัน</h3>
            <Link to="/kitchen" className="text-sm text-[#6B1D1D] font-medium flex items-center gap-1 hover:underline">
              ไปหน้าจอครัว <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-blue-700 text-xs font-semibold">
                <Clock className="w-4 h-4" /> รอทำ
              </div>
              <p className="text-2xl font-bold text-blue-800 mt-1">{pendingCount}</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-amber-700 text-xs font-semibold">
                <ChefHat className="w-4 h-4" /> กำลังทำ
              </div>
              <p className="text-2xl font-bold text-amber-800 mt-1">{cookingCount}</p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-emerald-700 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" /> พร้อมเสิร์ฟ
              </div>
              <p className="text-2xl font-bold text-emerald-800 mt-1">{readyCount}</p>
            </div>
          </div>

          {/* ตารางออเดอร์ล่าสุด 5 รายการ */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 bg-stone-50 border-y border-stone-200">
                <tr>
                  <th className="py-2.5 px-3">โต๊ะ</th>
                  <th className="py-2.5 px-3">รายการอาหาร</th>
                  <th className="py-2.5 px-3">ยอดรวม</th>
                  <th className="py-2.5 px-3">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {orders.slice(0, 5).map((order) => (
                  <tr key={order._id} className="hover:bg-stone-50/70">
                    <td className="py-3 px-3 font-bold text-[#6B1D1D]">โต๊ะ {order.table_number}</td>
                    <td className="py-3 px-3 text-gray-700">
                      {order.items.map((i) => `${i.menu_name} x${i.quantity}`).join(', ')}
                    </td>
                    <td className="py-3 px-3 font-medium">฿{order.total_amount}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                          order.status === 'pending'
                            ? 'bg-blue-100 text-blue-700'
                            : order.status === 'cooking'
                            ? 'bg-amber-100 text-amber-700'
                            : order.status === 'ready'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {order.status === 'pending' && 'รอทำ'}
                        {order.status === 'cooking' && 'กำลังทำ'}
                        {order.status === 'ready' && 'เสร็จแล้ว'}
                        {order.status === 'served' && 'เสิร์ฟแล้ว'}
                      </span>
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan="4" className="py-6 text-center text-gray-400">
                      ยังไม่มีรายการสั่งอาหารในระบบ
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* กล่องแจ้งเตือนวัตถุดิบใกล้หมด + เมนูขายดี */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600" /> สต็อกใกล้หมด
              </h3>
              <Link to="/inventory" className="text-xs text-[#6B1D1D] hover:underline">
                จัดการสต็อก
              </Link>
            </div>
            {lowStockItems.length === 0 ? (
              <p className="text-sm text-emerald-600 bg-emerald-50 p-3 rounded-xl text-center">
                วัตถุดิบทุกรายการมีเพียงพอ
              </p>
            ) : (
              <div className="space-y-2.5">
                {lowStockItems.map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between p-3 bg-red-50/70 border border-red-100 rounded-xl text-sm"
                  >
                    <div>
                      <p className="font-semibold text-gray-800">{item.name}</p>
                      <p className="text-xs text-gray-500">ขั้นต่ำ {item.min_threshold} {item.unit}</p>
                    </div>
                    <span className="font-bold text-red-600">
                      เหลือ {item.quantity} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
            <h3 className="font-bold text-gray-800 mb-3">เมนูขายดีวันนี้</h3>
            {topMenus.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">ยังไม่มีข้อมูลการขายวันนี้</p>
            ) : (
              <div className="space-y-3">
                {topMenus.map((m, idx) => (
                  <div key={m.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#6B1D1D] text-white text-xs flex items-center justify-center font-bold">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-gray-800">{m.name}</span>
                    </div>
                    <span className="text-gray-600 font-semibold">{m.qty} จาน</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}