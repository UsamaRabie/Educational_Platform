import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import {
  X,
  Calendar,
  Clock,
  DollarSign,
  CheckCircle,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { formatSlotRange12Hour } from '../../utils/timeUtils.js';

export const BookLessonModal = ({ teacher, onClose }) => {
  const { isAuthenticated, user } = useAuth();
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Selection states
  const [stages, setStages] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedStage, setSelectedStage] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const durationMinutes = 60; // STRICT: Fixed 1 hour per session
  const [lessonDate, setLessonDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [studentNotes, setStudentNotes] = useState('');

  // Dynamic Price Quote
  const [priceQuote, setPriceQuote] = useState(null);
  const [availabilitySlots, setAvailabilitySlots] = useState([]);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState('');
  const [successBooking, setSuccessBooking] = useState(null);

  // 1. Fetch Stages & Teacher Availability
  useEffect(() => {
    const initData = async () => {
      try {
        const [stagesRes, availRes] = await Promise.all([
          axiosClient.get('/education/stages?activeOnly=true'),
          axiosClient.get(`/teachers/${teacher.userId?._id || teacher.userId}/availability`),
        ]);
        const allStages = stagesRes.data || [];
        const teacherStageIds = (teacher.stages || []).map((s) => s._id || s);
        const applicableStages =
          teacherStageIds.length > 0
            ? allStages.filter((s) => teacherStageIds.includes(s._id))
            : allStages;

        const finalStages = applicableStages.length > 0 ? applicableStages : allStages;
        setStages(finalStages);
        if (finalStages.length > 0) {
          setSelectedStage(finalStages[0]._id);
        }

        // Available slots strictly from teacher's schedule
        const dayOfWeek = new Date(lessonDate).getDay();
        const daySched = (availRes.data || []).find((s) => s.dayOfWeek === dayOfWeek);
        if (daySched && daySched.slots && daySched.slots.length > 0) {
          setAvailabilitySlots(daySched.slots);
          setSelectedTimeSlot(`${daySched.slots[0].startTime}-${daySched.slots[0].endTime}`);
        } else {
          setAvailabilitySlots([]);
          setSelectedTimeSlot('');
        }
      } catch (err) {
        console.error(err);
      }
    };
    initData();
  }, [teacher, lessonDate]);

  // 2. Fetch Courses when Stage changes (Strictly filtered by selectedStage & Teacher's courses)
  useEffect(() => {
    if (!selectedStage) {
      setCourses([]);
      setSelectedCourse('');
      return;
    }
    const fetchCourses = async () => {
      try {
        const res = await axiosClient.get(`/education/courses?stageId=${selectedStage}&activeOnly=true`);
        const stageCoursesList = res.data || [];
        const teacherCourseIds = (teacher.courses || []).map((c) => c._id || c);
        const applicableCourses =
          teacherCourseIds.length > 0
            ? stageCoursesList.filter((c) => teacherCourseIds.includes(c._id))
            : stageCoursesList;

        const finalList = applicableCourses.length > 0 ? applicableCourses : stageCoursesList;
        setCourses(finalList);
        if (finalList.length > 0) {
          setSelectedCourse(finalList[0]._id);
        } else {
          setSelectedCourse('');
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchCourses();
  }, [selectedStage, teacher]);

  // 3. Dynamically Quote Price (strictly 60 minutes)
  useEffect(() => {
    if (!selectedStage || !selectedCourse) return;
    const fetchQuote = async () => {
      setLoadingQuote(true);
      try {
        const res = await axiosClient.post('/pricing/quote', {
          stageId: selectedStage,
          courseId: selectedCourse,
          durationMinutes: 60,
        });
        setPriceQuote(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingQuote(false);
      }
    };
    fetchQuote();
  }, [selectedStage, selectedCourse]);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();

    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (user.role !== 'student') {
      setError('حسابات الطلاب فقط هي المصرح لها بحجز الدروس الخصوصية');
      return;
    }

    if (!selectedTimeSlot) {
      setError('يرجى اختيار التوقيت المناسب للحصة');
      return;
    }

    const [startTime, endTime] = selectedTimeSlot.split('-');

    setBookingLoading(true);
    setError('');

    try {
      const res = await axiosClient.post('/bookings', {
        teacherId: teacher.userId?._id || teacher.userId,
        stageId: selectedStage,
        courseId: selectedCourse,
        lessonDate,
        startTime,
        endTime,
        durationMinutes: 60,
        studentNotes,
      });

      setSuccessBooking(res.data);
      toast.success(
        `تم إرسال طلب حجز الدرس إلى ${teacher.userId?.name || 'المعلم'} بنجاح وبانتظار موافقته! ⏳`,
        'تم إرسال الطلب بنجاح'
      );
    } catch (err) {
      setError(err.message || 'فشل حجز الدرس، يرجى المحاولة مرة أخرى');
      toast.error(err.message || 'فشل حجز الدرس، يرجى المحاولة مرة أخرى');
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111111]/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto" dir="rtl">
      <div className="bg-[#FFFFFF] rounded-3xl border border-[#E8E8E8] max-w-lg w-full p-5 sm:p-7 relative animate-in fade-in my-auto max-h-[92vh] overflow-y-auto text-[#111111] shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 left-5 p-2 rounded-xl text-[#999999] hover:bg-[#F7F7F7] hover:text-[#111111] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {successBooking ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-[#111111]">طلب الحجز بانتظار موافقة المعلم ⏳</h3>
            <p className="text-xs text-[#999999] leading-relaxed">
              تم إرسال طلب حجز الحصة بنجاح إلى {teacher.userId?.name}. سيقوم المعلم بمراجعة الموعد وتأكيده، وسيصلك إشعار فوري بذلك.
            </p>
            <div className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8] text-xs font-mono font-bold text-[#111111]">
              الرقم المرجعي: {successBooking.bookingReference}
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  onClose();
                  navigate('/student/lessons');
                }}
                className="flex-1 py-3 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold transition shadow-sm"
              >
                {t('myUpcomingLessons')}
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] text-xs font-bold transition border border-[#E8E8E8]"
              >
                إغلاق
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div>
              <span className="text-[10px] font-bold text-[#C8802E] uppercase tracking-wider">
                حجز حصة خصوصية مباشرة (1-إلى-1)
              </span>
              <h3 className="text-lg font-black text-[#111111] mt-0.5">
                مع المعلم: {teacher.userId?.name}
              </h3>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Stage Selection */}
            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                المرحلة التعليمية (المناهج السعودية)
              </label>
              <select
                value={selectedStage}
                onChange={(e) => {
                  setSelectedStage(e.target.value);
                  setSelectedCourse('');
                }}
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
              >
                {stages.map((st) => (
                  <option key={st._id} value={st._id}>
                    {lang === 'ar' ? st.name.ar : st.name.en}
                  </option>
                ))}
              </select>
            </div>

            {/* Course Selection (Strictly filtered by selectedStage) */}
            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                المادة الدراسية
              </label>
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                disabled={courses.length === 0}
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E] disabled:opacity-50"
              >
                {courses.length === 0 ? (
                  <option value="">لا توجد مواد مسجلة لهذا المعلم في هذه المرحلة</option>
                ) : (
                  courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {lang === 'ar' ? c.name.ar : c.name.en}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Date & Time Slot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">تاريخ الحصة</label>
                <input
                  type="date"
                  value={lessonDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setLessonDate(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">الوقت المتاح (12 ساعة)</label>
                <select
                  value={selectedTimeSlot}
                  onChange={(e) => setSelectedTimeSlot(e.target.value)}
                  disabled={availabilitySlots.length === 0}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E] disabled:opacity-50"
                >
                  {availabilitySlots.length === 0 ? (
                    <option value="">لا توجد مواعيد متاحة للمعلم في هذا اليوم</option>
                  ) : (
                    availabilitySlots.map((slot, i) => (
                      <option key={i} value={`${slot.startTime}-${slot.endTime}`}>
                        {formatSlotRange12Hour(slot.startTime, slot.endTime, 'ar')}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Fixed Duration Notice */}
            <div className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-[#111111] font-bold">
                <Clock className="w-4 h-4 text-[#C8802E]" />
                <span>مدة الحصة: ساعة كاملة (60 دقيقة)</span>
              </div>
              <span className="text-[11px] font-bold text-[#C8802E] bg-[#FAF3EA] px-2.5 py-0.5 rounded-md border border-[#C8802E]/20">
                نظام الحصة المعتمد
              </span>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-bold text-[#111111] mb-1">
                ملاحظات أو مواضيع معينة تود التركيز عليها (اختياري)
              </label>
              <textarea
                value={studentNotes}
                onChange={(e) => setStudentNotes(e.target.value)}
                placeholder="مثال: شرح درس الدوال والتهيئة للاختبار الفصلي..."
                rows={2}
                className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2 text-xs text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
              />
            </div>

            {/* Price Preview Card */}
            <div className="p-4 bg-[#FAF3EA] rounded-2xl border border-[#C8802E]/30 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-[#C8802E] block font-semibold">
                  سعر الحصة المعتمد من المنصة:
                </span>
                <span className="text-xl font-black text-[#C8802E]">
                  {loadingQuote ? '...' : `${priceQuote?.price || 150} ${priceQuote?.currency || 'SAR'}`}
                </span>
              </div>
              <span className="text-[11px] text-[#C8802E] bg-[#FFFFFF] px-2.5 py-1 rounded-lg border border-[#C8802E]/20 font-bold shadow-xs">
                حصة خصوصية 1-على-1 (ساعة)
              </span>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={bookingLoading}
              className="w-full py-3.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
            >
              {bookingLoading ? t('loading') : 'تأكيد حجز الحصة'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
