import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import {
  UserCheck,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  FileText,
  AlertCircle,
  Edit,
  Save,
  Download,
  ExternalLink,
} from 'lucide-react';

export const AdminTeacherApprovals = () => {
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const [applications, setApplications] = useState([]);
  const [filterStatus, setFilterStatus] = useState('pending'); // 'pending' | 'approved' | 'rejected'
  const [loading, setLoading] = useState(true);

  // Review Modal
  const [activeApp, setActiveApp] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Admin Edit Teacher Modal (Full CRUD)
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [editQuadrupleName, setEditQuadrupleName] = useState('');
  const [editGraduationYear, setEditGraduationYear] = useState('');
  const [editBio, setEditBio] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get(`/admin/teacher-applications?status=${filterStatus}`);
      setApplications(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [filterStatus]);

  const handleReview = async (status) => {
    if (!activeApp) return;

    if (status === 'rejected' && !rejectionReason.trim()) {
      alert('يرجى تحديد سبب الرفض لتوضيحه للمعلم');
      return;
    }

    setActionLoading(true);
    try {
      await axiosClient.put(`/admin/teacher-applications/${activeApp._id}/review`, {
        status,
        rejectionReason,
        adminNotes,
      });

      setActiveApp(null);
      setRejectionReason('');
      setAdminNotes('');
      fetchApplications();
      toast.success(
        status === 'approved'
          ? 'تم اعتماد المعلم بنجاح وأصبح متاحاً للطلاب فوراً! 🎉'
          : 'تم تسجيل رفض الطلب وإشعار المعلم بالأسباب'
      );
    } catch (err) {
      toast.error(err.message || 'فشلت معالجة الطلب');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEdit = (app) => {
    setEditingTeacher(app);
    setEditQuadrupleName(app.quadrupleName || app.userId?.name || '');
    setEditGraduationYear(app.graduationYear || '');
    setEditBio(app.bio || '');
  };

  const handleSaveTeacherEdit = async (e) => {
    e.preventDefault();
    if (!editingTeacher) return;
    setSavingEdit(true);

    try {
      await axiosClient.put(`/teachers/${editingTeacher.userId?._id || editingTeacher.userId}/admin-update`, {
        quadrupleName: editQuadrupleName,
        graduationYear: Number(editGraduationYear),
        bio: editBio,
      });

      toast.success('تم تحديث بيانات المعلم بنجاح بواسطة الإدارة! ✓');
      setEditingTeacher(null);
      fetchApplications();
    } catch (err) {
      toast.error(err.message || 'فشل تحديث بيانات المعلم');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('teacherApprovalModule')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            مراجعة وتدقيق طلبات انضمام المعلمين الجدد، فحص المؤهلات، التحقق من اكتمال البيانات والاعتماد
          </p>
        </div>

        {/* Status Filter */}
        <div className="flex p-1 bg-white border border-[#E8E8E8] rounded-xl shadow-sm text-xs font-bold">
          {['pending', 'approved', 'rejected'].map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-4 py-2 rounded-lg transition ${
                filterStatus === s
                  ? 'bg-[#C8802E] text-white shadow-sm'
                  : 'text-[#111111] hover:text-[#C8802E]'
              }`}
            >
              {s === 'pending'
                ? 'طلبات معلقة'
                : s === 'approved'
                ? 'معتمدة ومقبولة'
                : 'طلبات مرفوضة'}
            </button>
          ))}
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : applications.length === 0 ? (
          <div className="p-12 text-center text-[#999999] text-xs">
            لا توجد طلبات في هذه الحالة حالياً
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                <tr>
                  <th className="p-4">المعلم (الاسم رباعي)</th>
                  <th className="p-4">البريد الإلكتروني</th>
                  <th className="p-4">سنة التخرج</th>
                  <th className="p-4">اكتمال البيانات</th>
                  <th className="p-4">المواد المسجلة</th>
                  <th className="p-4">تاريخ التقديم</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {applications.map((app) => (
                  <tr key={app._id} className="hover:bg-[#F7F7F7]/60 transition">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] overflow-hidden shrink-0 flex items-center justify-center font-bold text-[#C8802E] border border-[#E8E8E8]">
                          {app.userId?.avatar ? (
                            <img
                              src={app.userId.avatar}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            app.userId?.name?.charAt(0) || 'م'
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-[#111111]">
                            {app.quadrupleName || app.userId?.name}
                          </div>
                          <div className="text-[10px] text-[#999999]">
                            {app.skills?.length > 0 ? `${app.skills.length} مهارات مسجلة` : 'لا توجد مهارات'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-[#111111] font-mono">
                      {app.userId?.email}
                    </td>
                    <td className="p-4 font-bold text-[#111111]">
                      {app.graduationYear || '-'}
                    </td>
                    <td className="p-4">
                      {app.isProfileComplete ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20">
                          <CheckCircle className="w-3 h-3" />
                          <span>مكتملة البيانات</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20">
                          <AlertCircle className="w-3 h-3" />
                          <span>غير مكتملة</span>
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className="font-bold text-[#111111]">
                        {app.courses?.length || 0} مادة
                      </span>
                    </td>
                    <td className="p-4 text-[#999999]">
                      {new Date(app.createdAt).toLocaleDateString('ar-SA')}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          app.status === 'approved'
                            ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                            : app.status === 'pending'
                            ? 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {app.status === 'approved'
                          ? 'معتمد'
                          : app.status === 'pending'
                          ? 'قيد المراجعة'
                          : 'مرفوض'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setActiveApp(app)}
                          className="px-3 py-1.5 rounded-lg bg-[#FAF3EA] text-[#C8802E] hover:bg-[#C8802E] hover:text-white font-bold transition flex items-center gap-1 text-[11px]"
                          title="فحص الوثائق واتخاذ القرار"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>فحص واعتماد</span>
                        </button>
                        <button
                          onClick={() => handleOpenEdit(app)}
                          className="p-1.5 rounded-lg bg-[#F7F7F7] text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] transition border border-[#E8E8E8]"
                          title="تعديل بيانات المعلم (Full CRUD)"
                        >
                          <Edit className="w-3.5 h-3.5" />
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

      {/* Review & Decision Modal */}
      {activeApp && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-xl w-full p-6 shadow-xl space-y-4 my-8">
            <div className="flex items-start justify-between border-b border-[#E8E8E8] pb-3">
              <div>
                <span className="text-[10px] font-bold text-[#C8802E] uppercase">
                  مراجعة طلب اعتماد المعلم
                </span>
                <h3 className="text-lg font-black text-[#111111]">
                  {activeApp.quadrupleName || activeApp.userId?.name}
                </h3>
                <p className="text-xs text-[#999999]">{activeApp.userId?.email}</p>
              </div>
              <button
                onClick={() => setActiveApp(null)}
                className="text-[#999999] hover:text-[#111111] text-2xl font-light"
              >
                &times;
              </button>
            </div>

            {/* Profile Completeness Status */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7F7F7] border border-[#E8E8E8]">
              <span className="font-bold text-xs text-[#111111]">حالة اكتمال البيانات:</span>
              {activeApp.isProfileComplete ? (
                <span className="px-3 py-1 rounded-full text-xs font-black bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20">
                  مكتملة ومستوفية للشروط ✅
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-black bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20">
                  غير مكتملة (تتطلب استكمال الوثائق) ⚠️
                </span>
              )}
            </div>

            {/* Detailed Application Fields */}
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8]">
                  <span className="text-[#999999] block font-semibold">تاريخ الميلاد:</span>
                  <span className="font-bold text-[#111111]">
                    {activeApp.dateOfBirth
                      ? new Date(activeApp.dateOfBirth).toLocaleDateString('ar-SA')
                      : 'غير محدد'}
                  </span>
                </div>
                <div className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8]">
                  <span className="text-[#999999] block font-semibold">سنة التخرج:</span>
                  <span className="font-bold text-[#111111]">
                    {activeApp.graduationYear || 'غير محدد'}
                  </span>
                </div>
              </div>

              {/* Uploaded Files Section */}
              <div className="space-y-2">
                <span className="font-bold text-[#111111] block">الوثائق والشهادات المرفوعة:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* University Degree File */}
                  <div className="p-3 rounded-xl border border-[#E8E8E8] bg-white flex items-center justify-between">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-4 h-4 text-[#C8802E] shrink-0" />
                      <span className="truncate font-semibold text-[#111111]">
                        {activeApp.universityDegreeFile?.title || 'وثيقة شهادة الجامعة'}
                      </span>
                    </div>
                    {activeApp.universityDegreeFile?.url ? (
                      <a
                        href={activeApp.universityDegreeFile.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#FAF3EA] text-[#C8802E] font-bold hover:bg-[#C8802E] hover:text-white transition flex items-center gap-1 shrink-0"
                      >
                        <span>معاينة</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[#999999] text-[11px]">غير مرفقة</span>
                    )}
                  </div>

                  {/* Courses File */}
                  <div className="p-3 rounded-xl border border-[#E8E8E8] bg-white flex items-center justify-between">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-4 h-4 text-[#C8802E] shrink-0" />
                      <span className="truncate font-semibold text-[#111111]">
                        {activeApp.coursesCertificatesFile?.title || 'شهادات الدورات'}
                      </span>
                    </div>
                    {activeApp.coursesCertificatesFile?.url ? (
                      <a
                        href={activeApp.coursesCertificatesFile.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#FAF3EA] text-[#C8802E] font-bold hover:bg-[#C8802E] hover:text-white transition flex items-center gap-1 shrink-0"
                      >
                        <span>معاينة</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[#999999] text-[11px]">غير مرفقة</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div>
                <span className="font-bold text-[#111111] block mb-1">المهارات المسجلة:</span>
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8]">
                  {activeApp.skills?.length > 0 ? (
                    activeApp.skills.map((s, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 bg-white border border-[#E8E8E8] rounded-lg text-[#111111] font-semibold text-[11px]"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-[#999999]">لا توجد مهارات مسجلة</span>
                  )}
                </div>
              </div>

              {/* Courses Registered */}
              <div>
                <span className="font-bold text-[#111111] block mb-1">المواد والمناهج المسجلة:</span>
                <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1 p-2 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8]">
                  {activeApp.courses?.length > 0 ? (
                    activeApp.courses.map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20 rounded-md text-[11px] font-bold"
                      >
                        {c.name?.ar || c}
                      </span>
                    ))
                  ) : (
                    <span className="text-[#999999] text-[11px]">لم يتم تحديد مواد بعد</span>
                  )}
                </div>
              </div>

              {activeApp.status === 'pending' && (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-[#111111] font-bold mb-1">
                      سبب الرفض (في حال رفض الطلب):
                    </label>
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="مثال: يرجى تزويدنا بصورة واضحة لوثيقة شهادة التخرج"
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs text-[#111111] focus:outline-none focus:border-[#C8802E]"
                    />
                  </div>

                  <div>
                    <label className="block text-[#111111] font-bold mb-1">
                      ملاحظات إدارية داخلية (اختياري):
                    </label>
                    <input
                      type="text"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="ملاحظات للاستخدام الإداري الداخلي..."
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs text-[#111111] focus:outline-none focus:border-[#C8802E]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-3 border-t border-[#E8E8E8]">
              {activeApp.status === 'pending' ? (
                <>
                  <button
                    onClick={() => handleReview('approved')}
                    disabled={actionLoading}
                    className="flex-1 py-3 rounded-xl bg-[#34A853] hover:bg-[#2d9248] text-white font-black text-xs shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>اعتماد المعلم وتفعيل حسابه</span>
                  </button>
                  <button
                    onClick={() => handleReview('rejected')}
                    disabled={actionLoading}
                    className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رفض الطلب</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setActiveApp(null)}
                  className="w-full py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold text-xs"
                >
                  إغلاق
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Teacher Modal (Full CRUD) */}
      {editingTeacher && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-[#111111]">تعديل بيانات المعلم (إدارة)</h3>
            <form onSubmit={handleSaveTeacherEdit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#111111] font-bold mb-1">الاسم رباعي</label>
                <input
                  type="text"
                  required
                  value={editQuadrupleName}
                  onChange={(e) => setEditQuadrupleName(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">سنة التخرج</label>
                <input
                  type="number"
                  value={editGraduationYear}
                  onChange={(e) => setEditGraduationYear(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">النبذة التعريفية</label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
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
                  onClick={() => setEditingTeacher(null)}
                  className="px-4 py-2.5 bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold rounded-xl transition"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
