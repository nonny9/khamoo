import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Clock, CheckCircle2, Flame, AlertCircle, X } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const STATUS_META = {
  cooking: {
    title: 'ยืนยันเริ่มทำอาหาร?',
    actionLabel: 'ยืนยัน เริ่มทำเลย',
    badgeText: 'กำลังปรุงอาหาร',
    btnClass: 'bg-blue-600 hover:bg-blue-700',
    iconClass: 'text-blue-600 bg-blue-100',
  },
  ready: {
    title: 'ยืนยันทำอาหารเสร็จแล้ว?',
    actionLabel: 'ยืนยัน พร้อมเสิร์ฟ',
    badgeText: 'พร้อมเสิร์ฟ',
    btnClass: 'bg-amber-500 hover:bg-amber-600',
    iconClass: 'text-amber-600 bg-amber-100',
  },
  served: {
    title: 'ยืนยันเสิร์ฟเรียบร้อย?',
    actionLabel: 'ยืนยัน นำออกจากคิว',
    badgeText: 'เสิร์ฟเรียบร้อย (นำออกจากหน้าจอครัว)',
    btnClass: 'bg-emerald-600 hover:bg-emerald-700',
    iconClass: 'text-emerald-600 bg-emerald-100',
  },
};

export default function KitchenDisplay() {
  const [orders, setOrders] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null); // { order, nextStatus }
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders');
      // เรียงคิวจากเก่าไปใหม่ (มาก่อนทำก่อน) และแสดงเฉพาะรายการที่ยังไม่เสิร์ฟและไม่ถูกยกเลิก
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
    const socket = io(SOCKET_URL);
    socket.on('new_order', () => fetchOrders());
    socket.on('order_status_updated', () => fetchOrders());
    socket.on('order_paid', () => fetchOrders());

    return () => socket.disconnect();
  }, []);

  // เปิดป๊อปอัพยืนยันก่อนเปลี่ยนสถานะ
  const openConfirmStatus = (order) => {
    const nextMap = {
      pending: 'cooking',
      cooking: 'ready',
      ready: 'served',
    };
    const nextStatus = nextMap[order.status];
    if (!nextStatus) return;

    setConfirmModal({ order, nextStatus });
  };

  // กดยืนยันในป๊อปอัพเพื่อยิง API เปลี่ยนสถานะจริง
  const confirmUpdateStatus = async () => {
    if (!confirmModal) return;
    const { order, nextStatus } = confirmModal;

    setIsUpdating(true);
    try {
      await api.put(`/orders/${order._id}/status`, { status: nextStatus });
      setConfirmModal(null);
      fetchOrders();
    } catch (err) {
      alert('อัปเดตสถานะไม่สำเร็จ');
    } finally {
      setIsUpdating(false);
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
                    - {item.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* กดเพื่อเปิดป๊อปอัพยืนยันเปลี่ยนสถานะ */}
        <button
          onClick={() => openConfirmStatus(order)}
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

  const currentMeta = confirmModal ? STATUS_META[confirmModal.nextStatus] : null;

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

      {/* ป๊อปอัพยืนยันการส่ง/เปลี่ยนสถานะออเดอร์ */}
      {confirmModal && currentMeta && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-fadeIn">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${currentMeta.iconClass}`}>
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-gray-900">{currentMeta.title}</h3>
                  <p className="text-xs text-gray-500">
                    โต๊ะ {confirmModal.order.table_number} • #{confirmModal.order.order_number}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* สรุปรายการอาหารที่จะยืนยัน */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 mb-4 space-y-1.5 max-h-48 overflow-y-auto">
              {confirmModal.order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-sm font-semibold text-gray-800">
                  <span>
                    {item.menu_name}
                    {item.note && <span className="text-red-600 text-xs ml-1.5">({item.note})</span>}
                  </span>
                  <span className="text-[#6B1D1D] font-bold">x{item.quantity}</span>
                </div>
              ))}
            </div>

            <p className="text-xs text-gray-500 mb-5">
              สถานะจะเปลี่ยนเป็น: <strong className="text-gray-800">{currentMeta.badgeText}</strong>
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => setConfirmModal(null)}
                className="py-2.5 px-4 rounded-xl text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={confirmUpdateStatus}
                className={`py-2.5 px-4 rounded-xl text-sm font-bold text-white shadow cursor-pointer disabled:opacity-60 ${currentMeta.btnClass}`}
              >
                {isUpdating ? 'กำลังบันทึก...' : currentMeta.actionLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}