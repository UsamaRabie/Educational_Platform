import React, { useState } from 'react';
import { X, Clock, Plus, CheckCircle, AlertCircle } from 'lucide-react';
import { parse12HourTo24, addMinutesTo24Time, format12Hour } from '../../utils/timeUtils.js';

export const AddSlotModal = ({ isOpen, onClose, dayName, onAddSlot, existingSlots = [] }) => {
  const [hour, setHour] = useState(5);
  const [minute, setMinute] = useState('30');
  const [period, setPeriod] = useState('مساءً'); // 'صباحاً' or 'مساءً'
  const [error, setError] = useState('');

  if (!isOpen) return null;

  // Calculate live 24h & 12h times
  const startTime24 = parse12HourTo24(hour, minute, period);
  const endTime24 = addMinutesTo24Time(startTime24, 60);

  const startDisplay = format12Hour(startTime24, 'ar');
  const endDisplay = format12Hour(endTime24, 'ar');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Check if slot already exists on this day
    const conflict = existingSlots.some((s) => s.startTime === startTime24);
    if (conflict) {
      setError(`هذا الموعد (${startDisplay}) مضاف بالفعل في جدول هذا اليوم!`);
      return;
    }

    onAddSlot({
      startTime: startTime24,
      endTime: endTime24,
      startDisplay,
      endDisplay,
    });
  };

  const minutesOptions = ['00', '15', '30', '45'];
  const hoursOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in"
      dir="rtl"
    >
      <div className="bg-white rounded-3xl border border-[#E8E8E8] max-w-md w-full p-6 relative shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 left-5 p-2 rounded-xl text-[#999999] hover:bg-[#F7F7F7] hover:text-[#111111] transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div>
          <span className="text-[10px] font-bold text-[#C8802E] uppercase tracking-wider block">
            جدول المواعيد الأسبوعية
          </span>
          <h3 className="text-lg font-black text-[#111111] mt-0.5">
            إضافة موعد متاح - يوم {dayName}
          </h3>
          <p className="text-xs text-[#999999] mt-1">
            حدد وقت بدء الحصة بنظام 12 ساعة (صباحاً / مساءً). مدة الحصة محددة بساعة كاملة (60 دقيقة).
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Period Selection (AM / PM) */}
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1.5">
              الفترة (صباحاً / مساءً)
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8]">
              <button
                type="button"
                onClick={() => setPeriod('صباحاً')}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  period === 'صباحاً'
                    ? 'bg-[#C8802E] text-white shadow-sm'
                    : 'text-[#111111] hover:text-[#C8802E]'
                }`}
              >
                صباحاً (AM)
              </button>
              <button
                type="button"
                onClick={() => setPeriod('مساءً')}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  period === 'مساءً'
                    ? 'bg-[#C8802E] text-white shadow-sm'
                    : 'text-[#111111] hover:text-[#C8802E]'
                }`}
              >
                مساءً (PM)
              </button>
            </div>
          </div>

          {/* Hour Selection (1 to 12) */}
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1.5">
              الساعة (اختر من 1 إلى 12)
            </label>
            <div className="grid grid-cols-6 sm:grid-cols-6 gap-1.5">
              {hoursOptions.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHour(h)}
                  className={`py-2 rounded-xl text-xs font-black transition border ${
                    hour === h
                      ? 'bg-[#C8802E] border-[#C8802E] text-white shadow-sm'
                      : 'bg-[#F7F7F7] border-[#E8E8E8] text-[#111111] hover:border-[#C8802E]/40'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>

          {/* Minute Selection (00, 15, 30, 45) */}
          <div>
            <label className="block text-xs font-bold text-[#111111] mb-1.5">
              الدقيقة
            </label>
            <div className="grid grid-cols-4 gap-2">
              {minutesOptions.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinute(m)}
                  className={`py-2 rounded-xl text-xs font-bold transition border ${
                    minute === m
                      ? 'bg-[#111111] border-[#111111] text-white shadow-sm'
                      : 'bg-[#F7F7F7] border-[#E8E8E8] text-[#111111] hover:border-[#C8802E]/40'
                  }`}
                >
                  <span dir="ltr" className="inline-block">:{m}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Real-time Time Summary Card */}
          <div className="p-4 rounded-2xl bg-[#FAF3EA] border border-[#C8802E]/30 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#111111]">
              <span className="flex items-center gap-1.5 text-[#C8802E]">
                <Clock className="w-4 h-4" />
                <span>معاينة موعد الحصة:</span>
              </span>
              <span className="text-[11px] bg-white px-2 py-0.5 rounded-md border border-[#C8802E]/20 text-[#C8802E]">
                حصة ساعة (60 دقيقة)
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <span className="text-[10px] text-[#999999] block">تبدأ الساعة:</span>
                <span className="text-base font-black text-[#111111]">{startDisplay}</span>
              </div>
              <span className="text-sm font-bold text-[#999999]">←</span>
              <div>
                <span className="text-[10px] text-[#999999] block">تنتهي الساعة:</span>
                <span className="text-base font-black text-[#C8802E]">{endDisplay}</span>
              </div>
            </div>
          </div>

          {/* Submit Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 py-3 bg-[#C8802E] hover:bg-[#B36E22] text-white rounded-xl text-xs font-bold transition shadow-sm flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>تأكيد وإضافة الموعد للجدول</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] rounded-xl text-xs font-bold transition border border-[#E8E8E8]"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
