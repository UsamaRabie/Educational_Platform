import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import axiosClient from '../../api/axiosClient.js';
import {
  GraduationCap,
  User,
  Briefcase,
  AlertCircle,
  CheckCircle,
  FileText,
  Clock,
} from 'lucide-react';

export const Register = () => {
  const { register } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [role, setRole] = useState('student'); // 'student' | 'teacher'
  const [stages, setStages] = useState([]);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [experienceYears, setExperienceYears] = useState(3);
  const [qualifications, setQualifications] = useState('');
  const [specializations, setSpecializations] = useState('');
  const [selectedStages, setSelectedStages] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [teacherSuccessNotice, setTeacherSuccessNotice] = useState(false);

  useEffect(() => {
    const fetchStages = async () => {
      try {
        const res = await axiosClient.get('/education/stages?activeOnly=true');
        setStages(res.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchStages();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload = {
        name,
        email,
        password,
        phone,
        role,
        bio,
      };

      if (role === 'teacher') {
        payload.headline = headline;
        payload.experienceYears = Number(experienceYears);
        payload.qualifications = qualifications.split('\n').filter((q) => q.trim());
        payload.specializations = specializations.split(',').map((s) => s.trim()).filter(Boolean);
        payload.stages = selectedStages;

        const res = await register(payload);
        if (res.status === 'pending') {
          setTeacherSuccessNotice(true);
        } else {
          navigate('/teacher/dashboard');
        }
      } else {
        await register(payload);
        navigate('/student/dashboard');
      }
    } catch (err) {
      setError(err.message || 'فشل إنشاء الحساب');
    } finally {
      setLoading(false);
    }
  };

  const toggleStage = (stageId) => {
    setSelectedStages((prev) =>
      prev.includes(stageId) ? prev.filter((id) => id !== stageId) : [...prev, stageId]
    );
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-8 bg-[#F7F7F7]">
      <div className="max-w-xl w-full bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] p-8 shadow-sm space-y-6 text-[#111111]">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[#C8802E] text-white flex items-center justify-center mx-auto shadow-xs">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-black text-[#111111]">{t('register')}</h2>
          <p className="text-xs text-[#999999]">اختر نوع الحساب للانضمام إلى منصة عِلم التعليمية</p>
        </div>

        {/* Role Switcher */}
        <div className="grid grid-cols-2 gap-3 p-1 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8]">
          <button
            type="button"
            onClick={() => {
              setRole('student');
              setTeacherSuccessNotice(false);
            }}
            className={`py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition ${
              role === 'student' ? 'bg-[#C8802E] text-white shadow-xs' : 'text-[#999999] hover:text-[#111111]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>{t('joinAsStudent')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRole('teacher');
              setTeacherSuccessNotice(false);
            }}
            className={`py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition ${
              role === 'teacher' ? 'bg-[#C8802E] text-white shadow-xs' : 'text-[#999999] hover:text-[#111111]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>{t('joinAsTeacher')}</span>
          </button>
        </div>

        {teacherSuccessNotice ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#EAF7ED] text-[#34A853] flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-[#111111]">تم استلام طلب انضمامك بنجاح!</h3>
            <p className="text-xs text-[#999999] leading-relaxed max-w-md mx-auto">
              حسابك الآن في حالة <span className="font-bold text-[#C8802E]">(قيد المراجعة والتدقيق)</span>. سيقوم فريق الإدارة بفحص المؤهلات والبيانات واعتماد حسابك. ستتمكن من تسجيل الدخول لمتابعة حسابك واستكمال الملف.
            </p>
            <Link
              to="/login"
              className="inline-block px-6 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs transition"
            >
              الذهاب لتسجيل الدخول
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Google Fast Sign-Up Button */}
            <Link
              to="/login"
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
              <span>التسجيل والمتابعة بحساب Google الرسمي</span>
            </Link>

            <div className="relative flex items-center justify-center my-3">
              <div className="border-t border-[#E8E8E8] w-full" />
              <span className="bg-[#FFFFFF] px-3 text-[11px] font-medium text-[#999999] absolute">أو تعبئة نموذج التسجيل</span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {role === 'teacher' && (
              <div className="p-3 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-[11px] flex items-start gap-2">
                <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t('teacherPendingNotice')}</span>
              </div>
            )}

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">{t('name')}</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="محمد أحمد"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">{t('phone')}</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+966500000000"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">{t('email')}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">{t('password')}</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>

            {/* Teacher Specific Fields */}
            {role === 'teacher' && (
              <div className="space-y-4 pt-2 border-t border-[#E8E8E8]">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    العنوان التعريفي (Headline)
                  </label>
                  <input
                    type="text"
                    required
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="مثال: معلم خبير رياضيات وفيزياء للمرحلة الثانوية"
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      سنوات الخبرة التعليمية
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] focus:outline-none focus:border-[#C8802E]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      التخصصات (مفصولة بفواصل)
                    </label>
                    <input
                      type="text"
                      value={specializations}
                      onChange={(e) => setSpecializations(e.target.value)}
                      placeholder="رياضيات، قدرات، تحصيلي"
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    المؤهلات العلمية (سطر لكل مؤهل)
                  </label>
                  <textarea
                    rows={2}
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="بكالوريوس رياضيات - جامعة الملك سعود&#10;دبلوم تربوي عالي"
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2 text-xs text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    المراحل التعليمية التي تدرسها
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {stages.map((st) => (
                      <button
                        key={st._id}
                        type="button"
                        onClick={() => toggleStage(st._id)}
                        className={`p-2 rounded-xl text-xs font-semibold border text-right transition ${
                          selectedStages.includes(st._id)
                            ? 'bg-[#FAF3EA] border-[#C8802E] text-[#C8802E]'
                            : 'bg-[#FFFFFF] border-[#E8E8E8] text-[#111111]'
                        }`}
                      >
                        {lang === 'ar' ? st.name.ar : st.name.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    نبذة تعريفية عن أسلوبك وخبرتك
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="اكتب نبذة مختصرة عن نفسك تشرح للطلاب طريقة تدريسك..."
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2 text-xs text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
            >
              {loading ? t('loading') : role === 'teacher' ? 'تقديم طلب الانضمام' : t('register')}
            </button>
          </form>
        </div>
      )}

        <div className="text-center text-xs text-[#999999]">
          لديك حساب بالفعل؟{' '}
          <Link to="/login" className="text-[#C8802E] font-bold hover:underline">
            {t('login')}
          </Link>
        </div>
      </div>
    </div>
  );
};
