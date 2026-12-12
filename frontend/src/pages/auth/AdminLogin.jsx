import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { ShieldCheck, Mail, Lock, AlertCircle, ArrowRight, KeyRound } from 'lucide-react';

export const AdminLogin = () => {
  const { adminLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await adminLogin(email, password);
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.message || 'بيانات غير صحيحة أو ليس لديك صلاحية الدخول لبوابة الإدارة');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdmin = () => {
    setEmail('admin@alm.com');
    setPassword('password123');
  };

  return (
    <div className="min-h-screen bg-[#F7F7F7] flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-[#FFFFFF] border border-[#E8E8E8] rounded-2xl p-8 shadow-sm space-y-6 text-[#111111]">
        {/* Top Badge & Header */}
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#C8802E] text-white flex items-center justify-center mx-auto shadow-xs">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <span className="inline-block px-3 py-1 bg-[#FAF3EA] border border-[#C8802E]/20 text-[#C8802E] rounded-full text-[11px] font-bold mb-2">
              بوابة الإدارة المركزية
            </span>
            <h1 className="text-2xl font-black text-[#111111]">تسجيل دخول مسؤولي النظام</h1>
            <p className="text-xs text-[#999999] mt-1">منصة عِلم للدروس الخصوصية المباشرة</p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#C8802E]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1.5">
              بريد المسؤول الإلكتروني
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#999999] absolute top-3.5 right-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@alm.com"
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-3 pr-10 pl-4 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1.5">
              كلمة مرور المشرف
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#999999] absolute top-3.5 right-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-3 pr-10 pl-4 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-black text-xs shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              'جاري التحقق...'
            ) : (
              <>
                <span>الدخول للوحة التحكم</span>
                <KeyRound className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Quick Fill for Admin (development builds only) */}
        {import.meta.env.DEV && (
        <div className="pt-3 border-t border-[#E8E8E8]">
          <button
            type="button"
            onClick={handleQuickAdmin}
            className="w-full py-2.5 px-3 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] text-[11px] font-bold border border-[#E8E8E8] transition flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#C8802E]" />
            <span>تعبئة سريعة لحساب المدير (admin@alm.com)</span>
          </button>
        </div>
        )}

        {/* Back Link */}
        <div className="text-center pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#999999] hover:text-[#111111] transition font-medium"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للصفحة الرئيسية للمنصة</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
