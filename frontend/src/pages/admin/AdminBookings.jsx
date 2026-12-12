import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { Calendar, Video, Clock, DollarSign, Search, Edit, Trash2 } from 'lucide-react';
import { formatSlotRange12Hour } from '../../utils/timeUtils.js';

export const AdminBookings = () => {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Edit Booking Modal (Full CRUD)
  const [editingBooking, setEditingBooking] = useState(null);
  const [editStatus, setEditStatus] = useState('confirmed');
  const [editStudentNotes, setEditStudentNotes] = useState('');
  const [editTeacherNotes, setEditTeacherNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const res = await axiosClient.get(`/admin/bookings${q}`);
      setBookings(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [statusFilter]);

  const handleOpenEdit = (b) => {
    setEditingBooking(b);
    setEditStatus(b.status);
    setEditStudentNotes(b.studentNotes || '');
    setEditTeacherNotes(b.teacherNotes || '');
  };

  const handleSaveBooking = async (e) => {
    e.preventDefault();
    if (!editingBooking) return;
    setSavingEdit(true);

    try {
      await axiosClient.put(`/admin/bookings/${editingBooking._id}`, {
        status: editStatus,
        studentNotes: editStudentNotes,
        teacherNotes: editTeacherNotes,
      });

      setEditingBooking(null);
      fetchBookings();
      toast.success('تم تحديث بيانات الحجز بنجاح! ✓');
    } catch (err) {
      toast.error(err.message || 'فشل تحديث الحجز');
    } finally {
      setSavingEdit(false);
    }
  };

  const triggerDeleteBooking = (b) => {
    setDeleteTarget({
      id: b._id,
      title: `حجز رقم: ${b.bookingReference} (المعلم: ${b.teacherId?.name} - الطالب: ${b.studentId?.name})`,
    });
    setDeleteModalOpen(true);
  };

  const handleConfirmDeleteBooking = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      await axiosClient.delete(`/admin/bookings/${deleteTarget.id}`);
      fetchBookings();
      toast.success('تم حذف الحجز بنجاح من قاعدة البيانات ✓');
      setDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'فشل حذف الحجز');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('allBookingsModule')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            سجل كافة الحجوزات، مواعيد الدروس والتحويلات المالية، وتعديل حالات الحجوزات (Full CRUD)
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-[#E8E8E8] rounded-xl py-2 px-4 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E] shadow-sm"
        >
          <option value="">جميع الحالات</option>
          <option value="confirmed">مؤكد</option>
          <option value="in_progress">جاري الآن</option>
          <option value="completed">مكتمل</option>
          <option value="cancelled">ملغي</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                <tr>
                  <th className="p-4">المرجع</th>
                  <th className="p-4">المعلم</th>
                  <th className="p-4">الطالب</th>
                  <th className="p-4">المادة</th>
                  <th className="p-4">التاريخ والوقت</th>
                  <th className="p-4">مدة الحصة</th>
                  <th className="p-4">السعر</th>
                  <th className="p-4">العمولة</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4 text-center">الإجراءات (CRUD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {bookings.map((b) => (
                  <tr key={b._id} className="hover:bg-[#F7F7F7]/60 transition">
                    <td className="p-4 font-mono font-bold text-[#111111]">
                      {b.bookingReference}
                    </td>
                    <td className="p-4 font-bold text-[#111111]">{b.teacherId?.name}</td>
                    <td className="p-4 font-semibold text-[#111111]">{b.studentId?.name}</td>
                    <td className="p-4 text-[#C8802E] font-semibold">{b.courseId?.name?.ar}</td>
                    <td className="p-4 text-[#111111]">
                      <div>{new Date(b.lessonDate).toLocaleDateString('ar-SA')}</div>
                      <div className="text-[#999999] font-mono">
                        {formatSlotRange12Hour(b.startTime, b.endTime, 'ar')}
                      </div>
                    </td>
                    <td className="p-4 font-bold text-[#111111]">
                      {b.durationMinutes || 60} دقيقة
                    </td>
                    <td className="p-4 font-black text-[#111111]">
                      {b.price} {b.currency}
                    </td>
                    <td className="p-4 font-bold text-[#C8802E]">
                      {b.platformCommissionAmount} {b.currency}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          b.status === 'completed'
                            ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                            : b.status === 'confirmed'
                            ? 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20'
                            : b.status === 'in_progress'
                            ? 'bg-[#FAF3EA] text-[#C8802E] font-bold'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {b.status === 'completed'
                          ? 'مكتمل'
                          : b.status === 'confirmed'
                          ? 'مؤكد'
                          : b.status === 'in_progress'
                          ? 'جاري الآن'
                          : 'ملغي'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(b)}
                          className="p-1.5 rounded-lg text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] transition border border-[#E8E8E8]"
                          title="تعديل الحجز"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => triggerDeleteBooking(b)}
                          className="p-1.5 rounded-lg text-[#999999] hover:text-rose-600 hover:bg-rose-50 transition border border-[#E8E8E8]"
                          title="حذف الحجز"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Booking Modal */}
      {editingBooking && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-[#111111]">
              تعديل الحجز ({editingBooking.bookingReference})
            </h3>
            <form onSubmit={handleSaveBooking} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#111111] font-bold mb-1">حالة الحجز</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                >
                  <option value="pending">قيد الانتظار</option>
                  <option value="confirmed">مؤكد</option>
                  <option value="in_progress">جاري الآن</option>
                  <option value="completed">مكتمل</option>
                  <option value="cancelled">ملغي</option>
                </select>
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">ملاحظات الطالب</label>
                <textarea
                  rows={2}
                  value={editStudentNotes}
                  onChange={(e) => setEditStudentNotes(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">ملاحظات المعلم / الإدارة</label>
                <textarea
                  rows={2}
                  value={editTeacherNotes}
                  onChange={(e) => setEditTeacherNotes(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 py-2.5 bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold rounded-xl shadow-sm transition"
                >
                  {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBooking(null)}
                  className="px-4 py-2.5 bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold rounded-xl transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Warning Deletion Modal */}
      <ConfirmModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDeleteBooking}
        title="تأكيد حذف الحجز نهائياً"
        message="هل أنت متأكد من رغبتك في حذف هذا الحجز نهائياً؟ هذا الإجراء سيحذف كافة بيانات الجلسة وسجلات الحضور التابعة له."
        itemTitle={deleteTarget?.title}
        confirmText="نعم، حذف الحجز"
        cancelText="إلغاء الأمر"
        loading={deleting}
        danger={true}
      />
    </div>
  );
};
