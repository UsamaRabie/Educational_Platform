import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import {
  Users,
  Search,
  UserCheck,
  UserX,
  Shield,
  Briefcase,
  User,
  Edit,
  Trash2,
  Plus,
} from 'lucide-react';

export const AdminUsers = () => {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Edit User Modal (Full CRUD)
  const [editingUser, setEditingUser] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('student');
  const [editStatus, setEditStatus] = useState('active');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.append('role', roleFilter);
      if (statusFilter) params.append('status', statusFilter);
      if (searchQuery) params.append('search', searchQuery);

      const res = await axiosClient.get(`/admin/users?${params.toString()}`);
      setUsers(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, statusFilter, searchQuery]);

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditPhone(user.phone || '');
    setEditRole(user.role);
    setEditStatus(user.status);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingEdit(true);

    try {
      await axiosClient.put(`/admin/users/${editingUser._id}`, {
        name: editName,
        email: editEmail,
        phone: editPhone,
        role: editRole,
        status: editStatus,
      });

      setEditingUser(null);
      fetchUsers();
      toast.success('تم تحديث وحفظ بيانات المستخدم بنجاح! ✓');
    } catch (err) {
      toast.error(err.message || 'فشل تحديث بيانات المستخدم');
    } finally {
      setSavingEdit(false);
    }
  };

  const triggerDeleteUser = (user) => {
    setDeleteTarget({
      id: user._id,
      title: `${user.name} (${user.email} - ${user.role})`,
    });
    setDeleteModalOpen(true);
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      await axiosClient.delete(`/admin/users/${deleteTarget.id}`);
      fetchUsers();
      toast.success('تم حذف المستخدم وملفاته المرتبطة بنجاح من قاعدة البيانات ✓');
      setDeleteModalOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'فشل حذف المستخدم');
    } finally {
      setDeleting(false);
    }
  };

  const toggleUserStatus = async (user) => {
    const newStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await axiosClient.put(`/admin/users/${user._id}/status`, { status: newStatus });
      fetchUsers();
      toast.info(newStatus === 'suspended' ? `تم تعليق حساب ${user.name}` : `تم تفعيل حساب ${user.name} بنجاح`);
    } catch (err) {
      toast.error(err.message || 'فشل تحديث حالة الحساب');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">{t('usersManagementModule')}</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          إدارة حسابات الطلاب والمعلمين والمشرفين، التعديل الكامل (Full CRUD)، تفعيل أو تعليق الحسابات وحذفها
        </p>
      </div>

      {/* Filters Bar */}
      <div className="p-4 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#999999] absolute top-3.5 right-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="البحث بالاسم أو البريد..."
            className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 pr-10 pl-4 text-xs text-[#111111] focus:outline-none focus:border-[#C8802E]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 px-4 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
        >
          <option value="">جميع الأدوار</option>
          <option value="student">طلاب</option>
          <option value="teacher">معلمون</option>
          <option value="admin">إدارة</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl py-2.5 px-4 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
        >
          <option value="">جميع الحالات</option>
          <option value="active">نشط</option>
          <option value="pending">معلق</option>
          <option value="suspended">موقوف</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                <tr>
                  <th className="p-4">المستخدم</th>
                  <th className="p-4">البريد الإلكتروني والجوال</th>
                  <th className="p-4">الدور</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4">تاريخ التسجيل</th>
                  <th className="p-4 text-center">الإجراءات (CRUD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-[#F7F7F7]/60 transition">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] overflow-hidden shrink-0 flex items-center justify-center font-bold text-[#C8802E] border border-[#E8E8E8]">
                          {u.avatar ? (
                            <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                          ) : (
                            u.name.charAt(0)
                          )}
                        </div>
                        <span className="font-bold text-[#111111]">{u.name}</span>
                      </div>
                    </td>
                    <td className="p-4 text-[#111111]">
                      <div>{u.email}</div>
                      <div className="text-[#999999] font-mono">{u.phone || '-'}</div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          u.role === 'admin'
                            ? 'bg-[#111111] text-white'
                            : u.role === 'teacher'
                            ? 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20'
                            : 'bg-[#F7F7F7] text-[#111111] border border-[#E8E8E8]'
                        }`}
                      >
                        {u.role === 'admin' ? 'مدير' : u.role === 'teacher' ? 'معلم' : 'طالب'}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          u.status === 'active'
                            ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                            : u.status === 'pending'
                            ? 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {u.status === 'active' ? 'نشط' : u.status === 'pending' ? 'قيد الانتظار' : 'معلق'}
                      </span>
                    </td>
                    <td className="p-4 text-[#999999]">
                      {new Date(u.createdAt).toLocaleDateString('ar-SA')}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(u)}
                          className="p-1.5 rounded-lg text-[#111111] hover:text-[#C8802E] hover:bg-[#FAF3EA] transition border border-[#E8E8E8]"
                          title="تعديل المستخدم"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        {u.role !== 'admin' && (
                          <>
                            <button
                              onClick={() => toggleUserStatus(u)}
                              className={`px-2.5 py-1 rounded-lg font-bold text-[10px] transition border ${
                                u.status === 'active'
                                  ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200'
                                  : 'bg-[#EAF7ED] text-[#34A853] hover:bg-[#d6f0dc] border-[#34A853]/20'
                              }`}
                            >
                              {u.status === 'active' ? 'تعليق' : 'تفعيل'}
                            </button>
                            <button
                              onClick={() => triggerDeleteUser(u)}
                              className="p-1.5 rounded-lg text-[#999999] hover:text-rose-600 hover:bg-rose-50 transition border border-[#E8E8E8]"
                              title="حذف المستخدم نهائياً"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-[#111111]">تعديل بيانات المستخدم</h3>
            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#111111] font-bold mb-1">الاسم الكامل</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">رقم الجوال</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#111111] font-bold mb-1">الدور</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                  >
                    <option value="student">طالب</option>
                    <option value="teacher">معلم</option>
                    <option value="admin">مدير</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#111111] font-bold mb-1">الحالة</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                  >
                    <option value="active">نشط</option>
                    <option value="pending">معلق</option>
                    <option value="suspended">موقوف</option>
                  </select>
                </div>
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
                  onClick={() => setEditingUser(null)}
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
        onConfirm={handleConfirmDeleteUser}
        title="تأكيد حذف المستخدم نهائياً"
        message="هل أنت متأكد من رغبتك في حذف هذا المستخدم؟ سيتم حذف كافة سجلاته وملفاته التابعة نهائياً من قاعدة البيانات ولا يمكن التراجع."
        itemTitle={deleteTarget?.title}
        confirmText="نعم، حذف المستخدم"
        cancelText="إلغاء الأمر"
        loading={deleting}
        danger={true}
      />
    </div>
  );
};
