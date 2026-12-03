import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Eye, EyeOff, LogIn } from 'lucide-react';
import api from '../api/axios';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login', { username, password });

      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));

      // แยกหน้าจออัตโนมัติตามบทบาทในบทที่ 3
      const role = res.data.user.role;
      if (role === 'Kitchen') {
        navigate('/kitchen');
      } else if (role === 'Cashier') {
        navigate('/pos');
      } else {
        navigate('/dashboard'); // Admin หรือ Manager
      }
    } catch (err) {
      setError(err.response?.data?.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#1A120E]">
      {/* ฝั่งซ้าย: แบรนด์ร้านและภาพบรรยากาศข้าวขาหมู (ตรงตามภาพที่ 3.45) */}
      <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-between p-12 text-white overflow-hidden">
        {/* ภาพพื้นหลังข้าวขาหมูโทนเข้ม */}
        <div
          className="absolute inset-0 bg-cover bg-center opacity-45"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=1400&auto=format&fit=crop')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/60" />

        {/* เนื้อหาด้านบน-กลาง */}
        <div className="relative z-10 flex flex-col items-center text-center mt-10">
          <div className="w-24 h-24 rounded-full bg-white p-1.5 shadow-xl mb-5 flex items-center justify-center border-4 border-[#6B1D1D]">
            <span className="text-5xl">🐷</span>
          </div>
          <h1 className="text-4xl font-bold tracking-wide text-white">ขาหมูเราเพราให้</h1>
          <p className="text-sm tracking-[0.2em] text-amber-200/90 mt-1 uppercase">
            KHA MOO RAO PHRAO HAI
          </p>
          <p className="text-lg text-amber-400 font-medium mt-6">
            อร่อยเข้มข้น ทุกจานประทับใจ
          </p>
          <p className="text-sm text-gray-300 max-w-md mt-4 leading-relaxed">
            ระบบบริหารจัดการร้านอาหาร สำหรับจัดการเมนู งานครัว สต็อกวัตถุดิบ
            และยอดขายอย่างครบวงจร
          </p>
        </div>

        {/* ด้านล่าง */}
        <div className="relative z-10 text-center text-xs text-gray-400">
          160/10 หมู่ 2 ต.ช้างเผือก อ.เมืองเชียงใหม่ จ.เชียงใหม่ 50300
        </div>
      </div>

      {/* ฝั่งขวา: กล่องฟอร์มเข้าสู่ระบบ */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-[#FDFBF7]">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 sm:p-10 border border-stone-200">
          {/* โลโก้สำหรับหน้าจอมือถือ */}
          <div className="lg:hidden text-center mb-6">
            <div className="w-16 h-16 rounded-full bg-[#6B1D1D] text-white text-3xl flex items-center justify-center mx-auto mb-2 shadow-md">
              🐷
            </div>
            <h2 className="text-xl font-bold text-[#6B1D1D]">ขาหมูเราเพราให้</h2>
          </div>

          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-gray-800">เข้าสู่ระบบ</h2>
            <p className="text-sm text-gray-500 mt-1">กรุณาเข้าสู่ระบบเพื่อใช้งาน</p>
          </div>

          {error && (
            <div className="bg-red-50 text-red-700 text-sm p-3 rounded-xl mb-5 border border-red-200 text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            {/* ชื่อผู้ใช้ */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                ชื่อผู้ใช้
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="กรอกชื่อผู้ใช้"
                  className="w-full pl-11 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#6B1D1D] focus:border-[#6B1D1D] outline-none text-gray-800"
                />
              </div>
            </div>

            {/* รหัสผ่าน */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                รหัสผ่าน
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  className="w-full pl-11 pr-11 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#6B1D1D] focus:border-[#6B1D1D] outline-none text-gray-800"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* จดจำฉันไว้ในระบบ & ลืมรหัสผ่าน */}
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-gray-300 text-[#6B1D1D] focus:ring-[#6B1D1D]"
                />
                <span>จดจำฉันไว้ในระบบ</span>
              </label>
              <button
                type="button"
                onClick={() => alert('กรุณาติดต่อผู้ดูแลระบบ (Admin) เพื่อรีเซ็ตรหัสผ่าน')}
                className="text-[#6B1D1D] hover:underline font-medium cursor-pointer"
              >
                ลืมรหัสผ่าน?
              </button>
            </div>

            {/* ปุ่มเข้าสู่ระบบ */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#6B1D1D] hover:bg-[#521414] text-white font-semibold py-3 rounded-xl transition duration-200 shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-5 h-5" />
              <span>{loading ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}</span>
            </button>
          </form>

          {/* Footer */}
          <div className="mt-8 pt-6 border-t border-gray-100 text-center text-xs text-gray-400">
            <p>© 2026 ขาหมูเราเพราให้ สงวนลิขสิทธิ์ทุกประการ</p>
            <p className="mt-0.5">เวอร์ชัน 1.0.0</p>
          </div>
        </div>
      </div>
    </div>
  );
}