import React, { useState, useEffect } from 'react';
import { useSearchParams, Navigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { BookLessonModal } from './BookLessonModal.jsx';
import {
  Search,
  Filter,
  Star,
  BookOpen,
  Calendar,
  Award,
  Clock,
  Sparkles,
  CheckCircle,
} from 'lucide-react';

export const FindTeachers = () => {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  // Teachers and Admins have their own dashboards and must not browse to book lessons
  if (user?.role === 'teacher') {
    return <Navigate to="/teacher/dashboard" replace />;
  }
  if (user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const [teachers, setTeachers] = useState([]);
  const [stages, setStages] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedStage, setSelectedStage] = useState(searchParams.get('stageId') || '');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Booking Modal
  const [activeTeacherForBooking, setActiveTeacherForBooking] = useState(null);

  // Available courses strictly filtered by the selected stage
  const availableCourses = selectedStage
    ? courses.filter((c) => {
        const sId = c.stageId?._id || c.stageId;
        return String(sId) === String(selectedStage);
      })
    : courses;

  const handleStageChange = (newStageId) => {
    setSelectedStage(newStageId);
    // If the currently selected course does not belong to the new stage, reset it
    if (selectedCourse) {
      if (newStageId) {
        const stillValid = courses.some((c) => {
          const sId = c.stageId?._id || c.stageId;
          return String(c._id) === String(selectedCourse) && String(sId) === String(newStageId);
        });
        if (!stillValid) setSelectedCourse('');
      }
    }
  };

  const handleResetFilters = () => {
    setSelectedStage('');
    setSelectedCourse('');
    setSearchQuery('');
  };

  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [stagesRes, coursesRes] = await Promise.all([
          axiosClient.get('/education/stages?activeOnly=true'),
          axiosClient.get('/education/courses?activeOnly=true'),
        ]);
        setStages(stagesRes.data || []);
        setCourses(coursesRes.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchMetadata();
  }, []);

  useEffect(() => {
    const fetchTeachers = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedStage) params.append('stageId', selectedStage);
        if (selectedCourse) params.append('courseId', selectedCourse);
        if (searchQuery) params.append('search', searchQuery);

        const res = await axiosClient.get(`/teachers?${params.toString()}`);
        setTeachers(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchTeachers();
  }, [selectedStage, selectedCourse, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8 bg-[#F7F7F7] text-[#111111]">
      {/* Page Title */}
      <div>
        <h1 className="text-xl sm:text-3xl font-black text-[#111111]">{t('findTeachers')}</h1>
        <p className="text-xs sm:text-sm text-[#999999] mt-1">
          اختر من بين نخبة المعلمين المعتمدين والمؤهلين لجميع المراحل الدراسية في المناهج السعودية
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-3">
        <div className="p-4 bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-[#999999] absolute top-3.5 right-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو التخصص..."
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 pr-10 pl-4 text-xs font-medium text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
            />
          </div>

          {/* Stage Filter */}
          <div>
            <select
              value={selectedStage}
              onChange={(e) => handleStageChange(e.target.value)}
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 px-4 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
            >
              <option value="">جميع المراحل التعليمية ({stages.length} مراحل)</option>
              {stages.map((st) => (
                <option key={st._id} value={st._id}>
                  {lang === 'ar' ? st.name.ar : st.name.en}
                </option>
              ))}
            </select>
          </div>

          {/* Course Filter (Strictly filtered by selectedStage) */}
          <div>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              disabled={selectedStage && availableCourses.length === 0}
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 px-4 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E] disabled:opacity-50"
            >
              <option value="">
                {selectedStage
                  ? availableCourses.length > 0
                    ? `جميع مواد هذه المرحلة (${availableCourses.length} مادة)`
                    : 'لا توجد مواد مسجلة لهذه المرحلة'
                  : 'جميع المواد والمقررات'}
              </option>
              {availableCourses.map((c) => (
                <option key={c._id} value={c._id}>
                  {lang === 'ar' ? c.name.ar : c.name.en}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Filters Bar */}
        {(selectedStage || selectedCourse || searchQuery) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#999999] font-medium">الفلاتر النشطة:</span>
              {selectedStage && (
                <span className="px-2.5 py-1 rounded-full bg-[#FAF3EA] text-[#C8802E] font-bold border border-[#C8802E]/20 text-[11px]">
                  المرحلة: {stages.find((s) => s._id === selectedStage)?.name?.[lang === 'ar' ? 'ar' : 'en']}
                </span>
              )}
              {selectedCourse && (
                <span className="px-2.5 py-1 rounded-full bg-[#FAF3EA] text-[#C8802E] font-bold border border-[#C8802E]/20 text-[11px]">
                  المادة: {courses.find((c) => c._id === selectedCourse)?.name?.[lang === 'ar' ? 'ar' : 'en']}
                </span>
              )}
              {searchQuery && (
                <span className="px-2.5 py-1 rounded-full bg-[#F7F7F7] text-[#111111] font-bold border border-[#E8E8E8] text-[11px]">
                  بحث: "{searchQuery}"
                </span>
              )}
            </div>

            <button
              onClick={handleResetFilters}
              className="text-[#C8802E] hover:underline font-bold text-xs"
            >
              إعادة ضبط الفلاتر
            </button>
          </div>
        )}
      </div>

      {/* Teachers Grid */}
      {loading ? (
        <div className="p-12 text-center text-[#999999] text-xs">
          <div className="w-7 h-7 border-3 border-[#C8802E] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <span>{t('loading')}</span>
        </div>
      ) : teachers.length === 0 ? (
        <div className="p-12 text-center bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] text-[#999999] text-sm space-y-2">
          <p className="font-bold text-[#111111]">لا يوجد معلّمون يطابقون خيارات البحث الحالية</p>
          <p className="text-xs text-[#999999]">جرب تغيير المرحلة أو المادة المختارة للوصول للمزيد من المعلمين المعتمدين</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teachers.map((teacher) => (
            <div
              key={teacher._id}
              className="bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] p-6 hover:border-[#C8802E] transition flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#FAF3EA] overflow-hidden shrink-0 border border-[#E8E8E8]">
                    <img
                      src={
                        teacher.userId?.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
                      }
                      alt={teacher.userId?.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-sm text-[#111111]">{teacher.userId?.name}</h3>
                    <p className="text-[11px] text-[#999999] line-clamp-1">{teacher.headline}</p>
                    {/* الشارة تأتي محسوبة من الخادم من النشاط الفعلي، وليست قابلة للتعديل من المعلم */}
                    {teacher.badge && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border mt-1"
                        style={{
                          color: teacher.badge.color,
                          borderColor: `${teacher.badge.color}33`,
                          backgroundColor: `${teacher.badge.color}14`,
                        }}
                        title={
                          lang === 'ar' ? teacher.badge.description?.ar : teacher.badge.description?.en
                        }
                      >
                        <Sparkles className="w-3 h-3" />
                        {lang === 'ar' ? teacher.badge.label?.ar : teacher.badge.label?.en}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5 text-xs font-bold mt-1">
                      {teacher.badge?.stats?.reviewCount > 0 ? (
                        <>
                          <span className="text-[#C8802E]">★ {teacher.badge.stats.averageRating}</span>
                          <span className="text-[#999999] font-normal">
                            ({teacher.badge.stats.reviewCount} تقييم)
                          </span>
                        </>
                      ) : (
                        <span className="text-[#999999] font-normal">لا توجد تقييمات بعد</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bio */}
                <p className="text-xs text-[#999999] line-clamp-3 leading-relaxed">
                  {teacher.bio || teacher.userId?.bio || 'معلم معتمد ومختص ذو خبرة عالية في تبسيط المناهج.'}
                </p>

                {/* Experience & Specializations */}
                <div className="space-y-2 pt-2 border-t border-[#E8E8E8]">
                  <div className="flex items-center gap-1.5 text-xs text-[#111111]">
                    <Award className="w-3.5 h-3.5 text-[#C8802E] shrink-0" />
                    <span>خبرة {teacher.experienceYears || 5} سنوات في التدريس</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#111111]">
                    <CheckCircle className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                    <span>{teacher.badge?.stats?.completedLessons || 0} حصة مكتملة على المنصة</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {teacher.specializations?.map((spec, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-0.5 rounded-full bg-[#FAF3EA] text-[#C8802E] text-[10px] font-bold border border-[#C8802E]/20"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4 border-t border-[#E8E8E8] flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-[#999999] block">سعر الحصة (ساعة)</span>
                  <span className="text-sm font-black text-[#C8802E]">يبدأ من 120 ر.س</span>
                </div>
                <button
                  onClick={() => setActiveTeacherForBooking(teacher)}
                  className="px-4 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold transition shadow-sm"
                >
                  {t('bookLesson')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Booking Modal */}
      {activeTeacherForBooking && (
        <BookLessonModal
          teacher={activeTeacherForBooking}
          onClose={() => setActiveTeacherForBooking(null)}
        />
      )}
    </div>
  );
};
