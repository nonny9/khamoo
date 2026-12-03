import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Banknote, QrCode, CheckCircle2, Receipt, Users } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

export default function CashierPOS() {
  const [orders, setOrders] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cash'); // 'cash' | 'qr_promptpay'
  const [cashReceived, setCashReceived] = useState('');
  const [receiptData, setReceiptData] = useState(null);

  const fetchOrders = async () => {
    try {
      const res = await api.get('/orders');
      setOrders(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOrders();
    const socket = io('http://localhost:5000');
    socket.on('new_order', () => fetchOrders());
    socket.on('order_status_updated', () => fetchOrders());
    socket.on('order_paid', () => fetchOrders());
    return () => socket.disconnect();
  }, []);

    // เปลี่ยนจากเดิมให้ตัดออเดอร์ที่ถูกยกเลิก (cancelled) ออกด้วย
    const unpaidOrders = orders.filter(
    (o) => o.payment_status !== 'paid' && o.status !== 'cancelled'
    );

  // จัดกลุ่มบิลตามหมายเลขโต๊ะ (โต๊ะ 1 - 12)
  const tables = Array.from({ length: 12 }, (_, i) => i + 1);
  const tableOrders = unpaidOrders.filter((o) => o.table_number === selectedTable);
  const totalBill = tableOrders.reduce((sum, o) => sum + o.total_amount, 0);
  const changeAmount = Math.max(0, Number(cashReceived || 0) - totalBill);

  // ยืนยันการชำระเงินและปิดบิลทั้งโต๊ะ
  const handleCheckout = async () => {
    if (!selectedTable || tableOrders.length === 0) return;
    if (paymentMethod === 'cash' && Number(cashReceived) < totalBill) {
      return alert('ยอดเงินที่รับมาน้อยกว่ายอดชำระ');
    }

    try {
      for (const order of tableOrders) {
        await api.post(`/orders/${order._id}/pay`, { payment_method: paymentMethod });
      }

      // เก็บข้อมูลไว้แสดงใบเสร็จดิจิทัล
      setReceiptData({
        table: selectedTable,
        items: tableOrders.flatMap((o) => o.items),
        total: totalBill,
        method: paymentMethod === 'cash' ? 'เงินสด' : 'QR PromptPay',
        received: paymentMethod === 'cash' ? Number(cashReceived) : totalBill,
        change: paymentMethod === 'cash' ? changeAmount : 0,
        time: new Date().toLocaleString('th-TH'),
      });

      setCashReceived('');
      setSelectedTable(null);
      fetchOrders();
    } catch (err) {
      alert(err.response?.data?.message || 'เกิดข้อผิดพลาดในการชำระเงิน');
    }
  };

  return (
    <AdminLayout
      title="ชำระเงินหน้าร้าน (POS แคชเชียร์)"
      subtitle="เลือกโต๊ะเพื่อสรุปยอด คิดเงินทอน หรือสแกนจ่าย QR และออกใบเสร็จ"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ฝั่งซ้าย: ผังโต๊ะ 1-12 (5 คอลัมน์) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
          <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#6B1D1D]" /> เลือกหมายเลขโต๊ะ
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {tables.map((tNo) => {
              const tOrders = unpaidOrders.filter((o) => o.table_number === tNo);
              const tTotal = tOrders.reduce((s, o) => s + o.total_amount, 0);
              const hasBill = tOrders.length > 0;
              const isSelected = selectedTable === tNo;

              return (
                <button
                  key={tNo}
                  onClick={() => {
                    setSelectedTable(tNo);
                    setCashReceived('');
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'border-[#6B1D1D] bg-red-50/60 shadow-md'
                      : hasBill
                      ? 'border-amber-400 bg-amber-50/50 hover:bg-amber-50'
                      : 'border-stone-200 bg-stone-50/50 text-gray-400 hover:bg-stone-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-extrabold text-base ${hasBill ? 'text-gray-800' : 'text-gray-400'}`}>
                      โต๊ะ {tNo}
                    </span>
                    {hasBill && <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />}
                  </div>
                  <p className={`text-xs font-bold mt-2 ${hasBill ? 'text-[#6B1D1D]' : 'text-gray-400'}`}>
                    {hasBill ? `฿${tTotal.toLocaleString()}` : 'ว่าง'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* ฝั่งขวา: รายละเอียดบิลและรับชำระเงิน (7 คอลัมน์) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
          {!selectedTable ? (
            <div className="h-80 flex flex-col items-center justify-center text-gray-400">
              <Receipt className="w-12 h-12 mb-2 opacity-40" />
              <p>กรุณาเลือกหมายเลขโต๊ะจากฝั่งซ้ายเพื่อคิดเงิน</p>
            </div>
          ) : tableOrders.length === 0 ? (
            <div className="h-80 flex flex-col items-center justify-center text-gray-400">
              <p className="text-lg font-bold text-gray-600">โต๊ะ {selectedTable}</p>
              <p className="text-sm mt-1">ไม่มีรายการอาหารค้างชำระ</p>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                <h3 className="text-xl font-extrabold text-[#6B1D1D]">
                  สรุปบิล - โต๊ะ {selectedTable}
                </h3>
                <span className="text-xs bg-amber-100 text-amber-800 px-3 py-1 rounded-full font-semibold">
                  {tableOrders.length} ออเดอร์ค้างชำระ
                </span>
              </div>

              {/* รายการอาหารทั้งหมดของโต๊ะ */}
              <div className="my-4 max-h-52 overflow-y-auto divide-y divide-stone-100">
                {tableOrders.flatMap((o) => o.items).map((item, idx) => (
                  <div key={idx} className="py-2.5 flex justify-between text-sm">
                    <div>
                      <span className="font-semibold text-gray-800">{item.menu_name}</span>
                      <span className="text-gray-500 ml-2">x{item.quantity}</span>
                    </div>
                    <span className="font-bold text-gray-800">
                      ฿{(item.price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

              {/* ยอดสุทธิ */}
              <div className="bg-stone-50 p-4 rounded-2xl flex items-center justify-between mb-5 border border-stone-200">
                <span className="font-bold text-gray-700">ยอดชำระสุทธิ</span>
                <span className="text-3xl font-extrabold text-[#6B1D1D]">
                  ฿{totalBill.toLocaleString()}
                </span>
              </div>

              {/* เลือกช่องทางชำระเงิน */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border-2 cursor-pointer ${
                    paymentMethod === 'cash'
                      ? 'bg-[#6B1D1D] text-white border-[#6B1D1D]'
                      : 'bg-white text-gray-600 border-stone-200'
                  }`}
                >
                  <Banknote className="w-5 h-5" /> เงินสด
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('qr_promptpay')}
                  className={`py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border-2 cursor-pointer ${
                    paymentMethod === 'qr_promptpay'
                      ? 'bg-[#6B1D1D] text-white border-[#6B1D1D]'
                      : 'bg-white text-gray-600 border-stone-200'
                  }`}
                >
                  <QrCode className="w-5 h-5" /> QR PromptPay
                </button>
              </div>

              {/* ส่วนรับเงินสด + ปุ่มลัด */}
              {paymentMethod === 'cash' ? (
                <div className="space-y-3 mb-6">
                  <div className="flex gap-2">
                    {[totalBill, 100, 500, 1000].map((amt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCashReceived(String(amt))}
                        className="flex-1 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        {i === 0 ? `พอดี (${amt})` : `฿${amt}`}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-4 items-center">
                    <div>
                      <label className="text-xs text-gray-500">รับเงินจากลูกค้า (บาท)</label>
                      <input
                        type="number"
                        value={cashReceived}
                        onChange={(e) => setCashReceived(e.target.value)}
                        placeholder="0"
                        className="w-full mt-1 px-4 py-2.5 text-lg font-bold border border-gray-300 rounded-xl outline-none focus:border-[#6B1D1D]"
                      />
                    </div>
                    <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-right">
                      <p className="text-xs text-emerald-700">เงินทอน</p>
                      <p className="text-2xl font-extrabold text-emerald-700">
                        ฿{changeAmount.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center p-4 bg-stone-50 rounded-2xl border border-stone-200 mb-6">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=PROMPTPAY-KHAMOO-${totalBill}`}
                    alt="PromptPay QR"
                    className="w-36 h-36 mx-auto rounded-xl border p-1 bg-white"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    สแกน QR Code เพื่อชำระยอด <strong className="text-[#6B1D1D]">฿{totalBill}</strong>
                  </p>
                </div>
              )}

              <button
                onClick={handleCheckout}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-2xl shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" /> ยืนยันรับชำระเงินและปิดบิล
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Modal ใบเสร็จรับเงินดิจิทัลหลังปิดบิล */}
      {receiptData && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-extrabold text-gray-800">ใบเสร็จรับเงิน</h3>
            <p className="text-xs text-gray-500">ร้านขาหมูเราเพราให้ • โต๊ะ {receiptData.table}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">{receiptData.time}</p>

            <div className="my-4 py-3 border-y border-dashed border-gray-300 text-left text-xs space-y-1.5">
              {receiptData.items.map((it, i) => (
                <div key={i} className="flex justify-between">
                  <span>{it.menu_name} x{it.quantity}</span>
                  <span>฿{it.price * it.quantity}</span>
                </div>
              ))}
            </div>

            <div className="text-sm space-y-1 mb-5">
              <div className="flex justify-between font-bold text-base text-[#6B1D1D]">
                <span>ยอดสุทธิ ({receiptData.method})</span>
                <span>฿{receiptData.total}</span>
              </div>
              {receiptData.method === 'เงินสด' && (
                <>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>รับเงินมา</span>
                    <span>฿{receiptData.received}</span>
                  </div>
                  <div className="flex justify-between text-xs text-emerald-600 font-bold">
                    <span>เงินทอน</span>
                    <span>฿{receiptData.change}</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 border border-stone-300 rounded-xl text-sm font-semibold hover:bg-stone-50 cursor-pointer"
              >
                พิมพ์ใบเสร็จ
              </button>
              <button
                onClick={() => setReceiptData(null)}
                className="flex-1 py-2.5 bg-[#6B1D1D] text-white rounded-xl text-sm font-semibold cursor-pointer"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}