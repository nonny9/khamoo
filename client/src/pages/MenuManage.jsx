import { useEffect, useState } from 'react';
import { Plus, Trash2, Search, CheckCircle, XCircle, Upload, Image as ImageIcon } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

const CATEGORIES = ['ทั้งหมด', 'ขาหมู', 'ข้าวกะเพรา', 'เมนูเส้น', 'ทานเล่น', 'เครื่องดื่ม'];

// ฟังก์ชันย่อขนาดและบีบอัดรูปภาพด้วย Canvas ให้เหลือขนาดเล็ก (~40-70 KB)
function compressImage(file, maxWidth = 600, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // แปลงเป็นไฟล์ JPEG ที่บีบอัดแล้ว
        const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedBase64);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

export default function MenuManage() {
  const [menus, setMenus] = useState([]);
  const [selectedCat, setSelectedCat] = useState('ทั้งหมด');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [compressInfo, setCompressInfo] = useState('');

  // ฟอร์มเพิ่มเมนูใหม่
  const [form, setForm] = useState({
    name: '',
    category: 'ขาหมู',
    price: '',
    image_url: '',
  });

  const fetchMenus = async () => {
    try {
      const res = await api.get('/menus');
      setMenus(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchMenus();
  }, []);

  // จัดการเมื่อเลือกไฟล์รูปภาพจากเครื่อง
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('กรุณาเลือกไฟล์รูปภาพเท่านั้น');
      return;
    }

    try {
      const originalKB = (file.size / 1024).toFixed(1);
      const compressedDataUrl = await compressImage(file, 600, 0.7);
      const compressedKB = Math.round((compressedDataUrl.length * 3) / 4 / 1024);

      setForm((prev) => ({ ...prev, image_url: compressedDataUrl }));
      setCompressInfo(`บีบอัดไฟล์สำเร็จ: ${originalKB} KB → ${compressedKB} KB`);
    } catch (err) {
      alert('ไม่สามารถประมวลผลรูปภาพได้');
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setCompressInfo('');
    setForm({ name: '', category: 'ขาหมู', price: '', image_url: '' });
  };

  const handleAddMenu = async (e) => {
    e.preventDefault();
    try {
      await api.post('/menus', {
        ...form,
        price: Number(form.price),
        status: 'available',
      });
      handleCloseModal();
      fetchMenus();
    } catch (err) {
      alert(err.response?.data?.message || 'เพิ่มเมนูไม่สำเร็จ');
    }
  };

  // สลับสถานะ พร้อมขาย <-> หมดชั่วคราว ใน 1 คลิก
  const toggleStatus = async (menu) => {
    const newStatus = menu.status === 'available' ? 'out_of_stock' : 'available';
    try {
      await api.put(`/menus/${menu._id}`, { status: newStatus });
      fetchMenus();
    } catch (err) {
      alert('อัปเดตสถานะไม่สำเร็จ');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`ยืนยันลบเมนู "${name}" ?`)) return;
    try {
      await api.delete(`/menus/${id}`);
      fetchMenus();
    } catch (err) {
      alert('ลบเมนูไม่สำเร็จ');
    }
  };

  const filteredMenus = menus.filter((m) => {
    const matchCat = selectedCat === 'ทั้งหมด' || m.category === selectedCat;
    const matchSearch = m.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <AdminLayout
      title="จัดการเมนูอาหาร"
      subtitle="เพิ่มรายการอาหาร และกดสลับสถานะพร้อมขาย/หมดได้ทันที"
    >
      {/* แถบค้นหา + ปุ่มเพิ่มเมนู */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="ค้นหาชื่อเมนู..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-stone-200 rounded-xl text-sm outline-none focus:border-[#6B1D1D]"
          />
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-[#6B1D1D] hover:bg-[#521414] text-white px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" /> เพิ่มเมนูอาหารใหม่
        </button>
      </div>

      {/* ปุ่มกรองหมวดหมู่ */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCat(cat)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap cursor-pointer transition ${
              selectedCat === cat
                ? 'bg-[#6B1D1D] text-white'
                : 'bg-white text-gray-600 border border-stone-200 hover:bg-stone-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* ตารางรายการเมนู */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-stone-50 text-gray-600 text-xs uppercase border-b border-stone-200">
              <tr>
                <th className="py-3.5 px-4">รูป</th>
                <th className="py-3.5 px-4">ชื่อเมนู</th>
                <th className="py-3.5 px-4">หมวดหมู่</th>
                <th className="py-3.5 px-4">ราคา (บาท)</th>
                <th className="py-3.5 px-4">สถานะ (กดเพื่อสลับ)</th>
                <th className="py-3.5 px-4 text-right">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredMenus.map((menu) => (
                <tr key={menu._id} className="hover:bg-stone-50/70">
                  <td className="py-3 px-4">
                    <img
                      src={
                        menu.image_url ||
                        'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=200&auto=format&fit=crop'
                      }
                      alt={menu.name}
                      className="w-12 h-12 rounded-xl object-cover border border-stone-200"
                    />
                  </td>
                  <td className="py-3 px-4 font-semibold text-gray-800">{menu.name}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-1 bg-amber-50 text-amber-800 rounded-lg text-xs font-medium">
                      {menu.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-[#6B1D1D]">฿{menu.price}</td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => toggleStatus(menu)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                        menu.status === 'available'
                          ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                          : 'bg-red-100 text-red-700 hover:bg-red-200'
                      }`}
                    >
                      {menu.status === 'available' ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5" /> พร้อมขาย
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" /> หมดชั่วคราว
                        </>
                      )}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => handleDelete(menu._id, menu.name)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredMenus.length === 0 && (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-gray-400">
                    ไม่พบรายการเมนูอาหาร
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal เพิ่มเมนูใหม่ */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <h3 className="text-lg font-bold text-gray-800 mb-4">เพิ่มเมนูอาหารใหม่</h3>
            <form onSubmit={handleAddMenu} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ชื่อเมนู *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ข้าวกะเพราหมูกรอบ"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl outline-none focus:border-[#6B1D1D]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">หมวดหมู่ *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl outline-none focus:border-[#6B1D1D]"
                  >
                    {CATEGORIES.filter((c) => c !== 'ทั้งหมด').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">ราคา (บาท) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="60"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl outline-none focus:border-[#6B1D1D]"
                  />
                </div>
              </div>

              {/* ส่วนอัปโหลดรูปภาพ + บีบอัดอัตโนมัติ */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  รูปภาพเมนูอาหาร (ย่อขนาดอัตโนมัติ)
                </label>
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:bg-stone-50 transition overflow-hidden relative">
                  {form.image_url ? (
                    <img
                      src={form.image_url}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-gray-500 text-xs">
                      <Upload className="w-6 h-6 mb-1 text-[#6B1D1D]" />
                      <span className="font-semibold">คลิกเพื่อเลือกรูปภาพจากเครื่อง</span>
                      <span className="text-gray-400 mt-0.5">รองรับ JPG, PNG (บีบอัดให้อัตโนมัติ)</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>

                {compressInfo && (
                  <p className="text-xs text-emerald-700 font-medium mt-1.5 flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" /> {compressInfo}
                  </p>
                )}

                {/* ช่องใส่ URL สำรอง (กรณีไม่ได้อัปโหลดไฟล์) */}
                {!compressInfo && (
                  <input
                    type="url"
                    placeholder="หรือวางลิงก์รูปภาพ https://..."
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    className="w-full mt-2 px-3.5 py-1.5 border border-gray-300 rounded-xl text-xs outline-none focus:border-[#6B1D1D]"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl text-sm text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#6B1D1D] text-white hover:bg-[#521414] cursor-pointer"
                >
                  บันทึกเมนู
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}