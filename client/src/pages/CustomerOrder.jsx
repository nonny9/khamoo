import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import liff from '@line/liff';
import {
  ShoppingCart,
  Plus,
  Minus,
  Send,
  Clock,
  ChefHat,
  CheckCircle2,
  X,
  MessageSquarePlus,
} from 'lucide-react';
import api from '../api/axios';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
const LIFF_ID = import.meta.env.VITE_LIFF_ID;
const CATEGORIES = ['ทั้งหมด', 'ขาหมู', 'ข้าวกะเพรา', 'เมนูเส้น', 'ทานเล่น', 'เครื่องดื่ม'];

export default function CustomerOrder() {
  const { tableNumber: paramTable } = useParams();
  const [searchParams] = useSearchParams();
  const tableNumber = paramTable || searchParams.get('table') || '1';
  const storageKey = `active_order_ids_table_${tableNumber}`;

  const [menus, setMenus] = useState([]);
  const [selectedCat, setSelectedCat] = useState('ทั้งหมด');
  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [activeOrders, setActiveOrders] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);

  // ข้อมูล LINE LIFF (ถ้าเป็นลูกค้า Walk-in / Guest จะเป็น null)
  const [lineProfile, setLineProfile] = useState(null);
  const [isInLine, setIsInLine] = useState(false);

  const saveOrderIds = useCallback(
    (orders) => {
      const unpaidIds = orders
        .filter((o) => o.payment_status !== 'paid')
        .map((o) => o._id);
      if (unpaidIds.length > 0) {
        localStorage.setItem(storageKey, JSON.stringify([...new Set(unpaidIds)]));
      } else {
        localStorage.removeItem(storageKey);
      }
    },
    [storageKey]
  );

  const fetchMenus = async () => {
    try {
      const res = await api.get('/menus');
      setMenus(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // โหลดสถานะออเดอร์เดิมกลับมาเมื่อรีเฟรชหน้าเว็บ หรือเปิดกลับมาจากลิงก์ LINE
  const restoreActiveOrders = useCallback(async () => {
    try {
      const urlIdsParam = searchParams.get('orderIds');
      const urlIds = urlIdsParam ? urlIdsParam.split(',').filter(Boolean) : [];
      const savedRaw = localStorage.getItem(storageKey);
      const savedIds = savedRaw ? JSON.parse(savedRaw) : [];

      const uniqueIds = [...new Set([...urlIds, ...savedIds])];
      if (uniqueIds.length === 0) return;

      const results = await Promise.all(
        uniqueIds.map((id) => api.get(`/orders/${id}`).then((r) => r.data).catch(() => null))
      );

      const validUnpaid = results.filter((ord) => ord && ord.payment_status !== 'paid');
      // เรียงจากออเดอร์ล่าสุดอยู่บน
      validUnpaid.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setActiveOrders(validUnpaid);
      saveOrderIds(validUnpaid);
    } catch (err) {
      console.error('โหลดออเดอร์เดิมไม่สำเร็จ:', err);
    }
  }, [searchParams, storageKey, saveOrderIds]);

  // เริ่มต้น LINE LIFF แบบไม่บังคับ (หุ้ม try/catch เพื่อให้ Guest ใช้งานได้ปกติ)
  useEffect(() => {
    const initLiff = async () => {
      if (!LIFF_ID) return;
      try {
        await liff.init({ liffId: LIFF_ID });
        setIsInLine(liff.isInClient());
        if (liff.isLoggedIn()) {
          const profile = await liff.getProfile();
          setLineProfile(profile);
        }
      } catch (err) {
        console.warn('ใช้งานแบบ Guest Mode (ไม่ได้เปิดผ่าน LINE LIFF):', err.message);
      }
    };

    initLiff();
  }, []);

  useEffect(() => {
    fetchMenus();
    restoreActiveOrders();

    // เชื่อมต่อ Socket.io เพื่ออัปเดตเมนูหมด และสถานะอาหารของโต๊ะนี้แบบ Real-time
    const socket = io(SOCKET_URL);
    socket.on('menu_updated', () => fetchMenus());

    socket.on('order_status_updated', (updatedOrder) => {
      if (String(updatedOrder.table_number) === String(tableNumber)) {
        setActiveOrders((prev) => {
          const exists = prev.some((o) => o._id === updatedOrder._id);
          const next = exists
            ? prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
            : [updatedOrder, ...prev];
          const filtered = next.filter((o) => o.payment_status !== 'paid');
          saveOrderIds(filtered);
          return filtered;
        });
      }
    });

    socket.on('order_paid', (paidOrder) => {
      if (String(paidOrder.table_number) === String(tableNumber)) {
        setActiveOrders((prev) => {
          const remaining = prev.filter((o) => o._id !== paidOrder._id);
          saveOrderIds(remaining);
          return remaining;
        });
      }
    });

    return () => socket.disconnect();
  }, [tableNumber, restoreActiveOrders, saveOrderIds]);

  // เพิ่มเมนูลงตะกร้าในคลิกเดียว
  const addToCart = (menu) => {
    if (menu.status !== 'available') return;
    setCart((prev) => {
      const existing = prev.find((item) => item.menu_id === menu._id);
      if (existing) {
        return prev.map((item) =>
          item.menu_id === menu._id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          menu_id: menu._id,
          name: menu.name,
          category: menu.category,
          price: menu.price,
          quantity: 1,
          note: '',
        },
      ];
    });
  };

  const updateQty = (menuId, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.menu_id === menuId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const updateNote = (menuId, note) => {
    setCart((prev) =>
      prev.map((item) => (item.menu_id === menuId ? { ...item, note } : item))
    );
  };

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // ส่งออเดอร์เข้าครัว
  const handleSendOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const res = await api.post('/orders', {
        table_number: Number(tableNumber),
        items: cart.map(({ menu_id, category, quantity, note }) => ({
          menu_id,
          quantity,
          note: category === 'เครื่องดื่ม' ? '' : note,
        })),
        line_user_id: lineProfile?.userId || null,
        line_display_name: lineProfile?.displayName || '',
      });
      setActiveOrders((prev) => {
        const next = [res.data, ...prev];
        saveOrderIds(next);
        return next;
      });
      setCart([]);
      setShowCart(false);
      setOrderSuccess(true);
      setTimeout(() => setOrderSuccess(false), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'ส่งรายการไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMenus = menus.filter(
    (m) => selectedCat === 'ทั้งหมด' || m.category === selectedCat
  );

  // สร้างลิงก์ LINE LIFF พร้อมแนบ orderIds ที่ค้างอยู่
  const activeOrderIdsQuery =
    activeOrders.length > 0 ? `&orderIds=${activeOrders.map((o) => o._id).join(',')}` : '';
  const liffOpenUrl = `https://liff.line.me/${LIFF_ID}?table=${tableNumber}${activeOrderIdsQuery}`;

  return (
    <div className="min-h-screen bg-[#FDFBF7] pb-28 max-w-lg mx-auto shadow-xl border-x border-stone-200">
      {/* Header ร้าน + เลขโต๊ะ */}
      <header className="bg-[#5A1515] text-white p-4 sticky top-0 z-20 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-xl">
              🐷
            </div>
            <div>
              <h1 className="font-bold text-base leading-tight">ขาหมูเราเพราให้</h1>
              <p className="text-xs text-amber-300">อร่อยเข้มข้น ทุกจานประทับใจ</p>
            </div>
          </div>
          <div className="bg-amber-400 text-[#5A1515] font-extrabold px-3.5 py-1.5 rounded-xl text-sm shadow">
            โต๊ะ {tableNumber}
          </div>
        </div>

        {/* แถบหมวดหมู่ */}
        <div className="flex gap-2 overflow-x-auto pt-3 pb-1 no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedCat === cat
                  ? 'bg-amber-400 text-[#5A1515]'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      {/* แถบต้อนรับลูกค้า LINE หรือปุ่มทางเลือกเสริมสำหรับ Guest */}
      <div className="px-4 pt-3">
        {lineProfile ? (
          <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
            {lineProfile.pictureUrl && (
              <img
                src={lineProfile.pictureUrl}
                alt={lineProfile.displayName}
                className="w-7 h-7 rounded-full object-cover border border-emerald-300"
              />
            )}
            <span className="text-xs font-semibold text-emerald-800">
              สวัสดีคุณ {lineProfile.displayName} • เชื่อมต่อ LINE แล้ว
            </span>
          </div>
        ) : (
          !isInLine && LIFF_ID && (
            <a
              href={liffOpenUrl}
              className="block text-center text-xs font-semibold text-[#06C755] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-xl transition"
            >
              เปิดผ่าน LINE เพื่อรับแจ้งเตือนสถานะอาหารและใบเสร็จ
            </a>
          )
        )}
      </div>

      {/* แจ้งเตือนส่งออเดอร์สำเร็จ */}
      {orderSuccess && (
        <div className="m-4 p-3.5 bg-emerald-600 text-white rounded-2xl text-sm font-semibold text-center shadow-lg animate-bounce">
          ส่งรายการเข้าครัวเรียบร้อยแล้ว! กำลังเตรียมอาหารให้คุณครับ
        </div>
      )}

      {/* แถบติดตามสถานะออเดอร์ของโต๊ะนี้ (แสดงทันทีเมื่อสั่งแล้วและไม่หายเมื่อรีเฟรช) */}
      {activeOrders.length > 0 && (
        <div className="p-4 mt-2 bg-amber-50 border-y border-amber-200">
          <p className="text-xs font-bold text-amber-900 mb-2">สถานะออเดอร์โต๊ะ {tableNumber}</p>
          <div className="space-y-2">
            {activeOrders.map((ord) => (
              <div
                key={ord._id}
                className="bg-white p-3 rounded-xl border border-amber-200 flex items-center justify-between text-xs shadow-sm"
              >
                <div>
                  <p className="font-bold text-gray-800">#{ord.order_number}</p>
                  <p className="text-gray-500 mt-0.5">
                    {ord.items.map((i) => `${i.menu_name} x${i.quantity}`).join(', ')}
                  </p>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-full font-bold flex items-center gap-1 shrink-0 ${
                    ord.status === 'pending'
                      ? 'bg-blue-100 text-blue-700'
                      : ord.status === 'cooking'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {ord.status === 'pending' && <><Clock className="w-3.5 h-3.5" /> รอทำ</>}
                  {ord.status === 'cooking' && <><ChefHat className="w-3.5 h-3.5" /> กำลังทำ</>}
                  {(ord.status === 'ready' || ord.status === 'served') && (
                    <><CheckCircle2 className="w-3.5 h-3.5" /> เสร็จแล้ว</>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* รายการเมนูอาหาร */}
      <div className="p-4 space-y-3">
        {filteredMenus.map((menu) => {
          const inCart = cart.find((c) => c.menu_id === menu._id);
          const isOut = menu.status !== 'available';

          return (
            <div
              key={menu._id}
              className={`bg-white p-3 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-3.5 ${
                isOut ? 'opacity-50' : ''
              }`}
            >
              <img
                src={
                  menu.image_url ||
                  'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=300&auto=format&fit=crop'
                }
                alt={menu.name}
                className="w-20 h-20 rounded-xl object-cover shrink-0 border border-stone-100"
              />
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-semibold px-2 py-0.5 bg-stone-100 text-gray-600 rounded">
                  {menu.category}
                </span>
                <h3 className="font-bold text-gray-800 text-base truncate mt-1">{menu.name}</h3>
                <p className="font-extrabold text-[#6B1D1D] text-base mt-1">฿{menu.price}</p>
              </div>

              {/* ปุ่มเพิ่ม-ลดจำนวนทันที */}
              <div>
                {isOut ? (
                  <span className="px-3 py-1.5 bg-red-100 text-red-700 text-xs font-bold rounded-xl">
                    หมดชั่วคราว
                  </span>
                ) : inCart ? (
                  <div className="flex items-center gap-2 bg-stone-100 p-1 rounded-xl">
                    <button
                      onClick={() => updateQty(menu._id, -1)}
                      className="w-7 h-7 rounded-lg bg-white text-gray-700 flex items-center justify-center shadow-sm cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-bold text-sm w-5 text-center">{inCart.quantity}</span>
                    <button
                      onClick={() => updateQty(menu._id, 1)}
                      className="w-7 h-7 rounded-lg bg-[#6B1D1D] text-white flex items-center justify-center shadow-sm cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => addToCart(menu)}
                    className="w-10 h-10 rounded-xl bg-[#6B1D1D] hover:bg-[#521414] text-white flex items-center justify-center shadow-md cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* แถบตะกร้าด้านล่างลอยค้างไว้ตลอด */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 inset-x-4 max-w-md mx-auto z-30">
          <button
            onClick={() => setShowCart(true)}
            className="w-full bg-[#6B1D1D] hover:bg-[#521414] text-white py-3.5 px-5 rounded-2xl shadow-2xl flex items-center justify-between font-bold cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-amber-400 text-[#5A1515] w-7 h-7 rounded-lg flex items-center justify-center text-sm font-extrabold">
                {totalItems}
              </div>
              <span>ดูตะกร้าและส่งออเดอร์</span>
            </div>
            <span className="text-lg">฿{totalAmount.toLocaleString()}</span>
          </button>
        </div>
      )}

      {/* หน้าต่างสรุปตะกร้า & ใส่หมายเหตุ */}
      {showCart && (
        <div className="fixed inset-0 bg-black/60 z-40 flex items-end justify-center">
          <div className="bg-white w-full max-w-lg rounded-t-3xl p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#6B1D1D]" /> รายการที่เลือก (โต๊ะ {tableNumber})
              </h3>
              <button onClick={() => setShowCart(false)} className="p-1.5 rounded-full hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {cart.map((item) => (
                <div key={item.menu_id} className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-gray-800">{item.name}</p>
                      <p className="text-sm text-[#6B1D1D] font-semibold">
                        ฿{item.price * item.quantity}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQty(item.menu_id, -1)}
                        className="w-7 h-7 rounded-lg bg-white border border-gray-200 flex items-center justify-center"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-bold w-6 text-center">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(item.menu_id, 1)}
                        className="w-7 h-7 rounded-lg bg-[#6B1D1D] text-white flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {/* ซ่อนช่องหมายเหตุสำหรับเครื่องดื่ม */}
                  {item.category !== 'เครื่องดื่ม' && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <MessageSquarePlus className="w-4 h-4 text-gray-400 shrink-0" />
                      <input
                        type="text"
                        placeholder="หมายเหตุ เช่น ไม่ผักดอง, เผ็ดน้อย, ไข่ดาว..."
                        value={item.note}
                        onChange={(e) => updateNote(item.menu_id, e.target.value)}
                        className="w-full text-xs bg-white px-3 py-1.5 rounded-lg border border-stone-200 outline-none focus:border-[#6B1D1D]"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-gray-200">
              <div className="flex justify-between text-base font-bold mb-3">
                <span>ยอดรวมทั้งหมด</span>
                <span className="text-[#6B1D1D] text-xl">฿{totalAmount.toLocaleString()}</span>
              </div>
              <button
                onClick={handleSendOrder}
                disabled={submitting}
                className="w-full bg-[#6B1D1D] hover:bg-[#521414] text-white font-bold py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
              >
                <Send className="w-5 h-5" />
                <span>{submitting ? 'กำลังส่งเข้าครัว...' : 'ยืนยันส่งเข้าครัวทันที'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}