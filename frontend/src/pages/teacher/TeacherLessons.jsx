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
  CheckCircle,
  XCircle,
  Phone,
  Mail,
  User,
  MessageSquare,
  Check,
  X,
  AlertCircle,
} from 'lucide-react';

export const TeacherLessons = () => {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('upcoming'); // 'pending' | 'upcoming' | 'completed' | 'all'
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Chat Modal State
  const [activeChatBooking, setActiveChatBooking] = useState(null);

  // Modal State for Complete, Cancel, Reject
  const [modalOpen, setModalOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState(null); // { action: 'complete' | 'cancel' | 'reject', id, title, message, confirmText, danger }
  const [actionLoading, setActionLoading] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      let query = '';
      if (activeTab === 'pending') {
        query = 'status=pending';
      } else if (activeTab === 'upcoming') {
        query = 'timeframe=upcoming';
      } else if (activeTab === 'completed') {
        query = 'status=completed';
      }
      const res = await axiosClient.get(`/bookings/my?${query}`);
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

  // Handle Accept Booking directly
  const handleAcceptBooking = async (b) => {
    try {
      await axiosClient.put(`/bookings/${b._id}/accept`);
      toast.success(`تم قبول طلب حجز الدرس مع الطالب ${b.studentId?.name || ''} بنجاح! 🎉`);
      fetchBookings();
    } catch (err) {
      toast.error(err.message || 'فشل قبول الحجز');
    }
  };

  // Trigger Reject Booking Modal
  const triggerRejectBooking = (b) => {
    const range12h = formatSlotRange12Hour(b.startTime, b.endTime, 'ar');
    setModalConfig({
      action: 'reject',
      id: b._id,
      title: `طلب حجز: ${b.courseId?.name?.ar || 'المقرر'} مع الطالب ${b.studentId?.name} (${range12h})`,
      message: 'هل أنت متأكد من رغبتك في الاعتذار عن هذا الموعد ورفض الطلب؟ سيتم إشعار الطالب فوراً.',
      confirmText: 'نعم، اعتذار ورفض الطلب',
      danger: true,
    });
    setModalOpen(true);
  };

  const triggerCompleteBooking = (b) => {
    setModalConfig({
      action: 'complete',
      id: b._id,
      title: `درس: ${b.courseId?.name?.ar || 'المقرر'} مع الطالب ${b.studentId?.name} (مستحقاتك: ${b.teacherEarning} ${b.currency})`,
      message: 'هل تود تأكيد اكتمال هذا الدرس بنجاح؟ سيتم إيداع الأرباح فوراً في رصيد محفظتك المتاح.',
      confirmText: 'نعم، تأكيد الاكتمال والإيداع',
      danger: false,
    });
    setModalOpen(true);
  };

  const triggerCancelBooking = (b) => {
    const range12h = formatSlotRange12Hour(b.startTime, b.endTime, 'ar');
    setModalConfig({
      action: 'cancel',
      id: b._id,
      title: `درس: ${b.courseId?.name?.ar || 'المقرر'} مع الطالب ${b.studentId?.name} (${range12h})`,
      message: 'هل أنت متأكد من رغبتك في إلغاء هذا الدرس؟ سيتم إشعار الطالب فوراً بإلغاء الموعد.',
      confirmText: 'نعم، إلغاء الحجز',
      danger: true,
    });
    setModalOpen(true);
  };

  const handleConfirmAction = async () => {
    if (!modalConfig) return;
    setActionLoading(true);

    try {
      if (modalConfig.action === 'complete') {
        await axiosClient.put(`/bookings/${modalConfig.id}/complete`);
        fetchBookings();
        toast.success('تم تأكيد اكتمال الدرس وإيداع الأرباح في محفظتك بنجاح! 💰');
      } else if (modalConfig.action === 'cancel') {
        await axiosClient.put(`/bookings/${modalConfig.id}/cancel`, {
          reason: 'إلغاء من قبل المعلم',
        });
        fetchBookings();
        toast.info('تم إلغاء الدرس وتحديث حالته بنجاح');
      } else if (modalConfig.action === 'reject') {
        await axiosClient.put(`/bookings/${modalConfig.id}/reject`, {
          reason: 'اعتذار المعلم عن استقبال هذا التوقيت',
        });
        fetchBookings();
        toast.info('تم رفض طلب الحجز وإشعار الطالب بنجاح');
      }
      setModalOpen(false);
      setModalConfig(null);
    } catch (err) {
      toast.error(err.message || 'فشلت معالجة الطلب');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('upcomingBookings')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            إدارة طلبات الحجز ومواعيد الدروس الخصوصية المقررة مع الطلاب
          </p>
        </div>

        {/* Tabs: 2x2 grid on phones, single row from sm up */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-[#E8E8E8] rounded-xl shadow-sm text-[11px] sm:text-xs font-bold sm:flex sm:flex-nowrap w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-2 sm:px-3.5 py-2 rounded-lg transition w-full sm:w-auto ${activeTab === 'upcoming'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            {t('upcomingBookings')}
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-2 sm:px-3.5 py-2 rounded-lg transition w-full sm:w-auto ${activeTab === 'pending'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            طلبات الحجز الجديدة ⏳
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`px-2 sm:px-3.5 py-2 rounded-lg transition w-full sm:w-auto ${activeTab === 'completed'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            الدروس المكتملة
          </button>
          <button
            onClick={() => setActiveTab('all')}
            className={`px-2 sm:px-3.5 py-2 rounded-lg transition w-full sm:w-auto ${activeTab === 'all'
                ? 'bg-[#C8802E] text-white shadow-sm'
                : 'text-[#111111] hover:text-[#C8802E]'
              }`}
          >
            جميع الحصص
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-4 sm:p-6 shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center text-[#999999] text-xs">
            لا توجد حجوزات في هذا التصنيف حالياً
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
                          b.studentId?.avatar ||
                          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
                        }
                        alt={b.studentId?.name}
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
                            ? 'طلب حجز بانتظار موافقتك'
                            : b.status === 'confirmed'
                              ? 'حجز مؤكد ومقبول'
                              : b.status === 'completed'
                                ? 'مكتمل ومودع'
                                : b.status === 'in_progress'
                                  ? 'الحصة جارية الآن 🟢'
                                  : b.status === 'cancelled'
                                    ? 'ملغي'
                                    : b.status}
                        </span>
                      </div>

                      <p className="text-xs text-[#999999]">
                        الطالب: <span className="font-semibold text-[#111111]">{b.studentId?.name}</span>
                        {b.studentId?.phone && (
                          <span dir="ltr" className="inline-block"> ({b.studentId.phone})</span>
                        )}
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
                          ربحك: {b.teacherEarning} {b.currency}
                        </span>
                        <span className="text-[11px] text-[#999999]">
                          (السعر: {b.price} {b.currency} - عمولة المنصة: {b.platformCommissionAmount} {b.currency})
                        </span>
                      </div>

                      {b.studentNotes && (
                        <p className="text-[11px] text-[#999999] italic mt-1">
                          ملاحظات الطالب: {b.studentNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Chat button always accessible for any booking */}
                    <button
                      type="button"
                      onClick={() => setActiveChatBooking(b)}
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                      title="محادثة مع الطالب للتنسيق"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>محادثة الطالب</span>
                    </button>

                    {/* Pending Request Actions: Accept & Reject */}
                    {b.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleAcceptBooking(b)}
                          className="px-4 py-2.5 rounded-xl bg-[#34A853] hover:bg-[#2d9147] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition"
                        >
                          <Check className="w-4 h-4" />
                          <span>قبول الحجز</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerRejectBooking(b)}
                          className="px-3.5 py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-rose-50 hover:text-rose-600 text-[#111111] text-xs font-bold transition"
                        >
                          <X className="w-4 h-4" />
                          <span>اعتذار / رفض</span>
                        </button>
                      </>
                    )}

                    {/* Confirmed / Ongoing Actions */}
                    {(b.status === 'confirmed' || b.status === 'in_progress') && (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate(`/live/room/${b.meetingRoomId}`)}
                          className={`px-4 py-2.5 rounded-xl text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition ${b.status === 'in_progress'
                              ? 'bg-[#34A853] hover:bg-[#2d9147]'
                              : 'bg-[#C8802E] hover:bg-[#B36E22]'
                            }`}
                        >
                          <Video className="w-4 h-4" />
                          <span>
                            {b.status === 'in_progress' ? 'العودة لقاعة الدرس (الحصة جارية 🟢)' : t('startLesson')}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerCompleteBooking(b)}
                          className="px-3.5 py-2.5 rounded-xl bg-[#FAF3EA] hover:bg-[#C8802E] text-[#C8802E] hover:text-white text-xs font-bold transition flex items-center gap-1"
                        >
                          <CheckCircle className="w-4 h-4" />
                          <span>إتمام وإيداع</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerCancelBooking(b)}
                          className="px-3 py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-rose-50 hover:text-rose-600 text-[#111111] text-xs font-bold transition"
                        >
                          إلغاء الحجز
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setModalConfig(null);
        }}
        onConfirm={handleConfirmAction}
        title={
          modalConfig?.action === 'complete'
            ? 'تأكيد اكتمال الدرس'
            : modalConfig?.action === 'reject'
              ? 'تأكيد الاعتذار عن الحجز'
              : 'تأكيد إلغاء الحجز'
        }
        message={modalConfig?.message}
        itemTitle={modalConfig?.title}
        confirmText={modalConfig?.confirmText}
        cancelText="التراجع"
        loading={actionLoading}
        danger={modalConfig?.danger !== false}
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
