import { useEffect, useState } from 'react';
import { UserPlus, Trash2, Shield } from 'lucide-react';
import AdminLayout from '../components/AdminLayout';
import api from '../api/axios';

export default function UserManage() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    fullname: '',
    username: '',
    password: '',
    role: 'Cashier',
  });

  const fetchUsers = async () => {
    try {
      const res = await api.get('/auth/users');
      setUsers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/register', form);
      setForm({ fullname: '', username: '', password: '', role: 'Cashier' });
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'สร้างบัญชีไม่สำเร็จ');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`ยืนยันลบบัญชี "${name}" ?`)) return;
    try {
      await api.delete(`/auth/users/${id}`);
      fetchUsers();
    } catch (err) {
      alert('ไม่สามารถลบบัญชีนี้ได้');
    }
  };

  return (
    <AdminLayout
      title="จัดการผู้ใช้งานและสิทธิ์ (RBAC)"
      subtitle="เพิ่มบัญชีพนักงานและกำหนดสิทธิ์การเข้าถึงระบบตามตำแหน่งหน้าที่"
    >
      {/* ฟอร์มเพิ่มผู้ใช้งานใหม่ */}
      <form
        onSubmit={handleCreateUser}
        className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end mb-6"
      >
        <div>
          <label className="text-xs font-semibold text-gray-600">ชื่อ-นามสกุล *</label>
          <input
            type="text"
            required
            placeholder="เช่น สมชาย ใจดี"
            value={form.fullname}
            onChange={(e) => setForm({ ...form, fullname: e.target.value })}
            className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600">ชื่อผู้ใช้ (Username) *</label>
          <input
            type="text"
            required
            placeholder="kitchen1"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600">รหัสผ่าน *</label>
          <input
            type="password"
            required
            placeholder="••••••"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-600">ตำแหน่ง / บทบาท *</label>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-xl text-sm"
          >
            <option value="Admin">ผู้ดูแลระบบ (Admin)</option>
            <option value="Manager">ผู้จัดการร้าน (Manager)</option>
            <option value="Kitchen">พนักงานครัว (Kitchen)</option>
            <option value="Cashier">พนักงานแคชเชียร์ (Cashier)</option>
          </select>
        </div>
        <button
          type="submit"
          className="bg-[#6B1D1D] hover:bg-[#521414] text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> เพิ่มผู้ใช้งาน
        </button>
      </form>

      {/* ตารางรายชื่อผู้ใช้งาน */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-stone-50 text-xs text-gray-600 uppercase border-b border-stone-200">
            <tr>
              <th className="py-3.5 px-4">ชื่อ-นามสกุล</th>
              <th className="py-3.5 px-4">ชื่อผู้ใช้ (Username)</th>
              <th className="py-3.5 px-4">ตำแหน่ง / สิทธิ์</th>
              <th className="py-3.5 px-4 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="py-3.5 px-4 font-bold text-gray-800">{u.fullname}</td>
                <td className="py-3.5 px-4 text-gray-600">{u.username}</td>
                <td className="py-3.5 px-4">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
                    <Shield className="w-3.5 h-3.5" /> {u.role}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  {u.username !== 'admin' && (
                    <button
                      onClick={() => handleDelete(u._id, u.fullname)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}