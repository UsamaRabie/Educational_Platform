import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import {
  Layers,
  BookOpen,
  Plus,
  Trash2,
  Edit2,
  CheckCircle,
  Search,
  Filter,
  Check,
  X,
  Sparkles,
} from 'lucide-react';

export const AdminStagesCourses = () => {
  const { t, lang } = useLanguage();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState('stages'); // 'stages' | 'courses' | 'grades'
  const [stages, setStages] = useState([]);
  const [grades, setGrades] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [filterStageId, setFilterStageId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, type, title }
  const [deleting, setDeleting] = useState(false);

  // Modal State (Create & Edit)
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // null when creating, item when editing

  // Form Fields
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [code, setCode] = useState('');
  const [selectedStageId, setSelectedStageId] = useState('');
  const [selectedGradeId, setSelectedGradeId] = useState('');
  const [order, setOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);
  const [formSubmitting, setFormSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [stRes, grRes, coRes] = await Promise.all([
        axiosClient.get('/education/stages'),
        axiosClient.get('/education/grades'),
        axiosClient.get('/education/courses'),
      ]);
      setStages(stRes.data || []);
      setGrades(grRes.data || []);
      setCourses(coRes.data || []);
      if (stRes.data?.length > 0 && !selectedStageId) {
        setSelectedStageId(stRes.data[0]._id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setNameAr('');
    setNameEn('');
    setCode('');
    setOrder(stages.length + 1);
    setIsActive(true);
    if (stages.length > 0) setSelectedStageId(stages[0]._id);
    setSelectedGradeId('');
    setShowModal(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setNameAr(item.name?.ar || '');
    setNameEn(item.name?.en || '');
    setCode(item.code || '');
    setOrder(item.order || 1);
    setIsActive(item.isActive !== undefined ? item.isActive : true);
    setSelectedStageId(item.stageId?._id || item.stageId || (stages[0]?._id || ''));
    setSelectedGradeId(item.gradeId?._id || item.gradeId || '');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormSubmitting(true);
    try {
      if (editingItem) {
        // UPDATE (PUT)
        if (activeTab === 'stages') {
          await axiosClient.put(`/education/stages/${editingItem._id}`, {
            name: { ar: nameAr, en: nameEn },
            code: code.toUpperCase(),
            order: Number(order),
            isActive,
          });
        } else if (activeTab === 'grades') {
          await axiosClient.put(`/education/grades/${editingItem._id}`, {
            stageId: selectedStageId,
            name: { ar: nameAr, en: nameEn },
            order: Number(order),
            isActive,
          });
        } else if (activeTab === 'courses') {
          await axiosClient.put(`/education/courses/${editingItem._id}`, {
            stageId: selectedStageId,
            gradeId: selectedGradeId || null,
            name: { ar: nameAr, en: nameEn },
            code: code.toUpperCase(),
            isActive,
          });
        }
      } else {
        // CREATE (POST)
        if (activeTab === 'stages') {
          await axiosClient.post('/education/stages', {
            name: { ar: nameAr, en: nameEn },
            code: code.toUpperCase(),
            order: Number(order),
            isActive,
          });
        } else if (activeTab === 'grades') {
          await axiosClient.post('/education/grades', {
            stageId: selectedStageId,
            name: { ar: nameAr, en: nameEn },
            order: Number(order),
            isActive,
          });
        } else if (activeTab === 'courses') {
          await axiosClient.post('/education/courses', {
            stageId: selectedStageId,
            gradeId: selectedGradeId || null,
            name: { ar: nameAr, en: nameEn },
            code: code.toUpperCase(),
            isActive,
          });
        }
      }

      setShowModal(false);
      setEditingItem(null);
      fetchData();
      toast.success(
        editingItem ? 'تم حفظ التعديل بنجاح في قاعدة البيانات ✓' : 'تمت الإضافة بنجاح إلى قاعدة البيانات ✓'
      );
    } catch (err) {
      toast.error(err.message || 'فشلت معالجة الطلب');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleActive = async (item, type) => {
    try {
      await axiosClient.put(`/education/${type}/${item._id}`, {
        isActive: !item.isActive,
      });
      fetchData();
      toast.info('تم تحديث حالة النشاط بنجاح');
    } catch (err) {
      toast.error(err.message || 'فشل تحديث الحالة');
    }
  };

  const triggerDelete = (item, type) => {
    const itemName = item.name?.ar || item.name?.en || item.name || 'العنصر';
    const typeLabel = type === 'stages' ? 'مرحلة تعليمية' : type === 'courses' ? 'مقرر دراسي' : 'صف دراسي';
    setDeleteTarget({
      id: item._id,
      type,
      title: `${typeLabel}: ${itemName}`,
    });
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axiosClient.delete(`/education/${deleteTarget.type}/${deleteTarget.id}`);
      fetchData();
      toast.success('تم حذف العنصر بنجاح من قاعدة البيانات ✓');
      setDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'فشل الحذف');
    } finally {
      setDeleting(false);
    }
  };

  // Filtered lists
  const displayedStages = stages.filter((st) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      st.name?.ar?.toLowerCase().includes(q) ||
      st.name?.en?.toLowerCase().includes(q) ||
      st.code?.toLowerCase().includes(q)
    );
  });

  const displayedCourses = courses.filter((co) => {
    if (filterStageId && String(co.stageId?._id || co.stageId) !== String(filterStageId)) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        co.name?.ar?.toLowerCase().includes(q) ||
        co.name?.en?.toLowerCase().includes(q) ||
        co.code?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const displayedGrades = grades.filter((gr) => {
    if (filterStageId && String(gr.stageId?._id || gr.stageId) !== String(filterStageId)) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        gr.name?.ar?.toLowerCase().includes(q) ||
        gr.name?.en?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const stageGradesForModal = grades.filter(
    (g) => String(g.stageId?._id || g.stageId) === String(selectedStageId)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">
            إدارة المراحل التعليمية والمناهج (تحكم كامل)
          </h1>
          <p className="text-xs text-[#999999] mt-0.5">
            التحكم الديناميكي الشامل: إضافة وتعديل وتفعيل وحذف المراحل والمقررات في المناهج السعودية مع التطبيق الفوري لدى جميع المعلمين والطلاب.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="px-4 py-2.5 bg-[#C8802E] hover:bg-[#B36E22] text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>
            {activeTab === 'stages'
              ? 'إضافة مرحلة تعليمية جديدة'
              : activeTab === 'courses'
              ? 'إضافة مادة / مقرر جديد'
              : 'إضافة صف دراسي جديد'}
          </span>
        </button>
      </div>

      {/* Tabs and Controls Bar */}
      <div className="p-3 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Tab Selector */}
        <div className="flex p-1 bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl font-bold self-start sm:self-auto">
          <button
            onClick={() => {
              setActiveTab('stages');
              setFilterStageId('');
              setSearchQuery('');
            }}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'stages' ? 'bg-[#C8802E] text-white shadow-sm' : 'text-[#111111] hover:text-[#C8802E]'
            }`}
          >
            المراحل التعليمية ({stages.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('courses');
              setFilterStageId('');
              setSearchQuery('');
            }}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'courses' ? 'bg-[#C8802E] text-white shadow-sm' : 'text-[#111111] hover:text-[#C8802E]'
            }`}
          >
            المقررات والمواد ({courses.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('grades');
              setFilterStageId('');
              setSearchQuery('');
            }}
            className={`px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'grades' ? 'bg-[#C8802E] text-white shadow-sm' : 'text-[#111111] hover:text-[#C8802E]'
            }`}
          >
            الصفوف الدراسية ({grades.length})
          </button>
        </div>

        {/* Search & Stage Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#999999] absolute top-2.5 right-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو الكود..."
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-1.5 pr-8 pl-3 font-semibold text-[#111111] placeholder-[#999999] focus:border-[#C8802E] focus:outline-none"
            />
          </div>

          {/* Stage Dropdown Filter (For Courses & Grades) */}
          {(activeTab === 'courses' || activeTab === 'grades') && (
            <select
              value={filterStageId}
              onChange={(e) => setFilterStageId(e.target.value)}
              className="bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-1.5 px-3 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
            >
              <option value="">جميع المراحل التعليمية</option>
              {stages.map((s) => (
                <option key={s._id} value={s._id}>
                  {lang === 'ar' ? s.name.ar : s.name.en}
                </option>
              ))}
            </select>
          )}

          {(filterStageId || searchQuery) && (
            <button
              onClick={() => {
                setFilterStageId('');
                setSearchQuery('');
              }}
              className="text-[#C8802E] font-bold text-xs hover:underline"
            >
              إعادة تعيين
            </button>
          )}
        </div>
      </div>

      {/* Tables Section */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">جاري تحميل البيانات الأكاديمية...</div>
        ) : (
          <>
            {/* 1. STAGES TAB */}
            {activeTab === 'stages' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                    <tr>
                      <th className="p-4">الترتيب</th>
                      <th className="p-4">اسم المرحلة (عربي)</th>
                      <th className="p-4">اسم المرحلة (إنجليزي)</th>
                      <th className="p-4">الرمز التعريفي</th>
                      <th className="p-4">عدد المواد</th>
                      <th className="p-4">الحالة</th>
                      <th className="p-4 text-center">الإجراءات (تعديل / حذف)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E8E8]">
                    {displayedStages.map((st) => {
                      const stageCoursesCount = courses.filter(
                        (c) => String(c.stageId?._id || c.stageId) === String(st._id)
                      ).length;
                      return (
                        <tr key={st._id} className="hover:bg-[#F7F7F7]/60 transition">
                          <td className="p-4 font-mono font-bold text-[#999999]">#{st.order}</td>
                          <td className="p-4 font-bold text-[#111111]">{st.name?.ar}</td>
                          <td className="p-4 text-[#999999]">{st.name?.en}</td>
                          <td className="p-4 font-mono text-[#C8802E] font-bold">{st.code}</td>
                          <td className="p-4 font-bold text-[#111111]">{stageCoursesCount} مادة</td>
                          <td className="p-4">
                            <button
                              onClick={() => handleToggleActive(st, 'stages')}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                                st.isActive
                                  ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                                  : 'bg-[#F7F7F7] text-[#999999] border border-[#E8E8E8]'
                              }`}
                            >
                              {st.isActive ? 'نشط' : 'معطل'}
                            </button>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleOpenEdit(st)}
                                className="p-1.5 text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] rounded-lg transition border border-[#E8E8E8]"
                                title="تعديل المرحلة"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => triggerDelete(st, 'stages')}
                                className="p-1.5 text-[#999999] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition border border-[#E8E8E8]"
                                title="حذف المرحلة"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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

            {/* 2. COURSES TAB */}
            {activeTab === 'courses' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                    <tr>
                      <th className="p-4">المادة الدراسية (عربي)</th>
                      <th className="p-4">المادة الدراسية (إنجليزي)</th>
                      <th className="p-4">المرحلة التابع لها</th>
                      <th className="p-4">الرمز (Code)</th>
                      <th className="p-4">الحالة</th>
                      <th className="p-4 text-center">الإجراءات (تعديل / حذف)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E8E8]">
                    {displayedCourses.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-[#999999]">
                          لا توجد مواد تطابق خيارات الفلترة أو البحث
                        </td>
                      </tr>
                    ) : (
                      displayedCourses.map((co) => (
                        <tr key={co._id} className="hover:bg-[#F7F7F7]/60 transition">
                          <td className="p-4 font-bold text-[#111111]">{co.name?.ar}</td>
                          <td className="p-4 text-[#999999]">{co.name?.en}</td>
                          <td className="p-4">
                            <span className="px-2 py-0.5 rounded-md bg-[#FAF3EA] text-[#C8802E] font-bold text-[11px] border border-[#C8802E]/20">
                              {co.stageId?.name?.ar || 'مرحلة تعليمية'}
                            </span>
                          </td>
                          <td className="p-4 font-mono font-bold text-[#999999]">{co.code || '-'}</td>
                          <td className="p-4">
                            <button
                              onClick={() => handleToggleActive(co, 'courses')}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                                co.isActive
                                  ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                                  : 'bg-[#F7F7F7] text-[#999999] border border-[#E8E8E8]'
                              }`}
                            >
                              {co.isActive ? 'نشط' : 'معطل'}
                            </button>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleOpenEdit(co)}
                                className="p-1.5 text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] rounded-lg transition border border-[#E8E8E8]"
                                title="تعديل المادة"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => triggerDelete(co, 'courses')}
                                className="p-1.5 text-[#999999] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition border border-[#E8E8E8]"
                                title="حذف المادة"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 3. GRADES TAB */}
            {activeTab === 'grades' && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                    <tr>
                      <th className="p-4">الترتيب</th>
                      <th className="p-4">المرحلة التابع لها</th>
                      <th className="p-4">الصف الدراسي (عربي)</th>
                      <th className="p-4">الصف الدراسي (إنجليزي)</th>
                      <th className="p-4">الحالة</th>
                      <th className="p-4 text-center">الإجراءات (تعديل / حذف)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E8E8]">
                    {displayedGrades.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-[#999999]">
                          لا توجد صفوف دراسية مسجلة حالياً
                        </td>
                      </tr>
                    ) : (
                      displayedGrades.map((gr) => (
                        <tr key={gr._id} className="hover:bg-[#F7F7F7]/60 transition">
                          <td className="p-4 font-mono font-bold text-[#999999]">#{gr.order || 1}</td>
                          <td className="p-4 font-bold text-[#C8802E]">
                            {gr.stageId?.name?.ar}
                          </td>
                          <td className="p-4 font-bold text-[#111111]">{gr.name?.ar}</td>
                          <td className="p-4 text-[#999999]">{gr.name?.en}</td>
                          <td className="p-4">
                            <button
                              onClick={() => handleToggleActive(gr, 'grades')}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                                gr.isActive
                                  ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                                  : 'bg-[#F7F7F7] text-[#999999] border border-[#E8E8E8]'
                              }`}
                            >
                              {gr.isActive ? 'نشط' : 'معطل'}
                            </button>
                          </td>
                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleOpenEdit(gr)}
                                className="p-1.5 text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] rounded-lg transition border border-[#E8E8E8]"
                                title="تعديل الصف"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => triggerDelete(gr, 'grades')}
                                className="p-1.5 text-[#999999] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition border border-[#E8E8E8]"
                                title="حذف الصف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add / Edit Modal (Full Dynamic Control) */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-[#E8E8E8] pb-3">
              <div>
                <span className="text-[11px] font-bold text-[#C8802E] uppercase">
                  {editingItem ? 'تعديل السجل' : 'إضافة جديدة'}
                </span>
                <h3 className="text-lg font-black text-[#111111]">
                  {editingItem
                    ? `تعديل ${activeTab === 'stages' ? 'المرحلة' : activeTab === 'courses' ? 'المادة' : 'الصف'}: ${nameAr}`
                    : `إضافة ${activeTab === 'stages' ? 'مرحلة تعليمية' : activeTab === 'courses' ? 'مقرر تعليمي' : 'صف دراسي'} جديد`}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-[#999999] hover:text-[#111111] text-xl font-light"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              {/* Stage Affiliation (For Courses & Grades) */}
              {(activeTab === 'grades' || activeTab === 'courses') && (
                <div>
                  <label className="block text-[#111111] font-bold mb-1">
                    المرحلة التعليمية التابع لها <span className="text-[#C8802E]">*</span>
                  </label>
                  <select
                    value={selectedStageId}
                    onChange={(e) => {
                      setSelectedStageId(e.target.value);
                      setSelectedGradeId('');
                    }}
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                  >
                    {stages.map((s) => (
                      <option key={s._id} value={s._id}>
                        {lang === 'ar' ? s.name.ar : s.name.en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Optional Grade Affiliation for Courses */}
              {activeTab === 'courses' && stageGradesForModal.length > 0 && (
                <div>
                  <label className="block text-[#111111] font-bold mb-1">الصف الدراسي (اختياري)</label>
                  <select
                    value={selectedGradeId}
                    onChange={(e) => setSelectedGradeId(e.target.value)}
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                  >
                    <option value="">عام لجميع صفوف هذه المرحلة</option>
                    {stageGradesForModal.map((g) => (
                      <option key={g._id} value={g._id}>
                        {lang === 'ar' ? g.name.ar : g.name.en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Arabic Name */}
              <div>
                <label className="block text-[#111111] font-bold mb-1">
                  الاسم بالعربية <span className="text-[#C8802E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  placeholder="مثال: رياضيات أول متوسط أو فيزياء مسارات"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              {/* English Name */}
              <div>
                <label className="block text-[#111111] font-bold mb-1">الاسم بالإنجليزية</label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="e.g. Mathematics 1st Intermediate"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              {/* Code & Order */}
              <div className="grid grid-cols-2 gap-3">
                {(activeTab === 'stages' || activeTab === 'courses') && (
                  <div>
                    <label className="block text-[#111111] font-bold mb-1">الرمز (Code)</label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="MATH-01"
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-mono font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none uppercase"
                    />
                  </div>
                )}

                {(activeTab === 'stages' || activeTab === 'grades') && (
                  <div>
                    <label className="block text-[#111111] font-bold mb-1">الترتيب</label>
                    <input
                      type="number"
                      min={1}
                      value={order}
                      onChange={(e) => setOrder(e.target.value)}
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-semibold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                    />
                  </div>
                )}

                {/* Status Toggle in Modal */}
                <div className="flex flex-col justify-end">
                  <label className="block text-[#111111] font-bold mb-1">الحالة</label>
                  <button
                    type="button"
                    onClick={() => setIsActive(!isActive)}
                    className={`py-2 px-3 rounded-xl font-bold transition flex items-center justify-center gap-1.5 border ${
                      isActive
                        ? 'bg-[#EAF7ED] text-[#34A853] border-[#34A853]/30'
                        : 'bg-[#F7F7F7] text-[#999999] border-[#E8E8E8]'
                    }`}
                  >
                    {isActive ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>{isActive ? 'نشط ومتاح' : 'معطل ومخفي'}</span>
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-3 border-t border-[#E8E8E8]">
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="flex-1 py-2.5 bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {formSubmitting
                    ? 'جاري الحفظ...'
                    : editingItem
                    ? 'حفظ التعديلات وتطبيقها فوراً'
                    : 'حفظ الإضافة الجديدة'}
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
        onConfirm={handleConfirmDelete}
        title="تأكيد حذف العنصر التعليمي"
        message="هل أنت متأكد من رغبتك في حذف هذا العنصر؟ سيؤثر الحذف فوراً على النظام في كافة حسابات الطلاب والمعلمين."
        itemTitle={deleteTarget?.title}
        confirmText="نعم، حذف نهائي"
        cancelText="إلغاء الأمر"
        loading={deleting}
        danger={true}
      />
    </div>
  );
};
