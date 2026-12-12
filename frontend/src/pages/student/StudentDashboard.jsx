import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import {
  Video,
  Calendar,
  Clock,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  GraduationCap,
  MessageSquare,
} from 'lucide-react';
import { formatSlotRange12Hour } from '../../utils/timeUtils.js';
import { LessonChatModal } from '../../components/chat/LessonChatModal.jsx';

export const StudentDashboard = () => {
  const { user } = useAuth();
  const { t, lang, isRTL } = useLanguage();
  const navigate = useNavigate();

  const [upcomingLessons, setUpcomingLessons] = useState([]);
  const [completedLessons, setCompletedLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeChatBooking, setActiveChatBooking] = useState(null);

  useEffect(() => {
    const fetchLessons = async () => {
      try {
        const [upRes, compRes] = await Promise.all([
          axiosClient.get('/bookings/my?timeframe=upcoming'),
          axiosClient.get('/bookings/my?timeframe=past&status=completed'),
        ]);
        setUpcomingLessons(upRes.data || []);
        setCompletedLessons(compRes.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLessons();
  }, []);

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Welcome Banner */}
      <div className="p-4 sm:p-8 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 sm:gap-6">
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FAF3EA] text-[#C8802E] text-xs font-bold border border-[#C8802E]/20">
            {t('roleStudent')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111111]">
            أهلاً بك، {user?.name} 🎓
          </h1>
          <p className="text-xs sm:text-sm text-[#999999] max-w-xl leading-relaxed">
            متابعة جدول حصصك الخصوصية، دخول الفصول الافتراضية المباشرة، وحجز دروس جديدة مع أفضل المعلمين.
          </p>
        </div>

        <Link
          to="/find-teachers"
          className="px-5 py-3 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs transition shadow-sm shrink-0 flex items-center gap-2"
        >
          <BookOpen className="w-4 h-4" />
          <span>{t('bookLesson')}</span>
        </Link>
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
            <Video className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#999999] font-medium">الدروس القادمة</span>
            <div className="text-2xl font-black text-[#111111]">{upcomingLessons.length}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#999999] font-medium">الدروس المكتملة</span>
            <div className="text-2xl font-black text-[#111111]">{completedLessons.length}</div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#999999] font-medium">المعلمين النشطين</span>
            <div className="text-2xl font-black text-[#111111]">
              {new Set(completedLessons.map((l) => l.teacherId?._id)).size}
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Lessons Card */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-[#111111]">{t('myUpcomingLessons')}</h2>
          <Link
            to="/student/lessons"
            className="text-xs font-bold text-[#C8802E] hover:underline flex items-center gap-1"
          >
            <span>عرض كل الدروس</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : upcomingLessons.length === 0 ? (
          <div className="p-8 text-center border-2 border-dashed border-[#E8E8E8] rounded-2xl text-[#999999] space-y-3">
            <p className="text-xs">ليس لديك أي دروس قادمة في الوقت الحالي</p>
            <Link
              to="/find-teachers"
              className="inline-block px-4 py-2 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold transition"
            >
              احجز درسك الأول الآن
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#E8E8E8]">
            {upcomingLessons.map((booking) => (
              <div
                key={booking._id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FAF3EA] overflow-hidden shrink-0 border border-[#E8E8E8]">
                    <img
                      src={
                        booking.teacherId?.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
                      }
                      alt={booking.teacherId?.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#111111]">
                      {booking.courseId?.name?.ar || booking.courseId?.name || 'مقرر دراسي'}
                    </h3>
                    <p className="text-xs text-[#999999]">
                      مع المعلم: <span className="text-[#111111] font-semibold">{booking.teacherId?.name}</span>
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-[#999999] mt-1">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#C8802E]" />
                        {new Date(booking.lessonDate).toLocaleDateString('ar-SA')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#C8802E]" />
                        {formatSlotRange12Hour(booking.startTime, booking.endTime, 'ar')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveChatBooking(booking)}
                    className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
                    title="محادثة مع المعلم للتنسيق"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>محادثة المعلم</span>
                  </button>

                  <button
                    onClick={() => navigate(`/live/room/${booking.meetingRoomId}`)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold shadow-sm flex items-center justify-center gap-2 transition"
                  >
                    <Video className="w-4 h-4" />
                    <span>{t('joinLiveLesson')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Direct Chat Modal */}
      {activeChatBooking && (
        <LessonChatModal
          isOpen={!!activeChatBooking}
          onClose={() => setActiveChatBooking(null)}
          booking={activeChatBooking}
          currentUser={user}
        />
      )}
    </div>
  );
};
