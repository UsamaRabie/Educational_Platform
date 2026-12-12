import React, { useState, useEffect, useRef } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { AddSlotModal } from '../../components/teacher/AddSlotModal.jsx';
import { formatSlotRange12Hour } from '../../utils/timeUtils.js';
import {
  Clock,
  Plus,
  Trash2,
  Save,
  CheckCircle,
  AlertCircle,
  Calendar,
  Loader2,
  RefreshCw,
} from 'lucide-react';

const DAYS_OF_WEEK = [
  { index: 0, nameAr: 'الأحد', nameEn: 'Sunday' },
  { index: 1, nameAr: 'الإثنين', nameEn: 'Monday' },
  { index: 2, nameAr: 'الثلاثاء', nameEn: 'Tuesday' },
  { index: 3, nameAr: 'الأربعاء', nameEn: 'Wednesday' },
  { index: 4, nameAr: 'الخميس', nameEn: 'Thursday' },
  { index: 5, nameAr: 'الجمعة', nameEn: 'Friday' },
  { index: 6, nameAr: 'السبت', nameEn: 'Saturday' },
];

export const TeacherSchedule = () => {
  const { t, lang } = useLanguage();
  const { toast } = useToast();

  // Schedule mapping: dayOfWeek -> array of slots [{ startTime, endTime }]
  const [schedules, setSchedules] = useState({});
  const [blockedDateInput, setBlockedDateInput] = useState('');
  const [blockedDates, setBlockedDates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState(null);

  // Add Slot Modal State
  const [addSlotModalOpen, setAddSlotModalOpen] = useState(false);
  const [selectedDayForAdd, setSelectedDayForAdd] = useState(null);

  // Deletion Confirmation Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'slot' | 'blockedDate', dayIndex, slotIndex, dateStr, title }
  const [deleting, setDeleting] = useState(false);

  const schedulesRef = useRef(schedules);
  const blockedDatesRef = useRef(blockedDates);
  schedulesRef.current = schedules;
  blockedDatesRef.current = blockedDates;

  const fetchAvailability = async () => {
    try {
      const res = await axiosClient.get('/teachers/availability');
      const map = {};
      let blocked = [];

      (res.data || []).forEach((item) => {
        map[item.dayOfWeek] = item.slots || [];
        if (item.blockedDates && item.blockedDates.length > 0) {
          blocked = item.blockedDates.map((d) =>
            typeof d === 'string' ? d.split('T')[0] : new Date(d).toISOString().split('T')[0]
          );
        }
      });

      DAYS_OF_WEEK.forEach((d) => {
        if (!map[d.index]) map[d.index] = [];
      });

      setSchedules(map);
      setBlockedDates(Array.from(new Set(blocked)));
      setLastSavedTime(new Date().toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US'));
    } catch (err) {
      console.error('Failed to fetch availability:', err);
      toast.error('فشل جلب جدول الأوقات من قاعدة البيانات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailability();
  }, []);

  // Core Persistence Function: Sends changes directly to MongoDB
  const persistAvailability = async (targetSchedules, targetBlockedDates, successNotice = '') => {
    setSaving(true);
    try {
      const scheduleArray = DAYS_OF_WEEK.map((day) => ({
        dayOfWeek: day.index,
        slots: targetSchedules[day.index] || [],
      }));

      const res = await axiosClient.post('/teachers/availability', {
        schedules: scheduleArray,
        blockedDates: targetBlockedDates,
      });

      if (res.data) {
        const map = {};
        let blocked = [];
        (res.data || []).forEach((item) => {
          map[item.dayOfWeek] = item.slots || [];
          if (item.blockedDates && item.blockedDates.length > 0) {
            blocked = item.blockedDates.map((d) =>
              typeof d === 'string' ? d.split('T')[0] : new Date(d).toISOString().split('T')[0]
            );
          }
        });
        DAYS_OF_WEEK.forEach((d) => {
          if (!map[d.index]) map[d.index] = [];
        });
        setSchedules(map);
        setBlockedDates(Array.from(new Set(blocked)));
      }

      const nowTime = new Date().toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US');
      setLastSavedTime(nowTime);

      if (successNotice) {
        toast.success(successNotice);
      }
    } catch (err) {
      console.error('Failed to persist availability:', err);
      toast.error(err.message || 'فشل حفظ التعديلات في قاعدة البيانات');
    } finally {
      setSaving(false);
    }
  };

  // Open modal to add slot for specific day
  const handleOpenAddSlot = (day) => {
    setSelectedDayForAdd(day);
    setAddSlotModalOpen(true);
  };

  // Add slot from modal and persist
  const handleConfirmAddSlot = async ({ startTime, endTime, startDisplay, endDisplay }) => {
    if (!selectedDayForAdd) return;
    const dayIndex = selectedDayForAdd.index;
    const existing = schedules[dayIndex] || [];

    const newSlot = { startTime, endTime };
    const updatedDaySlots = [...existing, newSlot].sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );

    const updated = {
      ...schedules,
      [dayIndex]: updatedDaySlots,
    };

    setSchedules(updated);
    setAddSlotModalOpen(false);

    await persistAvailability(
      updated,
      blockedDates,
      `تمت إضافة موعد (${startDisplay} - ${endDisplay}) وحفظه في قاعدة البيانات بنجاح! ✓`
    );
  };

  // Trigger Deletion Modal for a Slot
  const triggerDeleteSlot = (dayIndex, slotIndex) => {
    const slot = (schedules[dayIndex] || [])[slotIndex];
    if (!slot) return;
    const dayName = DAYS_OF_WEEK[dayIndex]?.nameAr || 'اليوم';
    const range12h = formatSlotRange12Hour(slot.startTime, slot.endTime, 'ar');
    setDeleteTarget({
      type: 'slot',
      dayIndex,
      slotIndex,
      title: `فترة يوم ${dayName} (${range12h})`,
    });
    setDeleteModalOpen(true);
  };

  // Trigger Deletion Modal for a Blocked Date
  const triggerDeleteBlockedDate = (dateStr) => {
    setDeleteTarget({
      type: 'blockedDate',
      dateStr,
      title: `حجب تاريخ: ${dateStr}`,
    });
    setDeleteModalOpen(true);
  };

  // Execute Confirmed Deletion
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      if (deleteTarget.type === 'slot') {
        const { dayIndex, slotIndex } = deleteTarget;
        const daySlots = schedules[dayIndex] || [];
        const updatedDaySlots = daySlots.filter((_, i) => i !== slotIndex);
        const updated = {
          ...schedules,
          [dayIndex]: updatedDaySlots,
        };

        setSchedules(updated);
        await persistAvailability(updated, blockedDates, 'تم حذف الفترة بنجاح وحفظ التعديل في قاعدة البيانات ✓');
      } else if (deleteTarget.type === 'blockedDate') {
        const { dateStr } = deleteTarget;
        const updated = blockedDates.filter((d) => d !== dateStr);
        setBlockedDates(updated);
        await persistAvailability(schedules, updated, 'تم إزالة حجب التاريخ وحفظ التعديل في قاعدة البيانات ✓');
      }
      setDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      toast.error('فشل تنفيذ عملية الحذف');
    } finally {
      setDeleting(false);
    }
  };

  // Add blocked date and persist immediately
  const addBlockedDate = async () => {
    if (!blockedDateInput) return;
    if (blockedDates.includes(blockedDateInput)) {
      toast.warning('هذا التاريخ محجوب بالفعل مسبقاً');
      return;
    }

    const updated = [...blockedDates, blockedDateInput];
    setBlockedDates(updated);
    setBlockedDateInput('');
    await persistAvailability(schedules, updated, 'تم حجب التاريخ بنجاح وحفظه في قاعدة البيانات ✓');
  };

  // Manual explicit save button
  const handleManualSave = async () => {
    await persistAvailability(schedules, blockedDates, 'تم حفظ وتأكيد كافة الأوقات بنجاح في قاعدة البيانات!');
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[#999999] flex flex-col items-center gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-[#C8802E]" />
        <span>جاري تحميل جدول الأوقات من قاعدة البيانات...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#111111]">{t('availabilitySchedule')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            حدد مواعيدك الأسبوعية المتاحة (نظام 12 ساعة صباحاً / مساءً، ومدة الحصة 60 دقيقة). كل عملية إضافة أو حذف تحفظ فوراً في قاعدة البيانات.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleManualSave}
            disabled={saving}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'جاري الحفظ في DB...' : 'حفظ فوري للتغييرات'}</span>
          </button>
        </div>
      </div>

      {/* Weekly Schedule Cards (7 Days) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {DAYS_OF_WEEK.map((day) => {
          const slots = schedules[day.index] || [];
          return (
            <div
              key={day.index}
              className="bg-white rounded-2xl border border-[#E8E8E8] p-4 sm:p-5 shadow-sm space-y-3 transition hover:border-[#C8802E]/40"
            >
              <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-[#111111]">
                    {lang === 'ar' ? day.nameAr : day.nameEn}
                  </span>
                  <span className="text-[11px] font-bold text-[#999999]">
                    ({slots.length} {slots.length === 1 ? 'موعد' : 'مواعيد'})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenAddSlot(day)}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF3EA] text-[#C8802E] hover:bg-[#C8802E] hover:text-white text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
                  title="إضافة موعد محدد (12 ساعة)"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة موعد</span>
                </button>
              </div>

              {slots.length === 0 ? (
                <div className="py-4 text-center text-xs text-[#999999] bg-[#F7F7F7] rounded-xl border border-dashed border-[#E8E8E8]">
                  <span>لا توجد أوقات محددة (يوم غير متاح للحجز)</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {slots.map((slot, sIdx) => {
                    const rangeDisplay = formatSlotRange12Hour(slot.startTime, slot.endTime, 'ar');
                    return (
                      <div
                        key={sIdx}
                        className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8] flex items-center justify-between gap-3 text-xs hover:border-[#C8802E]/30 transition"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-white border border-[#E8E8E8] flex items-center justify-center text-[#C8802E] shadow-2xs">
                            <Clock className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <span className="font-bold text-[#111111] text-xs font-mono">
                              {rangeDisplay}
                            </span>
                            <span className="text-[10px] text-[#999999] block">
                              مدة الحصة: ساعة كاملة (60 دقيقة)
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => triggerDeleteSlot(day.index, sIdx)}
                          disabled={saving}
                          className="p-2 text-[#999999] hover:text-rose-600 hover:bg-rose-50 rounded-xl transition disabled:opacity-50 shrink-0"
                          title="حذف هذا الموعد"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Blocked Specific Dates */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-5 sm:p-6 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-[#111111] flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#C8802E]" />
          <span>حجب تواريخ محددة (إجازات ومناسبات خاصة)</span>
        </h3>
        <p className="text-xs text-[#999999]">
          التواريخ المحددة هنا لن تكون متاحة للحجز حتى لو كانت تقع ضمن أيام جدولك الأسبوعي.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 max-w-md">
          <input
            type="date"
            value={blockedDateInput}
            onChange={(e) => setBlockedDateInput(e.target.value)}
            className="flex-1 bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
          />
          <button
            type="button"
            onClick={addBlockedDate}
            disabled={saving || !blockedDateInput}
            className="px-4 py-2.5 bg-[#111111] hover:bg-black text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            إضافة للحجب
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {blockedDates.length === 0 ? (
            <span className="text-xs text-[#999999]">لا توجد تواريخ محجوبة حالياً.</span>
          ) : (
            blockedDates.map((dateStr) => (
              <span
                key={dateStr}
                className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-2"
              >
                <span>{dateStr}</span>
                <button
                  type="button"
                  onClick={() => triggerDeleteBlockedDate(dateStr)}
                  disabled={saving}
                  className="hover:text-rose-900 text-base leading-none font-bold"
                  title="إلغاء حجب هذا التاريخ"
                >
                  &times;
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* Floating Sticky Persistence Bar */}
      <div className="fixed bottom-20 md:bottom-4 left-4 right-4 sm:left-8 sm:right-auto sm:max-w-md z-40 bg-white/95 backdrop-blur-md border border-[#E8E8E8] shadow-xl rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-xs">
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#C8802E] shrink-0" />
              <span className="font-bold text-[#C8802E]">جاري المزامنة والحفظ في DB...</span>
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 text-[#34A853] shrink-0" />
              <div>
                <span className="font-bold text-[#111111] block">كافة التغييرات محفوظة في DB</span>
                {lastSavedTime && (
                  <span className="text-[10px] text-[#999999] block">آخر مزامنة: {lastSavedTime}</span>
                )}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleManualSave}
          disabled={saving}
          className="px-3 py-1.5 rounded-xl bg-[#FAF3EA] text-[#C8802E] hover:bg-[#C8802E] hover:text-white text-xs font-bold flex items-center gap-1.5 transition shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${saving ? 'animate-spin' : ''}`} />
          <span>مزامنة</span>
        </button>
      </div>

      {/* Add Slot Modal with 12-hour selection */}
      <AddSlotModal
        isOpen={addSlotModalOpen}
        onClose={() => {
          setAddSlotModalOpen(false);
          setSelectedDayForAdd(null);
        }}
        dayName={selectedDayForAdd ? (lang === 'ar' ? selectedDayForAdd.nameAr : selectedDayForAdd.nameEn) : ''}
        existingSlots={selectedDayForAdd ? schedules[selectedDayForAdd.index] || [] : []}
        onAddSlot={handleConfirmAddSlot}
      />

      {/* Confirmation Modal before Deletion (12-hour format strictly in itemTitle) */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title="تأكيد حذف الموعد"
        message="هل أنت متأكد من رغبتك في حذف هذا الموعد من جدول مواعيدك؟ سيتم حفظ التعديل فوراً في قاعدة البيانات ولن يعود مجدداً."
        itemTitle={deleteTarget?.title}
        confirmText="نعم، احذف الموعد"
        cancelText="إلغاء الأمر"
        loading={deleting}
        danger={true}
      />
    </div>
  );
};
