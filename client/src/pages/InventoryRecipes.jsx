import { useEffect, useState } from 'react';
import {
  Plus,
  PackagePlus,
  BookOpen,
  AlertTriangle,
  Trash2,
  Calendar,
  Store,
  Phone,
  X,
} from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

// ตารางแปลงหน่วยให้ตรงกับฝั่ง Backend (server/utils/unitConverter.js)
const UNIT_RATES = {
  g: { group: 'weight', rate: 1, label: 'กรัม (g)' },
  'กรัม': { group: 'weight', rate: 1, label: 'กรัม (g)' },
  kg: { group: 'weight', rate: 1000, label: 'กิโลกรัม (kg)' },
  'กิโลกรัม': { group: 'weight', rate: 1000, label: 'กิโลกรัม (kg)' },
  'ขีด': { group: 'weight', rate: 100, label: 'ขีด' },

  ml: { group: 'volume', rate: 1, label: 'มิลลิลิตร (ml)' },
  'มิลลิลิตร': { group: 'volume', rate: 1, label: 'มิลลิลิตร (ml)' },
  l: { group: 'volume', rate: 1000, label: 'ลิตร (l)' },
  'ลิตร': { group: 'volume', rate: 1000, label: 'ลิตร (l)' },
  'ช้อนโต๊ะ': { group: 'volume', rate: 15, label: 'ช้อนโต๊ะ' },
  'ช้อนชา': { group: 'volume', rate: 5, label: 'ช้อนชา' },

  'ชิ้น': { group: 'count', rate: 1, label: 'ชิ้น' },
  'ฟอง': { group: 'count', rate: 1, label: 'ฟอง' },
  'ลูก': { group: 'count', rate: 1, label: 'ลูก' },
  'ต้น': { group: 'count', rate: 1, label: 'ต้น' },
  'หัว': { group: 'count', rate: 1, label: 'หัว' },
  'ขวด': { group: 'count', rate: 1, label: 'ขวด' },
  'แพ็ค': { group: 'count', rate: 1, label: 'แพ็ค' },
};

function getCompatibleUnits(stockUnit) {
  const unit = (stockUnit || '').trim();
  const info = UNIT_RATES[unit.toLowerCase()] || UNIT_RATES[unit];

  if (info?.group === 'weight') {
    return [
      { value: 'g', label: 'กรัม (g)' },
      { value: 'ขีด', label: 'ขีด' },
      { value: 'kg', label: 'กิโลกรัม (kg)' },
    ];
  }
  if (info?.group === 'volume') {
    return [
      { value: 'ml', label: 'มิลลิลิตร (ml)' },
      { value: 'ช้อนชา', label: 'ช้อนชา' },
      { value: 'ช้อนโต๊ะ', label: 'ช้อนโต๊ะ' },
      { value: 'l', label: 'ลิตร (l)' },
    ];
  }
  return [{ value: unit || 'ชิ้น', label: unit || 'ชิ้น' }];
}

function previewDeduct(amount, fromUnit, toUnit) {
  const num = Number(amount);
  if (!num || !fromUnit || !toUnit || fromUnit === toUnit) return num || 0;
  const from = UNIT_RATES[fromUnit.toLowerCase()] || UNIT_RATES[fromUnit];
  const to = UNIT_RATES[toUnit.toLowerCase()] || UNIT_RATES[toUnit];
  if (from && to && from.group === to.group) {
    return Number(((num * from.rate) / to.rate).toFixed(4));
  }
  return num;
}

// คืนค่าวันที่ปัจจุบันรูปแบบ YYYY-MM-DD สำหรับ input type="date"
function getTodayStr() {
  return new Date().toISOString().split('T')[0];
}

export default function InventoryRecipes({ defaultTab = 'stock' }) {
  const [tab, setTab] = useState(defaultTab);
  const [ingredients, setIngredients] = useState([]);
  const [menus, setMenus] = useState([]);
  const [recipes, setRecipes] = useState([]);

  // ฟอร์มเพิ่มวัตถุดิบใหม่
  const [ingForm, setIngForm] = useState({
    name: '',
    quantity: '',
    unit: 'kg',
    min_threshold: '',
    threshold_unit: 'kg',
    import_date: getTodayStr(),
    supplier_name: '',
    supplier_phone: '',
  });

  // Modal เติมสต็อก
  const [restockModal, setRestockModal] = useState(null); // เก็บ object วัตถุดิบที่กำลังเติม
  const [restockForm, setRestockForm] = useState({
    add_quantity: '',
    add_unit: 'kg',
    import_date: getTodayStr(),
    supplier_name: '',
    supplier_phone: '',
  });

  // ฟอร์มผูกสูตรอาหาร
  const [selectedMenu, setSelectedMenu] = useState('');
  const [selectedIng, setSelectedIng] = useState('');
  const [amountUsed, setAmountUsed] = useState('');
  const [unitUsed, setUnitUsed] = useState('');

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

  // เมื่อเปลี่ยนหน่วยหลักในคลัง ให้ซิงก์หน่วยแจ้งเตือนเริ่มต้นให้ตรงหมวดเดียวกัน
  const handleStockUnitChange = (newUnit) => {
    const compat = getCompatibleUnits(newUnit);
    const isStillCompatible = compat.some((c) => c.value === ingForm.threshold_unit);
    setIngForm({
      ...ingForm,
      unit: newUnit,
      threshold_unit: isStillCompatible ? ingForm.threshold_unit : newUnit,
    });
  };

  const handleSelectIngredient = (ingId) => {
    setSelectedIng(ingId);
    const found = ingredients.find((i) => i._id === ingId);
    if (found) {
      const options = getCompatibleUnits(found.unit);
      setUnitUsed(options[0]?.value || found.unit);
    } else {
      setUnitUsed('');
    }
  };

  const handleAddIngredient = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/inventory/ingredients', {
        name: ingForm.name,
        quantity: Number(ingForm.quantity),
        unit: ingForm.unit,
        min_threshold: Number(ingForm.min_threshold),
        threshold_unit: ingForm.threshold_unit,
        import_date: ingForm.import_date,
        supplier_name: ingForm.supplier_name,
        supplier_phone: ingForm.supplier_phone,
      });

      if (res.data?.merged) {
        alert(res.data.message);
      }

      setIngForm({
        name: '',
        quantity: '',
        unit: 'kg',
        min_threshold: '',
        threshold_unit: 'kg',
        import_date: getTodayStr(),
        supplier_name: '',
        supplier_phone: '',
      });
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'เพิ่มวัตถุดิบไม่สำเร็จ');
    }
  };

  // เปิด Modal เติมสต็อก
  const openRestockModal = (item) => {
    setRestockModal(item);
    setRestockForm({
      add_quantity: '',
      add_unit: item.unit,
      import_date: getTodayStr(),
      supplier_name: item.supplier_name || '',
      supplier_phone: item.supplier_phone || '',
    });
  };

  // บันทึกการเติมสต็อก
  const handleConfirmRestock = async (e) => {
    e.preventDefault();
    if (!restockModal || !restockForm.add_quantity) return;
    try {
      await api.put(`/inventory/ingredients/${restockModal._id}`, {
        add_quantity: Number(restockForm.add_quantity),
        add_unit: restockForm.add_unit,
        import_date: restockForm.import_date,
        supplier_name: restockForm.supplier_name,
        supplier_phone: restockForm.supplier_phone,
      });
      setRestockModal(null);
      fetchAll();
    } catch (err) {
      alert('อัปเดตสต็อกไม่สำเร็จ');
    }
  };

  // ลบวัตถุดิบออกจากคลัง
  const handleDeleteIngredient = async (item) => {
    if (!window.confirm(`ยืนยันลบวัตถุดิบ "${item.name}" ออกจากคลังหรือไม่?`)) return;
    try {
      await api.delete(`/inventory/ingredients/${item._id}`);
      fetchAll();
    } catch (err) {
      alert('ลบวัตถุดิบไม่สำเร็จ');
    }
  };

  // บันทึกสูตรอาหารพร้อมหน่วยที่ใช้ต่อจาน
  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    if (!selectedMenu || !selectedIng || !amountUsed) return;

    const targetIng = ingredients.find((i) => i._id === selectedIng);
    const finalUnit = unitUsed || targetIng?.unit || '';

    const existing = recipes.find((r) => r.menu_id?._id === selectedMenu);
    const oldList = existing
      ? existing.ingredients_used.map((i) => ({
          ingredient_id: i.ingredient_id?._id || i.ingredient_id,
          amount: i.amount,
          unit: i.unit || i.ingredient_id?.unit || '',
        }))
      : [];

    const updatedList = [
      ...oldList.filter((i) => i.ingredient_id !== selectedIng),
      {
        ingredient_id: selectedIng,
        amount: Number(amountUsed),
        unit: finalUnit,
      },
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

  const handleRemoveRecipeItem = async (recipe, ingIdToRemove) => {
    if (!window.confirm('ต้องการลบวัตถุดิบนี้ออกจากสูตรใช่หรือไม่?')) return;
    const updatedList = recipe.ingredients_used
      .filter((i) => (i.ingredient_id?._id || i.ingredient_id) !== ingIdToRemove)
      .map((i) => ({
        ingredient_id: i.ingredient_id?._id || i.ingredient_id,
        amount: i.amount,
        unit: i.unit || i.ingredient_id?.unit || '',
      }));

    try {
      await api.post('/inventory/recipes', {
        menu_id: recipe.menu_id?._id || recipe.menu_id,
        ingredients_used: updatedList,
      });
      fetchAll();
    } catch (err) {
      alert('ลบรายการไม่สำเร็จ');
    }
  };

  const currentIngObj = ingredients.find((i) => i._id === selectedIng);
  const compatibleUnitOptions = currentIngObj ? getCompatibleUnits(currentIngObj.unit) : [];
  const thresholdUnitOptions = getCompatibleUnits(ingForm.unit);

  return (
    <AdminLayout
      title="คลังวัตถุดิบและสูตรอาหาร"
      subtitle="ตรวจสอบยอดคงเหลือ เติมสต็อก บันทึกแหล่งนำเข้า และกำหนดสูตรตัดสต็อกอัตโนมัติ"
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
          {/* ฟอร์มเพิ่มวัตถุดิบ + ข้อมูลนำเข้า */}
          <form
            onSubmit={handleAddIngredient}
            className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-4"
          >
            {/* แถวที่ 1: ข้อมูลปริมาณและจุดแจ้งเตือน */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label className="text-xs font-semibold text-gray-600">ชื่อวัตถุดิบ *</label>
                <input
                  type="text"
                  required
                  placeholder="เช่น ขาหมูพะโล้, ใบกะเพรา"
                  value={ingForm.name}
                  onChange={(e) => setIngForm({ ...ingForm, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-600">จำนวนนำเข้า *</label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="เช่น 10"
                  value={ingForm.quantity}
                  onChange={(e) => setIngForm({ ...ingForm, quantity: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-600">หน่วยเก็บในคลัง</label>
                <select
                  value={ingForm.unit}
                  onChange={(e) => handleStockUnitChange(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                >
                  <option value="kg">กิโลกรัม (kg)</option>
                  <option value="g">กรัม (g)</option>
                  <option value="l">ลิตร (l)</option>
                  <option value="ml">มิลลิลิตร (ml)</option>
                  <option value="ฟอง">ฟอง</option>
                  <option value="ชิ้น">ชิ้น</option>
                  <option value="ขวด">ขวด</option>
                  <option value="แพ็ค">แพ็ค</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-600">แจ้งเตือนเมื่อต่ำกว่า *</label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="เช่น 500"
                  value={ingForm.min_threshold}
                  onChange={(e) => setIngForm({ ...ingForm, min_threshold: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-600">หน่วยแจ้งเตือน</label>
                <select
                  value={ingForm.threshold_unit}
                  onChange={(e) => setIngForm({ ...ingForm, threshold_unit: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                >
                  {thresholdUnitOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* แถวที่ 2: ข้อมูลวันที่นำเข้า แหล่งนำเข้า เบอร์ติดต่อ และปุ่มบันทึก */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end pt-2 border-t border-stone-100">
              <div className="sm:col-span-3">
                <label className="text-xs font-semibold text-gray-600">วันที่นำเข้า *</label>
                <input
                  type="date"
                  required
                  value={ingForm.import_date}
                  onChange={(e) => setIngForm({ ...ingForm, import_date: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="text-xs font-semibold text-gray-600">แหล่งนำเข้า / ร้านค้า</label>
                <input
                  type="text"
                  placeholder="เช่น ตลาดเมืองใหม่, แม็คโคร"
                  value={ingForm.supplier_name}
                  onChange={(e) => setIngForm({ ...ingForm, supplier_name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-xs font-semibold text-gray-600">เบอร์ติดต่อ (ไม่บังคับ)</label>
                <input
                  type="tel"
                  placeholder="เช่น 081-234-5678"
                  value={ingForm.supplier_phone}
                  onChange={(e) => setIngForm({ ...ingForm, supplier_phone: e.target.value })}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full bg-[#6B1D1D] hover:bg-[#521414] text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> เพิ่มวัตถุดิบ
                </button>
              </div>
            </div>
          </form>

          {/* ตารางวัตถุดิบ */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-stone-50 text-xs text-gray-600 uppercase border-b border-stone-200">
                <tr>
                  <th className="py-3.5 px-4">ชื่อวัตถุดิบ</th>
                  <th className="py-3.5 px-4">คงเหลือปัจจุบัน</th>
                  <th className="py-3.5 px-4">จุดแจ้งเตือนขั้นต่ำ</th>
                  <th className="py-3.5 px-4">ข้อมูลนำเข้าล่าสุด</th>
                  <th className="py-3.5 px-4">สถานะ</th>
                  <th className="py-3.5 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {ingredients.map((item) => {
                  const isLow = item.quantity <= item.min_threshold;
                  const importDateFormatted = item.last_import_date
                    ? new Date(item.last_import_date).toLocaleDateString('th-TH', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '-';

                  return (
                    <tr key={item._id} className={isLow ? 'bg-red-50/40' : 'hover:bg-stone-50/60'}>
                      <td className="py-3.5 px-4 font-bold text-gray-800">{item.name}</td>
                      <td className={`py-3.5 px-4 font-extrabold ${isLow ? 'text-red-600' : 'text-gray-800'}`}>
                        {Number(item.quantity.toFixed(3)).toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-gray-500">
                        {Number(item.min_threshold.toFixed(3)).toLocaleString()} {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-600 space-y-0.5">
                        <div className="flex items-center gap-1.5 font-medium text-gray-700">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>{importDateFormatted}</span>
                        </div>
                        {item.supplier_name && (
                          <div className="flex items-center gap-1.5 text-gray-500">
                            <Store className="w-3.5 h-3.5 text-gray-400" />
                            <span>{item.supplier_name}</span>
                          </div>
                        )}
                        {item.supplier_phone && (
                          <div className="flex items-center gap-1.5 text-gray-500">
                            <Phone className="w-3.5 h-3.5 text-gray-400" />
                            <span>{item.supplier_phone}</span>
                          </div>
                        )}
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
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openRestockModal(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            <PackagePlus className="w-3.5 h-3.5" /> เติมของ
                          </button>
                          <button
                            onClick={() => handleDeleteIngredient(item)}
                            title="ลบวัตถุดิบ"
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-xl cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {ingredients.length === 0 && (
                  <tr>
                    <td colSpan="6" className="py-8 text-center text-gray-400">
                      ยังไม่มีรายการวัตถุดิบในคลัง
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* ฟอร์มผูกสูตรอาหาร (รองรับการเลือกหน่วยต่อ 1 จาน) */}
          <form
            onSubmit={handleSaveRecipe}
            className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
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
                  onChange={(e) => handleSelectIngredient(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                >
                  <option value="">-- เลือกวัตถุดิบ --</option>
                  {ingredients.map((i) => (
                    <option key={i._id} value={i._id}>
                      {i.name} (คลัง: {i.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600">ปริมาณที่ใช้ต่อ 1 จาน *</label>
                <input
                  type="number"
                  step="any"
                  required
                  min="0.001"
                  placeholder="เช่น 150"
                  value={amountUsed}
                  onChange={(e) => setAmountUsed(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600">หน่วยที่ใช้ต่อ 1 จาน *</label>
                <select
                  required
                  disabled={!selectedIng}
                  value={unitUsed}
                  onChange={(e) => setUnitUsed(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm disabled:bg-gray-100"
                >
                  {!selectedIng && <option value="">-- เลือกวัตถุดิบก่อน --</option>}
                  {compatibleUnitOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="bg-[#6B1D1D] hover:bg-[#521414] text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" /> บันทึกสูตรอาหาร
              </button>
            </div>

            {currentIngObj && amountUsed > 0 && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                ระบบจะตัดสต็อก <strong>{currentIngObj.name}</strong> ออกจากคลัง{' '}
                <strong>
                  {previewDeduct(amountUsed, unitUsed, currentIngObj.unit)} {currentIngObj.unit}
                </strong>{' '}
                ต่อการสั่ง 1 จาน
              </p>
            )}
          </form>

          {/* รายการสูตรอาหารทั้งหมด */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recipes.map((rec) => (
              <div key={rec._id} className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm">
                <h4 className="font-bold text-base text-[#6B1D1D] mb-2">
                  สูตร: {rec.menu_id?.name || 'ไม่ระบุเมนู'}
                </h4>
                <ul className="space-y-1.5 text-sm text-gray-700">
                  {rec.ingredients_used.map((ing, i) => {
                    const displayUnit = ing.unit || ing.ingredient_id?.unit;
                    const stockUnit = ing.ingredient_id?.unit;
                    const deductedInStock = previewDeduct(ing.amount, displayUnit, stockUnit);

                    return (
                      <li key={i} className="flex items-center justify-between bg-stone-50 px-3 py-2 rounded-lg">
                        <div>
                          <span className="font-medium">{ing.ingredient_id?.name}</span>
                          {displayUnit !== stockUnit && (
                            <span className="block text-xs text-gray-400">
                              (หักคลัง {deductedInStock} {stockUnit})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-800">
                            {ing.amount} {displayUnit} / จาน
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveRecipeItem(rec, ing.ingredient_id?._id)}
                            className="text-gray-400 hover:text-red-600 p-1 cursor-pointer"
                            title="ลบออกจากสูตร"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal เติมสต็อกพร้อมบันทึกวันที่และแหล่งนำเข้า */}
      {restockModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-800">เติมสต็อก: {restockModal.name}</h3>
                <p className="text-xs text-gray-500">
                  คงเหลือปัจจุบัน: {Number(restockModal.quantity.toFixed(3))} {restockModal.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockModal(null)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRestock} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">จำนวนที่เติมเพิ่ม *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.001"
                    placeholder="เช่น 5"
                    value={restockForm.add_quantity}
                    onChange={(e) => setRestockForm({ ...restockForm, add_quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">หน่วยที่เติม</label>
                  <select
                    value={restockForm.add_unit}
                    onChange={(e) => setRestockForm({ ...restockForm, add_unit: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                  >
                    {getCompatibleUnits(restockModal.unit).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">วันที่นำเข้า *</label>
                <input
                  type="date"
                  required
                  value={restockForm.import_date}
                  onChange={(e) => setRestockForm({ ...restockForm, import_date: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">แหล่งนำเข้า / ร้านค้า</label>
                <input
                  type="text"
                  placeholder="เช่น ตลาดเมืองใหม่, แม็คโคร"
                  value={restockForm.supplier_name}
                  onChange={(e) => setRestockForm({ ...restockForm, supplier_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">เบอร์ติดต่อ (ไม่บังคับ)</label>
                <input
                  type="tel"
                  placeholder="เช่น 081-234-5678"
                  value={restockForm.supplier_phone}
                  onChange={(e) => setRestockForm({ ...restockForm, supplier_phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockModal(null)}
                  className="px-4 py-2 rounded-xl text-sm text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#6B1D1D] text-white hover:bg-[#521414] cursor-pointer"
                >
                  ยืนยันเติมสต็อก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}