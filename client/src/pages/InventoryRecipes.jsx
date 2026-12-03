import { useEffect, useState } from 'react';
import { Plus, PackagePlus, BookOpen, AlertTriangle } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

export default function InventoryRecipes({ defaultTab = 'stock' }) {
  const [tab, setTab] = useState(defaultTab);
  const [ingredients, setIngredients] = useState([]);
  const [menus, setMenus] = useState([]);
  const [recipes, setRecipes] = useState([]);

  // ฟอร์มเพิ่มวัตถุดิบใหม่
  const [ingForm, setIngForm] = useState({
    name: '',
    quantity: '',
    unit: 'g',
    min_threshold: '',
    cost_per_unit: '',
  });

  // ฟอร์มผูกสูตรอาหาร
  const [selectedMenu, setSelectedMenu] = useState('');
  const [selectedIng, setSelectedIng] = useState('');
  const [amountUsed, setAmountUsed] = useState('');

  const fetchAll = async () => {
    try {
      const [ingRes, menuRes, recRes] = await Promise.all([
        api.get('/inventory/ingredients'),
        api.get('/menus'),
        api.get('/inventory/recipes'),
      ]);
      setIngredients(ingRes.data);
      setMenus(menuRes.data);
      setRecipes(recRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    fetchAll();
  }, []);

  const handleAddIngredient = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/ingredients', {
        name: ingForm.name,
        quantity: Number(ingForm.quantity),
        unit: ingForm.unit,
        min_threshold: Number(ingForm.min_threshold),
        cost_per_unit: Number(ingForm.cost_per_unit || 0),
      });
      setIngForm({ name: '', quantity: '', unit: 'g', min_threshold: '', cost_per_unit: '' });
      fetchAll();
    } catch (err) {
      alert('เพิ่มวัตถุดิบไม่สำเร็จ');
    }
  };

  // กดเติมสต็อกด่วนใน 1 คลิก
  const handleRestock = async (item) => {
    const addQty = window.prompt(`ระบุจำนวน "${item.name}" ที่ต้องการเติมเพิ่ม (${item.unit}):`, '1000');
    if (!addQty || isNaN(addQty)) return;
    try {
      await api.put(`/inventory/ingredients/${item._id}`, {
        quantity: item.quantity + Number(addQty),
      });
      fetchAll();
    } catch (err) {
      alert('อัปเดตสต็อกไม่สำเร็จ');
    }
  };

  // บันทึกสูตรอาหาร
  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    if (!selectedMenu || !selectedIng || !amountUsed) return;

    // ดึงสูตรเดิมของเมนูนี้ (ถ้ามี) เพื่อเพิ่มวัตถุดิบเข้าไปในรายการ
    const existing = recipes.find((r) => r.menu_id?._id === selectedMenu);
    const oldList = existing
      ? existing.ingredients_used.map((i) => ({
          ingredient_id: i.ingredient_id?._id || i.ingredient_id,
          amount: i.amount,
        }))
      : [];

    const updatedList = [
      ...oldList.filter((i) => i.ingredient_id !== selectedIng),
      { ingredient_id: selectedIng, amount: Number(amountUsed) },
    ];

    try {
      await api.post('/inventory/recipes', {
        menu_id: selectedMenu,
        ingredients_used: updatedList,
      });
      setAmountUsed('');
      fetchAll();
    } catch (err) {
      alert('บันทึกสูตรอาหารไม่สำเร็จ');
    }
  };

  return (
    <AdminLayout
      title="คลังวัตถุดิบและสูตรอาหาร"
      subtitle="ตรวจสอบยอดคงเหลือ เติมสต็อกด่วน และกำหนดสูตรตัดสต็อกอัตโนมัติ"
    >
      {/* แถบสลับแท็บ */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('stock')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
            tab === 'stock'
              ? 'bg-[#6B1D1D] text-white shadow'
              : 'bg-white text-gray-600 border border-stone-200'
          }`}
        >
          1. คลังวัตถุดิบ ({ingredients.length})
        </button>
        <button
          onClick={() => setTab('recipe')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer ${
            tab === 'recipe'
              ? 'bg-[#6B1D1D] text-white shadow'
              : 'bg-white text-gray-600 border border-stone-200'
          }`}
        >
          2. สูตรอาหารตัดสต็อก ({recipes.length})
        </button>
      </div>

      {tab === 'stock' ? (
        <div className="space-y-6">
          {/* ฟอร์มเพิ่มวัตถุดิบแบบแถวเดียวจบ */}
          <form
            onSubmit={handleAddIngredient}
            className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="text-xs font-semibold text-gray-600">ชื่อวัตถุดิบ *</label>
              <input
                type="text"
                required
                placeholder="เช่น ใบกะเพรา"
                value={ingForm.name}
                onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">จำนวนตั้งต้น *</label>
              <input
                type="number"
                required
                placeholder="2000"
                value={ingForm.quantity}
                onChange={(e) => setIngForm({ ...ingForm, quantity: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">หน่วยนับ</label>
              <select
                value={ingForm.unit}
                onChange={(e) => setIngForm({ ...ingForm, unit: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              >
                <option value="g">กรัม (g)</option>
                <option value="kg">กิโลกรัม (kg)</option>
                <option value="ฟอง">ฟอง</option>
                <option value="ml">มิลลิลิตร (ml)</option>
                <option value="ขวด">ขวด</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">แจ้งเตือนเมื่อต่ำกว่า *</label>
              <input
                type="number"
                required
                placeholder="500"
                value={ingForm.min_threshold}
                onChange={(e) => setIngForm({ ...ingForm, min_threshold: e.target.value })}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>
            <button
              type="submit"
              className="bg-[#6B1D1D] hover:bg-[#521414] text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> เพิ่มวัตถุดิบ
            </button>
          </form>

          {/* ตารางวัตถุดิบ */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-stone-50 text-xs text-gray-600 uppercase border-b border-stone-200">
                <tr>
                  <th className="py-3.5 px-4">ชื่อวัตถุดิบ</th>
                  <th className="py-3.5 px-4">คงเหลือปัจจุบัน</th>
                  <th className="py-3.5 px-4">จุดแจ้งเตือนขั้นต่ำ</th>
                  <th className="py-3.5 px-4">สถานะ</th>
                  <th className="py-3.5 px-4 text-right">เติมสต็อก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {ingredients.map((item) => {
                  const isLow = item.quantity <= item.min_threshold;
                  return (
                    <tr key={item._id} className={isLow ? 'bg-red-50/40' : ''}>
                      <td className="py-3.5 px-4 font-bold text-gray-800">{item.name}</td>
                      <td className={`py-3.5 px-4 font-extrabold ${isLow ? 'text-red-600' : 'text-gray-800'}`}>
                        {item.quantity.toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-gray-500">
                        {item.min_threshold.toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3.5 px-4">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" /> ใกล้หมดสต็อก
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                            ปกติ
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleRestock(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl text-xs font-bold cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" /> เติมของ
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* ฟอร์มผูกสูตรอาหาร */}
          <form
            onSubmit={handleSaveRecipe}
            className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="text-xs font-semibold text-gray-600">เลือกเมนูอาหาร *</label>
              <select
                required
                value={selectedMenu}
                onChange={(e) => setSelectedMenu(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              >
                <option value="">-- เลือกเมนู --</option>
                {menus.map((m) => (
                  <option key={m._id} value={m._id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">ใช้วัตถุดิบ *</label>
              <select
                required
                value={selectedIng}
                onChange={(e) => setSelectedIng(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              >
                <option value="">-- เลือกวัตถุดิบ --</option>
                {ingredients.map((i) => (
                  <option key={i._id} value={i._id}>{i.name} ({i.unit})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600">ปริมาณที่ใช้ต่อ 1 จาน *</label>
              <input
                type="number"
                required
                min="1"
                placeholder="เช่น 120"
                value={amountUsed}
                onChange={(e) => setAmountUsed(e.target.value)}
                className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>
            <button
              type="submit"
              className="bg-[#6B1D1D] hover:bg-[#521414] text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" /> บันทึกสูตรอาหาร
            </button>
          </form>

          {/* รายการสูตรอาหารทั้งหมด */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recipes.map((rec) => (
              <div key={rec._id} className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                <h4 className="font-bold text-base text-[#6B1D1D] mb-2">
                  สูตร: {rec.menu_id?.name || 'ไม่ระบุเมนู'}
                </h4>
                <ul className="space-y-1.5 text-sm text-gray-700">
                  {rec.ingredients_used.map((ing, i) => (
                    <li key={i} className="flex justify-between bg-stone-50 px-3 py-1.5 rounded-lg">
                      <span>{ing.ingredient_id?.name}</span>
                      <span className="font-bold">
                        {ing.amount} {ing.ingredient_id?.unit} / จาน
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}