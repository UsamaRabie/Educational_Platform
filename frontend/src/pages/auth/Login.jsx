import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import {
  GraduationCap,
  Mail,
  Lock,
  AlertCircle,
  Sparkles,
  User,
  Briefcase,
  ShieldAlert,
  CheckCircle,
} from 'lucide-react';

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '73649502595-29kg9hukl39hhh861cjvbu54qjqfeuv5.apps.googleusercontent.com';

export const Login = () => {
  const { login, loginWithGoogle } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingNotice, setPendingNotice] = useState(false);

  // Google modal state
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [googleRole, setGoogleRole] = useState('teacher');

  // Initialize Google Identity Services
  useEffect(() => {
    const initGoogleIdentity = () => {
      if (window.google?.accounts?.id) {
        try {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: async (response) => {
              if (response?.credential) {
                setLoading(true);
                setError('');
                try {
                  const res = await loginWithGoogle({
                    credential: response.credential,
                    role: googleRole,
                  });
                  if (res.user.role === 'teacher') {
                    navigate('/teacher/dashboard');
                  } else {
                    navigate('/student/dashboard');
                  }
                } catch (err) {
                  setError(err.message || 'فشل تسجيل الدخول عبر Google');
                } finally {
                  setLoading(false);
                }
              }
            },
          });
        } catch (e) {
          console.warn('Google Identity initialization notice:', e);
        }
      }
    };

    if (window.google) {
      initGoogleIdentity();
    } else {
      const interval = setInterval(() => {
        if (window.google) {
          clearInterval(interval);
          initGoogleIdentity();
        }
      }, 500);
      return () => clearInterval(interval);
    }
  }, [googleRole, loginWithGoogle, navigate]);

  const triggerGooglePrompt = () => {
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          // If prompt blocked by browser/cookies/localhost, open the interactive modal
          setShowGoogleModal(true);
        }
      });
    } else {
      setShowGoogleModal(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPendingNotice(false);
    setLoading(true);

    try {
      const res = await login(email, password);
      if (res.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (res.user.role === 'teacher') {
        navigate('/teacher/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      if (err.message.includes('قيد المراجعة') || err.message.includes('review')) {
        setPendingNotice(true);
      }
      setError(err.message || 'فشل تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSubmit = async (e) => {
    e.preventDefault();
    if (!googleEmail) return;
    setLoading(true);
    setError('');
    try {
      const res = await loginWithGoogle({
        email: googleEmail,
        name: googleName || googleEmail.split('@')[0],
        role: googleRole,
        googleId: `google_${Date.now()}`,
      });
      setShowGoogleModal(false);
      if (res.user.role === 'teacher') {
        navigate('/teacher/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      setError(err.message || 'فشل تسجيل الدخول عبر Google');
    } finally {
      setLoading(false);
    }
  };

  const handleFastGoogle = async (sampleEmail, sampleName, role) => {
    setLoading(true);
    setError('');
    try {
      const res = await loginWithGoogle({
        email: sampleEmail,
        name: sampleName,
        role: role,
        googleId: `google_oauth_${sampleEmail.replace(/[^a-zA-Z0-9]/g, '_')}`,
      });
      if (res.user.role === 'teacher') {
        navigate('/teacher/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      setError(err.message || 'فشل تسجيل الدخول عبر Google');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-[#F7F7F7]">
      <div className="max-w-md w-full bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] p-8 shadow-sm space-y-6 text-[#111111]">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[#C8802E] text-white flex items-center justify-center mx-auto shadow-sm">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-black text-[#111111]">{t('welcomeBack')}</h2>
          <p className="text-xs text-[#999999]">منصة عِلم للطلاب والمعلمين</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {pendingNotice && (
          <div className="p-3.5 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs space-y-1">
            <p className="font-bold">حساب المعلم قيد المراجعة والتدقيق</p>
            <p className="text-[11px] leading-relaxed text-[#999999]">
              يمكنك الدخول للوحة التحكم لمشاهدة حالة ملفك واستكمال المتطلبات المطلوبة.
            </p>
          </div>
        )}

        {/* Google One-Click Login Button */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={triggerGooglePrompt}
            className="w-full py-3 px-4 rounded-xl border border-[#E8E8E8] hover:bg-[#F7F7F7] text-[#111111] font-bold text-xs flex items-center justify-center gap-3 transition shadow-xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>المتابعة باستخدام حساب Google الرسمي</span>
          </button>

          <div className="relative flex items-center justify-center my-3">
            <div className="border-t border-[#E8E8E8] w-full" />
            <span className="bg-[#FFFFFF] px-3 text-[11px] font-medium text-[#999999] absolute">أو بالبريد وكلمة المرور</span>
          </div>
        </div>

        {/* Standard Email/Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">{t('email')}</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#999999] absolute top-3 right-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 pr-10 pl-4 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1">{t('password')}</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#999999] absolute top-3 right-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 pr-10 pl-4 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
          >
            {loading ? t('loading') : t('login')}
          </button>
        </form>

        {/* Quick Demo Switcher */}
        <div className="pt-3 border-t border-[#E8E8E8] space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#999999] justify-center">
            <Sparkles className="w-3.5 h-3.5 text-[#C8802E]" />
            <span>تجربة الحسابات الجاهزة بنقرة واحدة</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <button
              type="button"
              onClick={() => handleQuickLogin('teacher.ahmed@alm.com', 'password123')}
              className="p-2.5 rounded-xl bg-[#FAF3EA] hover:bg-[#F5E4CE] text-[#C8802E] font-bold transition flex flex-col items-center gap-1 border border-[#C8802E]/20"
            >
              <Briefcase className="w-4 h-4 text-[#C8802E]" />
              <span>معلم معتمد (أحمد)</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('student.omar@alm.com', 'password123')}
              className="p-2.5 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold transition flex flex-col items-center gap-1 border border-[#E8E8E8]"
            >
              <User className="w-4 h-4 text-[#111111]" />
              <span>طالب مسجل (عمر)</span>
            </button>
          </div>
        </div>

        {/* Dedicated Admin Portal Link */}
        <div className="pt-2 text-center border-t border-[#E8E8E8]">
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#999999] hover:text-[#C8802E] transition"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-[#999999]" />
            <span>بوابة تسجيل دخول مسؤولي النظام (Admin)</span>
          </Link>
        </div>

        {/* Register Link */}
        <div className="text-center text-xs text-[#999999]">
          ليس لديك حساب بعد؟{' '}
          <Link to="/register" className="text-[#C8802E] font-bold hover:underline">
            {t('register')}
          </Link>
        </div>
      </div>

      {/* Google Login Simulation & Direct Selection Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 bg-[#111111]/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl p-6 max-w-sm w-full space-y-5 shadow-lg border border-[#E8E8E8]">
            <div className="text-center space-y-1.5">
              <div className="w-10 h-10 rounded-full bg-[#F7F7F7] flex items-center justify-center mx-auto border border-[#E8E8E8]">
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              </div>
              <h3 className="text-base font-black text-[#111111]">خدمة Google Identity</h3>
              <p className="text-xs text-[#999999]">اختر حساباً أو أدخل بريدك الإلكتروني</p>
            </div>

            {/* Fast 1-Click Google Options */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleFastGoogle('noura.teacher.google@gmail.com', 'أ. نورة الغامدي (معلم عبر Google)', 'teacher')}
                className="w-full text-right p-3 rounded-xl border border-[#C8802E]/30 bg-[#FAF3EA] hover:bg-[#F5E4CE] transition flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-black text-[#111111]">أ. نورة الغامدي (Google)</div>
                  <div className="text-[11px] text-[#999999]">noura.teacher.google@gmail.com</div>
                  <div className="text-[10px] text-[#C8802E] font-bold mt-0.5">معلم (استكمال بيانات المعلم)</div>
                </div>
                <span className="text-xs font-bold text-[#C8802E] px-2 py-0.5 bg-[#FFFFFF] rounded-lg border border-[#C8802E]/20">معلم</span>
              </button>

              <button
                type="button"
                onClick={() => handleFastGoogle('faisal.student.google@gmail.com', 'فيصل القحطاني (طالب عبر Google)', 'student')}
                className="w-full text-right p-3 rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] hover:bg-[#E8E8E8] transition flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-black text-[#111111]">فيصل القحطاني (Google)</div>
                  <div className="text-[11px] text-[#999999]">faisal.student.google@gmail.com</div>
                </div>
                <span className="text-xs font-bold text-[#111111] px-2 py-0.5 bg-[#FFFFFF] rounded-lg border border-[#E8E8E8]">طالب</span>
              </button>
            </div>

            <div className="border-t border-[#E8E8E8] pt-3">
              <form onSubmit={handleGoogleSubmit} className="space-y-3">
                <div className="text-[11px] font-bold text-[#111111]">أو تسجيل بحساب Gmail خاص بك:</div>
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#C8802E]"
                />
                <input
                  type="text"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="اسمك الكامل"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#C8802E]"
                />
                <div className="flex gap-2 text-xs font-bold">
                  <label className={`flex-1 py-1.5 text-center rounded-lg border cursor-pointer ${googleRole === 'teacher' ? 'bg-[#FAF3EA] border-[#C8802E] text-[#C8802E] font-black' : 'border-[#E8E8E8] text-[#999999]'}`}>
                    <input
                      type="radio"
                      name="role"
                      value="teacher"
                      checked={googleRole === 'teacher'}
                      onChange={() => setGoogleRole('teacher')}
                      className="hidden"
                    />
                    معلم
                  </label>
                  <label className={`flex-1 py-1.5 text-center rounded-lg border cursor-pointer ${googleRole === 'student' ? 'bg-[#FAF3EA] border-[#C8802E] text-[#C8802E] font-black' : 'border-[#E8E8E8] text-[#999999]'}`}>
                    <input
                      type="radio"
                      name="role"
                      value="student"
                      checked={googleRole === 'student'}
                      onChange={() => setGoogleRole('student')}
                      className="hidden"
                    />
                    طالب
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-[#C8802E] text-white font-bold text-xs hover:bg-[#B36E22] transition"
                >
                  {loading ? 'جاري الدخول...' : 'متابعة الدخول بحساب Google'}
                </button>
              </form>
            </div>

            <button
              type="button"
              onClick={() => setShowGoogleModal(false)}
              className="w-full py-1 text-center text-xs text-[#999999] hover:text-[#111111] font-bold"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
