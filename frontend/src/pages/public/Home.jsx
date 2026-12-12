import React, { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { BookLessonModal } from './BookLessonModal.jsx';
import {
  GraduationCap,
  Sparkles,
  BookOpen,
  Video,
  Star,
  Users,
  Award,
  ArrowRight,
  ArrowLeft,
  Clock,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';

export const Home = () => {
  const { t, lang, isRTL } = useLanguage();
  const { isAuthenticated, user } = useAuth();

  // Redirect teachers & admins directly to their respective portals
  if (isAuthenticated && user?.role === 'teacher') {
    return <Navigate to="/teacher/dashboard" replace />;
  }
  if (isAuthenticated && user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const [teachers, setTeachers] = useState([]);
  const [stages, setStages] = useState([]);
  const [selectedTeacherForBooking, setSelectedTeacherForBooking] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [teachersRes, stagesRes] = await Promise.all([
          axiosClient.get('/teachers'),
          axiosClient.get('/education/stages?activeOnly=true'),
        ]);
        setTeachers(teachersRes.data || []);
        setStages(stagesRes.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, []);

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-16 pb-16 bg-[#F7F7F7] text-[#111111]">
      {/* Hero Section */}
      <section className="bg-[#FFFFFF] border-b border-[#E8E8E8] pt-14 pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#C8802E]" />
            <span>منصة التدريس الخصوصي المباشر بالمناهج السعودية</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#111111] leading-tight max-w-4xl mx-auto">
            تعلّم مباشرة مع{' '}
            <span className="text-[#C8802E]">
              نخبة المعلمين المعتمدين
            </span>{' '}
            في حصص خصوصية فردية 1-إلى-1
          </h1>

          <p className="text-[#999999] text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            منصتك المتكاملة لحجز الدروس الخصوصية في المناهج السعودية واختبارات قياس. فصول فيديو مباشرة، سبورة تفاعلية، ومواعيد مرنة بنظام الحصة الواحدة المعتمد.
          </p>

          {/* Call to Actions */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <Link
              to="/find-teachers"
              className="px-7 py-3.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-sm shadow-sm flex items-center gap-2 transition"
            >
              <span>{t('findTeachers')}</span>
              <ArrowIcon className="w-4 h-4" />
            </Link>
            {!isAuthenticated && (
              <Link
                to="/register"
                className="px-7 py-3.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F7F7F7] text-[#111111] font-bold text-sm border border-[#E8E8E8] transition"
              >
                {t('joinAsTeacher')}
              </Link>
            )}
          </div>

          {/* Metrics Bar */}
          <div className="pt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto">
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8]">
              <div className="text-2xl font-black text-[#C8802E]">100%</div>
              <div className="text-xs text-[#999999] mt-1 font-medium">معلمون معتمدون ومفحوصون</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8]">
              <div className="text-2xl font-black text-[#C8802E]">60 دقيقة</div>
              <div className="text-xs text-[#999999] mt-1 font-medium">نظام الحصة الواحدة الكاملة</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8]">
              <div className="text-2xl font-black text-[#C8802E]">WebRTC</div>
              <div className="text-xs text-[#999999] mt-1 font-medium">فيديو عالي الجودة وسبورة ذكية</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8]">
              <div className="text-2xl font-black text-[#C8802E]">4.9 ★</div>
              <div className="text-xs text-[#999999] mt-1 font-medium">متوسط تقييم الطلاب</div>
            </div>
          </div>
        </div>
      </section>

      {/* Educational Stages Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-black text-[#111111]">المراحل التعليمية في المناهج السعودية</h2>
          <p className="text-xs text-[#999999]">اختر مرحلتك الدراسية للوصول للمعلمين والمقررات المتوافقة</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stages.map((stage) => (
            <div
              key={stage._id}
              className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] hover:border-[#C8802E] transition space-y-3"
            >
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold border border-[#C8802E]/20">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-sm text-[#111111]">
                {lang === 'ar' ? stage.name.ar : stage.name.en}
              </h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                {lang === 'ar' ? stage.description?.ar : stage.description?.en}
              </p>
              <Link
                to={`/find-teachers?stageId=${stage._id}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8802E] hover:underline pt-2"
              >
                <span>تصفح المعلمين</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Teachers Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-[#111111]">نخبة المعلمين المعتمدين</h2>
            <p className="text-xs text-[#999999] mt-1">تمت مراجعة مؤهلاتهم وخبراتهم التعليمية واعتمادهم من الإدارة</p>
          </div>
          <Link
            to="/find-teachers"
            className="text-xs font-bold text-[#C8802E] hover:underline flex items-center gap-1"
          >
            <span>عرض كل المعلمين</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {teachers.slice(0, 3).map((teacher) => (
            <div
              key={teacher._id}
              className="bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] p-6 hover:border-[#C8802E] transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#FAF3EA] overflow-hidden shrink-0 border border-[#E8E8E8]">
                    <img
                      src={
                        teacher.userId?.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
                      }
                      alt={teacher.userId?.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#111111]">{teacher.userId?.name}</h3>
                    <div className="flex items-center gap-1.5 text-xs font-bold mt-0.5">
                      <span className="text-[#C8802E]">★ {teacher.rating || '5.0'}</span>
                      <span className="text-[#999999] font-normal">({teacher.totalReviews || 0} تقييم)</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#999999] line-clamp-2 leading-relaxed">
                  {teacher.headline || teacher.bio || 'معلم خبير ومعتمد في المناهج السعودية'}
                </p>

                {/* Specializations Badges */}
                <div className="flex flex-wrap gap-1.5">
                  {teacher.specializations?.slice(0, 3).map((spec, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-0.5 rounded-full bg-[#FAF3EA] text-[#C8802E] text-[10px] font-bold border border-[#C8802E]/20"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action */}
              <div className="pt-4 border-t border-[#E8E8E8] flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-[#999999] block">سعر الحصة (ساعة)</span>
                  <span className="text-sm font-black text-[#C8802E]">120 ر.س</span>
                </div>
                <button
                  onClick={() => setSelectedTeacherForBooking(teacher)}
                  className="px-4 py-2 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold transition shadow-sm"
                >
                  {t('bookLesson')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-[#FFFFFF] border-y border-[#E8E8E8] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-black text-[#111111]">كيف تبدأ رحلتك التعليمية مع عِلم؟</h2>
            <p className="text-xs text-[#999999]">ثلاث خطوات بسيطة فقط لتنضم لحصتك الأولى</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#F7F7F7] border border-[#E8E8E8] space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 flex items-center justify-center font-bold text-lg">
                1
              </div>
              <h3 className="font-bold text-sm text-[#111111]">حدد المادة والمرحلة</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                اختر المرحلة الدراسية والمادة التي ترغب في تقوية مستواك فيها من بين الرياضيات والفيزياء والكيمياء واللغات واختبارات قياس.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#F7F7F7] border border-[#E8E8E8] space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 flex items-center justify-center font-bold text-lg">
                2
              </div>
              <h3 className="font-bold text-sm text-[#111111]">اختر المعلم والوقت المناسب</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                تصفح تقييمات المعلمين وجداول أوقاتهم المتاحة، ثم احجز الدرس بالمدة والتوقيت المناسب لك بنظام الحصة الواحدة الشفاف.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#F7F7F7] border border-[#E8E8E8] space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 flex items-center justify-center font-bold text-lg">
                3
              </div>
              <h3 className="font-bold text-sm text-[#111111]">ادخل القاعة التفاعلية مباشرة</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                بنقرة واحدة ادخل القاعة الافتراضية مع معلمك الخاص. صوت وفيديو عالي الدقة، سبورة تفاعلية ومشاركة شاشة.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Booking Modal */}
      {selectedTeacherForBooking && (
        <BookLessonModal
          teacher={selectedTeacherForBooking}
          onClose={() => setSelectedTeacherForBooking(null)}
        />
      )}
    </div>
  );
};
