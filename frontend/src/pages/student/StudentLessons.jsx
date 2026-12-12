import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { LessonChatModal } from '../../components/chat/LessonChatModal.jsx';
import { formatSlotRange12Hour } from '../../utils/timeUtils.js';
import {
  Video,
  Calendar,
  Clock,
  Star,
  CheckCircle,
  XCircle,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';

export const StudentLessons = () => {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('upcoming'); // upcoming | completed | all
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Chat Modal State
  const [activeChatBooking, setActiveChatBooking] = useState(null);

  // Review Modal State
  const [reviewBooking, setReviewBooking] = useState(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');

  // Cancel Lesson Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const timeframeQuery = activeTab === 'all' ? '' : `timeframe=${activeTab}`;
      const res = await axiosClient.get(`/bookings/my?${timeframeQuery}`);
      setBookings(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [activeTab]);

  const triggerCancelBooking = (booking) => {
    const courseTitle = booking.courseId?.name?.ar || booking.courseId?.name || 'مقرر دراسي';
    const teacherName = booking.teacherId?.name || 'المعلم';
    const range12h = formatSlotRange12Hour(booking.startTime, booking.endTime, 'ar');
    setCancelTarget({
      id: booking._id,
      title: `${courseTitle} مع المعلم ${teacherName} (${range12h})`,
    });
    setCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);

    try {
      await axiosClient.put(`/bookings/${cancelTarget.id}/cancel`, {
        reason: 'إلغاء من قبل الطالب',
      });
      fetchBookings();
      toast.info('تم إلغاء حجز الدرس بنجاح');
      setCancelModalOpen(false);
      setCancelTarget(null);
    } catch (err) {
      toast.error(err.message || 'فشل إلغاء الحجز');
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewBooking) return;

    setReviewLoading(true);
    try {
      await axiosClient.post('/reviews', {
        bookingId: reviewBooking._id,
        rating,
        comment: reviewComment,
      });

      toast.success('شكراً لك! تم إرسال تقييمك للمعلم بنجاح ⭐', 'تم التقييم بنجاح');
      setReviewSuccess('تم إرسال تقييمك بنجاح! شكراً لك.');
      setTimeout(() => {
        setReviewBooking(null);
        setReviewSuccess('');
        setReviewComment('');
        fetchBookings();
      }, 1200);
    } catch (err) {
      toast.error(err.message || 'فشل إرسال التقييم');
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('myUpcomingLessons')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            إدارة كافة دروسك الخصوصية السابقة والقادمة ومحادثة المعلمين
          </p>
        </div>

        {/* Tab Buttons (Scrollable on Mobile) */}
        <div className="flex p-1 bg-white border border-[#E8E8E8] rounded-xl shadow-sm text-xs font-bold overflow-x-auto max-w-full no-scrollbar">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${activeTab === 'upcoming'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            {t('myUpcomingLessons')}
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${activeTab === 'completed'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            {t('myCompletedLessons')}
          </button>
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 sm:px-4 py-2 rounded-lg transition shrink-0 ${activeTab === 'all'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            جميع الحجوزات
          </button>
        </div>
      </div>

      {/* Bookings List */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-4 sm:p-6 shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center text-[#999999] text-xs">
            لا توجد حجوزات في هذا القسم حالياً
          </div>
        ) : (
          <div className="divide-y divide-[#E8E8E8]">
            {bookings.map((b) => {
              const range12h = formatSlotRange12Hour(b.startTime, b.endTime, 'ar');
              return (
                <div
                  key={b._id}
                  className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-[#FAF3EA] overflow-hidden shrink-0 border border-[#E8E8E8]">
                      <img
                        src={
                          b.teacherId?.avatar ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
                        }
                        alt={b.teacherId?.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-[#111111]">
                          {b.courseId?.name?.ar || b.courseId?.name || 'مقرر دراسي'}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${b.status === 'completed'
                              ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                              : b.status === 'confirmed'
                                ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                                : b.status === 'pending'
                                  ? 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20 animate-pulse'
                                  : b.status === 'in_progress'
                                    ? 'bg-[#FAF3EA] text-[#C8802E] font-bold animate-pulse'
                                    : 'bg-[#F7F7F7] text-[#999999]'
                            }`}
                        >
                          {b.status === 'pending'
                            ? 'بانتظار موافقة المعلم ⏳'
                            : b.status === 'confirmed'
                              ? 'حجز مؤكد ومقبول ✓'
                              : b.status === 'completed'
                                ? 'مكتمل'
                                : b.status === 'cancelled'
                                  ? 'ملغي'
                                  : b.status === 'in_progress'
                                    ? 'الحصة جارية الآن 🟢'
                                    : b.status}
                        </span>
                      </div>

                      <p className="text-xs text-[#999999]">
                        معلم المادة: <span className="font-semibold text-[#111111]">{b.teacherId?.name}</span>
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#999999] pt-1">
                        <span className="flex items-center gap-1 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-[#C8802E]" />
                          {new Date(b.lessonDate).toLocaleDateString('ar-SA')}
                        </span>
                        <span className="flex items-center gap-1 font-mono font-bold text-[#111111]">
                          <Clock className="w-3.5 h-3.5 text-[#C8802E]" />
                          {range12h} (ساعة كاملة)
                        </span>
                        <span className="font-bold text-[#C8802E]">
                          {b.price} {b.currency}
                        </span>
                      </div>

                      {b.studentNotes && (
                        <p className="text-[11px] text-[#999999] italic mt-1">
                          ملاحظة: {b.studentNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    {/* Chat with Teacher button */}
                    <button
                      type="button"
                      onClick={() => setActiveChatBooking(b)}
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      title="محادثة مع المعلم للتنسيق"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>محادثة المعلم</span>
                    </button>

                    {/* Join Live Session if Confirmed or In Progress */}
                    {(b.status === 'confirmed' || b.status === 'in_progress') && (
                      <button
                        onClick={() => navigate(`/live/room/${b.meetingRoomId}`)}
                        className={`order-first md:order-none w-full md:w-auto px-4 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition ${b.status === 'in_progress'
                            ? 'bg-[#34A853] hover:bg-[#2d9147]'
                            : 'bg-[#C8802E] hover:bg-[#B36E22]'
                          }`}
                      >
                        <Video className="w-4 h-4 shrink-0" />
                        <span className="whitespace-nowrap">
                          {b.status === 'in_progress' ? 'العودة لقاعة الدرس (الحصة جارية 🟢)' : t('joinLiveLesson')}
                        </span>
                      </button>
                    )}

                    {/* Cancel booking if pending or confirmed */}
                    {b.status !== 'completed' && b.status !== 'cancelled' && (
                      <button
                        onClick={() => triggerCancelBooking(b)}
                        className="px-3.5 py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-rose-50 hover:text-rose-600 text-[#111111] text-xs font-bold transition shrink-0"
                      >
                        إلغاء الحجز
                      </button>
                    )}

                    {/* Rate Teacher if completed */}
                    {b.status === 'completed' && (
                      <button
                        onClick={() => setReviewBooking(b)}
                        disabled={b.hasReview}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${b.hasReview
                            ? 'bg-[#F7F7F7] text-[#999999] cursor-not-allowed'
                            : 'bg-[#C8802E] hover:bg-[#B36E22] text-white shadow-sm'
                          }`}
                      >
                        <Star className="w-4 h-4" />
                        <span>{b.hasReview ? 'تم التقييم' : t('rateTeacher')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Review Modal */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl relative space-y-4 animate-in fade-in zoom-in-95">
            <h3 className="text-lg font-black text-[#111111]">
              تقييم درس: {reviewBooking.courseId?.name?.ar || 'المقرر'}
            </h3>
            <p className="text-xs text-[#999999]">
              مع الأستاذ/ة {reviewBooking.teacherId?.name}
            </p>

            {reviewSuccess ? (
              <div className="p-4 bg-[#EAF7ED] text-[#34A853] text-xs font-bold rounded-xl text-center border border-[#34A853]/20">
                {reviewSuccess}
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                {/* Star Rating */}
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-2">
                    {t('ratingScore')}
                  </label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num)}
                        className="p-1 text-2xl transition hover:scale-125"
                      >
                        <Star
                          className={`w-7 h-7 ${rating >= num
                              ? 'fill-[#C8802E] text-[#C8802E]'
                              : 'text-[#E8E8E8]'
                            }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs font-bold text-[#999999] mr-2">
                      ({rating} من 5)
                    </span>
                  </div>
                </div>

                {/* Comment */}
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    {t('writeReview')}
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="اكتب رأيك وتجربتك في الشرح والمتابعة لمساعدة باقي الطلاب..."
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 text-xs text-[#111111] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={reviewLoading}
                    className="flex-1 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
                  >
                    {reviewLoading ? t('loading') : t('submitReview')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewBooking(null)}
                    className="px-4 py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold text-xs transition"
                  >
                    {t('cancel')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Warning Cancellation Modal */}
      <ConfirmModal
        isOpen={cancelModalOpen}
        onClose={() => {
          setCancelModalOpen(false);
          setCancelTarget(null);
        }}
        onConfirm={handleConfirmCancel}
        title="تأكيد إلغاء حجز الدرس"
        message="هل أنت متأكد من رغبتك في إلغاء هذا الدرس الخصوصي؟ سيتم إشعار المعلم بإلغاء الحجز وتحديث حالته فوراً."
        itemTitle={cancelTarget?.title}
        confirmText="نعم، إلغاء الحجز"
        cancelText="التراجع"
        loading={cancelling}
        danger={true}
      />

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
