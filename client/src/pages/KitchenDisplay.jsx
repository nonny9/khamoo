import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Clock, ChefHat, CheckCircle2, Flame } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

export default function KitchenDisplay() {
  const [orders, setOrders] = useState([]);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders');
      // เรียงคิวจากเก่าไปใหม่ (มาก่อนทำก่อน) และแสดงเฉพาะรายการที่ยังไม่เสิร์ฟ
      // แสดงเฉพาะรายการที่ยังไม่เสิร์ฟและไม่ถูกยกเลิก
    const active = res.data
    .filter((o) => o.status !== 'served' && o.status !== 'cancelled')
    .reverse();
      setOrders(active);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOrders();

    // รับออเดอร์ใหม่เด้งเข้าหน้าจอครัวทันทีแบบ Real-time
    const socket = io('http://localhost:5000');
    socket.on('new_order', () => fetchOrders());
    socket.on('order_status_updated', () => fetchOrders());
    socket.on('order_paid', () => fetchOrders());

    return () => socket.disconnect();
  }, []);

  const handleNextStatus = async (order) => {
    const nextMap = {
      pending: 'cooking',
      cooking: 'ready',
      ready: 'served',
    };
    const nextStatus = nextMap[order.status];
    if (!nextStatus) return;

    try {
      await api.put(`/orders/${order._id}/status`, { status: nextStatus });
      fetchOrders();
    } catch (err) {
      alert('อัปเดตสถานะไม่สำเร็จ');
    }
  };

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const cookingOrders = orders.filter((o) => o.status === 'cooking');
  const readyOrders = orders.filter((o) => o.status === 'ready');

  const renderOrderCard = (order) => {
    const timeStr = new Date(order.createdAt).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <div
        key={order._id}
        className={`bg-white rounded-2xl border-2 p-4 shadow-sm flex flex-col justify-between ${
          order.status === 'pending'
            ? 'border-blue-400'
            : order.status === 'cooking'
            ? 'border-amber-400'
            : 'border-emerald-400'
        }`}
      >
        <div>
          {/* หัวการ์ด: เลขโต๊ะใหญ่ชัดเจน + เวลาสั่ง */}
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-gray-100">
            <div>
              <span className="text-xl font-extrabold text-[#6B1D1D]">
                โต๊ะ {order.table_number}
              </span>
              <p className="text-xs text-gray-400">#{order.order_number}</p>
            </div>
            <span className="text-xs font-semibold bg-stone-100 text-gray-700 px-2.5 py-1 rounded-lg">
              {timeStr} น.
            </span>
          </div>

          {/* รายการอาหารในออเดอร์ */}
          <ul className="space-y-2.5 mb-4">
            {order.items.map((item, idx) => (
              <li key={idx} className="text-base">
                <div className="flex justify-between font-bold text-gray-800">
                  <span>{item.menu_name}</span>
                  <span className="text-[#6B1D1D]">x{item.quantity}</span>
                </div>
                {item.note && (
                  <p className="text-xs font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg mt-1">
                    * {item.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* ปุ่มเดียวขนาดใหญ่กดเปลี่ยนสถานะได้ทันที */}
        <button
          onClick={() => handleNextStatus(order)}
          className={`w-full py-3 rounded-xl font-bold text-white text-sm shadow transition cursor-pointer ${
            order.status === 'pending'
              ? 'bg-blue-600 hover:bg-blue-700'
              : order.status === 'cooking'
              ? 'bg-amber-500 hover:bg-amber-600'
              : 'bg-emerald-600 hover:bg-emerald-700'
          }`}
        >
          {order.status === 'pending' && 'รับออเดอร์ / เริ่มทำ'}
          {order.status === 'cooking' && 'ทำเสร็จแล้ว (พร้อมเสิร์ฟ)'}
          {order.status === 'ready' && 'เสิร์ฟเรียบร้อย (นำออกจากคิว)'}
        </button>
      </div>
    );
  };

  return (
    <AdminLayout
      title="คิวอาหารในครัว (Kitchen Display System)"
      subtitle="เรียงลำดับตามเวลาก่อน-หลัง อัปเดตอัตโนมัติแบบเรียลไทม์"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* คอลัมน์ 1: รอทำ */}
        <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-blue-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" /> รอทำ (ออเดอร์ใหม่)
            </h3>
            <span className="bg-blue-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              {pendingOrders.length}
            </span>
          </div>
          <div className="space-y-4">
            {pendingOrders.map(renderOrderCard)}
            {pendingOrders.length === 0 && (
              <p className="text-sm text-blue-400 text-center py-8">ไม่มีออเดอร์รอทำ</p>
            )}
          </div>
        </div>

        {/* คอลัมน์ 2: กำลังทำ */}
        <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-amber-900 flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-600" /> กำลังปรุงอาหาร
            </h3>
            <span className="bg-amber-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              {cookingOrders.length}
            </span>
          </div>
          <div className="space-y-4">
            {cookingOrders.map(renderOrderCard)}
            {cookingOrders.length === 0 && (
              <p className="text-sm text-amber-500/70 text-center py-8">ไม่มีรายการกำลังทำ</p>
            )}
          </div>
        </div>

        {/* คอลัมน์ 3: เสร็จแล้ว */}
        <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" /> เสร็จแล้ว (พร้อมเสิร์ฟ)
            </h3>
            <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              {readyOrders.length}
            </span>
          </div>
          <div className="space-y-4">
            {readyOrders.map(renderOrderCard)}
            {readyOrders.length === 0 && (
              <p className="text-sm text-emerald-600/60 text-center py-8">ยังไม่มีรายการพร้อมเสิร์ฟ</p>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}