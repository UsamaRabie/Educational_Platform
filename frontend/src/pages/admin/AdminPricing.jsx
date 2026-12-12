import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import {
  DollarSign,
  Plus,
  Trash2,
  Edit,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
  ShieldAlert,
  Clock,
} from 'lucide-react';

export const AdminPricing = () => {
  const { t, lang } = useLanguage();
  const { toast } = useToast();

  const [rules, setRules] = useState([]);
  const [stages, setStages] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Table Filters
  const [filterStageId, setFilterStageId] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');

  // New Rule Form
  const [showModal, setShowModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);

  // Deletion Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [stageId, setStageId] = useState('');
  const [courseId, setCourseId] = useState('');
  const durationMinutes = 60; // Fixed 1-hour session
  const [price, setPrice] = useState(150);
  const [notes, setNotes] = useState('');

  const fetchPricingRules = async () => {
    setLoading(true);
    try {
      const [rulesRes, stagesRes, coursesRes] = await Promise.all([
        axiosClient.get('/pricing'),
        axiosClient.get('/education/stages?activeOnly=true'),
        axiosClient.get('/education/courses?activeOnly=true'),
      ]);
      setRules(rulesRes.data || []);
      setStages(stagesRes.data || []);
      setCourses(coursesRes.data || []);
      if (stagesRes.data?.length > 0 && !stageId) {
        setStageId(stagesRes.data[0]._id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPricingRules();
  }, []);

  const handleOpenCreate = () => {
    setEditingRule(null);
    setPrice(150);
    setNotes('');
    if (stages.length > 0) setStageId(stages[0]._id);
    setCourseId('');
    setShowModal(true);
  };

  const handleOpenEdit = (rule) => {
    setEditingRule(rule);
    setStageId(rule.stageId?._id || rule.stageId);
    setCourseId(rule.courseId?._id || rule.courseId || '');
    setPrice(rule.price);
    setNotes(rule.notes || '');
    setShowModal(true);
  };

  const handleSubmitRule = async (e) => {
    e.preventDefault();
    try {
      if (editingRule) {
        await axiosClient.put(`/pricing/${editingRule._id}`, {
          stageId,
          courseId: courseId || null,
          durationMinutes: 60,
          price: Number(price),
          notes,
        });
        toast.success('تم تحديث وحفظ قاعدة التسعير بنجاح! ✓');
      } else {
        await axiosClient.post('/pricing', {
          stageId,
          courseId: courseId || null,
          durationMinutes: 60,
          price: Number(price),
          currency: 'SAR',
          notes,
        });
        toast.success('تمت إضافة قاعدة التسعير الجديدة بنجاح! ✓');
      }

      setShowModal(false);
      setEditingRule(null);
      fetchPricingRules();
    } catch (err) {
      toast.error(err.message || 'فشلت معالجة قاعدة التسعير');
    }
  };

  const handleToggleActive = async (rule) => {
    try {
      await axiosClient.put(`/pricing/${rule._id}`, {
        isActive: !rule.isActive,
      });
      fetchPricingRules();
      toast.info('تم تحديث حالة تفعيل قاعدة التسعير بنجاح');
    } catch (err) {
      toast.error(err.message || 'فشل تحديث الحالة');
    }
  };

  const triggerDeleteRule = (rule) => {
    const stageName = rule.stageId?.name?.ar || 'المرحلة';
    const courseName = rule.courseId?.name?.ar || 'جميع مواد المرحلة';
    setDeleteTarget({
      id: rule._id,
      title: `${stageName} - ${courseName} (${rule.price} SAR / ساعة)`,
    });
    setDeleteModalOpen(true);
  };

  const handleConfirmDeleteRule = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/pricing/${deleteTarget.id}`);
      fetchPricingRules();
      toast.success('تم حذف قاعدة التسعير بنجاح من قاعدة البيانات ✓');
      setDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'فشل حذف القاعدة');
    } finally {
      setDeleting(false);
    }
  };

  // Modal stage-filtered courses
  const modalCourses = stageId
    ? courses.filter((c) => String(c.stageId?._id || c.stageId) === String(stageId))
    : courses;

  // Table filter stage-filtered courses
  const tableFilterCourses = filterStageId
    ? courses.filter((c) => String(c.stageId?._id || c.stageId) === String(filterStageId))
    : courses;

  // Filtered pricing rules for table
  const displayedRules = rules.filter((r) => {
    if (filterStageId && String(r.stageId?._id || r.stageId) !== String(filterStageId)) return false;
    if (filterCourseId && String(r.courseId?._id || r.courseId) !== String(filterCourseId)) return false;
    return true;
  });

  const handleStageChangeInModal = (newStageId) => {
    setStageId(newStageId);
    if (courseId) {
      const stillBelongs = courses.some(
        (c) =>
          String(c._id) === String(courseId) &&
          String(c.stageId?._id || c.stageId) === String(newStageId)
      );
      if (!stillBelongs) setCourseId('');
    }
  };

  const handleFilterStageChange = (newStageId) => {
    setFilterStageId(newStageId);
    if (filterCourseId) {
      const stillBelongs = courses.some(
        (c) =>
          String(c._id) === String(filterCourseId) &&
          String(c.stageId?._id || c.stageId) === String(newStageId)
      );
      if (!stillBelongs) setFilterCourseId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('pricingRulesModule')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            التحكم المركزي بأسعار الحصص الخصوصية (مدة الحصة ساعة كاملة / 60 دقيقة) وتحديد عوائد المعلم وعمولة المنصة
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="px-4 py-2 bg-[#C8802E] hover:bg-[#B36E22] text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة تسعيرة حصة جديدة</span>
        </button>
      </div>

      {/* Rules Filter Bar */}
      <div className="p-3.5 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-[#111111]">
          <span className="text-[#C8802E] font-black">فلترة القواعد:</span>
        </div>

        <select
          value={filterStageId}
          onChange={(e) => handleFilterStageChange(e.target.value)}
          className="bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2 px-3 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
        >
          <option value="">جميع المراحل التعليمية ({stages.length})</option>
          {stages.map((s) => (
            <option key={s._id} value={s._id}>
              {lang === 'ar' ? s.name.ar : s.name.en}
            </option>
          ))}
        </select>

        <select
          value={filterCourseId}
          onChange={(e) => setFilterCourseId(e.target.value)}
          disabled={filterStageId && tableFilterCourses.length === 0}
          className="bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2 px-3 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none disabled:opacity-50"
        >
          <option value="">
            {filterStageId
              ? tableFilterCourses.length > 0
                ? `جميع مواد هذه المرحلة (${tableFilterCourses.length} مادة)`
                : 'لا توجد مواد لهذه المرحلة'
              : 'جميع المواد والمقررات'}
          </option>
          {tableFilterCourses.map((c) => (
            <option key={c._id} value={c._id}>
              {lang === 'ar' ? c.name.ar : c.name.en}
            </option>
          ))}
        </select>

        {(filterStageId || filterCourseId) && (
          <button
            onClick={() => {
              setFilterStageId('');
              setFilterCourseId('');
            }}
            className="text-[#C8802E] font-bold text-xs hover:underline mr-auto"
          >
            إعادة تعيين
          </button>
        )}
      </div>

      {/* Rules Table */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : displayedRules.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#999999] space-y-1">
            <p className="font-bold text-[#111111]">لا توجد قواعد تسعير تطابق الفلاتر المختارة</p>
            <p className="text-[11px]">يمكنك إضافة تسعيرة جديدة لهذه المرحلة أو المادة بالضغط على "إضافة تسعيرة حصة جديدة"</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                <tr>
                  <th className="p-4">المرحلة التعليمية</th>
                  <th className="p-4">المادة / المقرر</th>
                  <th className="p-4">مدة الحصة</th>
                  <th className="p-4">سعر الحصة (SAR)</th>
                  <th className="p-4">صافي ربح المعلم (80%)</th>
                  <th className="p-4">عمولة المنصة (20%)</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4 text-center">الإجراءات (CRUD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {displayedRules.map((rule) => {
                  const teacherEarning = (rule.price * 0.8).toFixed(1);
                  const commission = (rule.price * 0.2).toFixed(1);
                  return (
                    <tr key={rule._id} className="hover:bg-[#F7F7F7]/60 transition">
                      <td className="p-4 font-bold text-[#111111]">
                        {lang === 'ar' ? rule.stageId?.name?.ar : rule.stageId?.name?.en}
                      </td>
                      <td className="p-4 text-[#111111] font-semibold">
                        {rule.courseId
                          ? lang === 'ar'
                            ? rule.courseId.name?.ar
                            : rule.courseId.name?.en
                          : 'عام لجميع مواد المرحلة'}
                      </td>
                      <td className="p-4 font-bold text-[#111111]">
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20 text-[11px]">
                          حصة واحدة (ساعة)
                        </span>
                      </td>
                      <td className="p-4 font-black text-[#111111] text-sm">
                        {rule.price} {rule.currency}
                      </td>
                      <td className="p-4 font-bold text-[#C8802E]">{teacherEarning} ر.س</td>
                      <td className="p-4 font-bold text-[#999999]">{commission} ر.س</td>
                      <td className="p-4">
                        <button
                          onClick={() => handleToggleActive(rule)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            rule.isActive
                              ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                              : 'bg-[#F7F7F7] text-[#999999] border border-[#E8E8E8]'
                          }`}
                        >
                          {rule.isActive ? 'مفعل' : 'معطل'}
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(rule)}
                            className="p-1.5 text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] rounded-lg transition border border-[#E8E8E8]"
                            title="تعديل التسعيرة"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => triggerDeleteRule(rule)}
                            className="p-1.5 text-[#999999] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition border border-[#E8E8E8]"
                            title="حذف التسعيرة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-[#111111]">
              {editingRule ? 'تعديل قاعدة التسعير' : 'إضافة قاعدة تسعير مركزية'}
            </h3>

            <form onSubmit={handleSubmitRule} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#111111] font-bold mb-1">المرحلة التعليمية</label>
                <select
                  value={stageId}
                  onChange={(e) => handleStageChangeInModal(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                >
                  {stages.map((s) => (
                    <option key={s._id} value={s._id}>
                      {lang === 'ar' ? s.name.ar : s.name.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">
                  المادة المحددة (أو اتركها عامة لجميع مواد المرحلة)
                </label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                >
                  <option value="">
                    {modalCourses.length > 0
                      ? 'عام لجميع مواد هذه المرحلة'
                      : 'لا توجد مواد مسجلة لهذه المرحلة (عام)'}
                  </option>
                  {modalCourses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {lang === 'ar' ? c.name.ar : c.name.en}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fixed 1 Hour Notice */}
              <div className="p-3 bg-[#FAF3EA] rounded-xl border border-[#C8802E]/20 flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-[#C8802E]">
                  <Clock className="w-4 h-4 text-[#C8802E]" />
                  <span>مدة الحصة: ساعة كاملة (60 دقيقة)</span>
                </div>
                <span className="text-[10px] bg-white px-2 py-0.5 rounded font-bold text-[#C8802E] border border-[#C8802E]/20">ثابت</span>
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">سعر الحصة (ر.س)</label>
                <input
                  type="number"
                  required
                  min={10}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-black text-sm text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">ملاحظات توضيحية</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: تسعيرة مادة الرياضيات للمرحلة الثانوية"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold rounded-xl shadow-sm transition"
                >
                  {editingRule ? 'حفظ التعديلات' : 'حفظ التسعيرة'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold rounded-xl transition"
                >
                  {t('cancel')}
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
        onConfirm={handleConfirmDeleteRule}
        title="تأكيد حذف قاعدة التسعير"
        message="هل أنت متأكد من رغبتك في حذف قاعدة التسعير هذه؟ سيؤثر الحذف فوراً على حساب أسعار الدروس في المنصة."
        itemTitle={deleteTarget?.title}
        confirmText="نعم، احذف التسعيرة"
        cancelText="إلغاء الأمر"
        loading={deleting}
        danger={true}
      />
    </div>
  );
};
