import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  GraduationCap,
  Layers,
  BookOpen,
  DollarSign,
  Calendar,
  Video,
  Wallet,
  Settings,
  ShieldCheck,
  Star,
  Clock,
  CheckSquare,
} from 'lucide-react';

export const Sidebar = () => {
  const { user } = useAuth();
  const { t } = useLanguage();

  if (!user) return null;

  const role = user.role;

  // Navigation Items per Role
  const adminNav = [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: t('overview') },
    { to: '/admin/teacher-approvals', icon: UserCheck, label: t('teacherApprovalModule') },
    { to: '/admin/users', icon: Users, label: t('usersManagementModule') },
    { to: '/admin/stages-courses', icon: Layers, label: t('educationalStagesModule') },
    { to: '/admin/pricing', icon: DollarSign, label: t('pricingRulesModule') },
    { to: '/admin/bookings', icon: Calendar, label: t('allBookingsModule') },
    { to: '/admin/live-monitoring', icon: Video, label: t('liveMonitoringModule') },
    { to: '/admin/financials', icon: Wallet, label: t('financialManagementModule') },
    { to: '/admin/settings', icon: Settings, label: t('platformSettingsModule') },
    { to: '/admin/audit-logs', icon: ShieldCheck, label: t('auditLogsModule') },
  ];

  const teacherNav = [
    { to: '/teacher/dashboard', icon: LayoutDashboard, label: 'لوحة التحكم الرئيسية' },
    { to: '/teacher/lessons', icon: Video, label: 'الحصص والدروس المحجوزة' },
    { to: '/teacher/schedule', icon: Clock, label: 'جدول المواعيد المتاحة' },
    { to: '/teacher/earnings', icon: Wallet, label: 'المحفظة وسحب الأرباح' },
    { to: '/teacher/profile', icon: GraduationCap, label: 'الملف الشخصي والبيانات' },
    { to: '/teacher/reviews', icon: Star, label: 'تقييمات وآراء الطلاب' },
  ];

  const studentNav = [
    { to: '/student/dashboard', icon: LayoutDashboard, label: 'لوحة تحكم الطالب' },
    { to: '/find-teachers', icon: BookOpen, label: 'البحث عن معلّم وحجز حصة' },
    { to: '/student/lessons', icon: Video, label: 'حصصي ودروسي القادمة' },
  ];

  const navItems = role === 'admin' ? adminNav : role === 'teacher' ? teacherNav : studentNav;

  return (
    <aside className="w-64 bg-[#FFFFFF] border-r border-[#E8E8E8] min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between hidden md:flex shrink-0">
      <div className="space-y-6">
        {/* User Card */}
        <div className="p-3 bg-[#F7F7F7] rounded-2xl border border-[#E8E8E8] flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-black text-sm shrink-0 overflow-hidden border border-[#C8802E]/20">
            {user.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name.charAt(0)
            )}
          </div>
          <div className="overflow-hidden">
            <h4 className="text-xs font-bold text-[#111111] truncate">{user.name}</h4>
            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20">
              {role === 'admin' ? t('roleAdmin') : role === 'teacher' ? t('roleTeacher') : t('roleStudent')}
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to.endsWith('dashboard')}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                    isActive
                      ? 'bg-[#C8802E] text-white shadow-sm'
                      : 'text-[#111111] hover:bg-[#F7F7F7] hover:text-[#C8802E]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className="pt-4 border-t border-[#E8E8E8] text-center">
        <span className="text-[10px] text-[#999999] font-medium block">
          منصة عِلم للدروس الخصوصية المباشرة
        </span>
        <span className="text-[9px] text-[#999999] block font-mono mt-0.5">
          الإصدار 2.0 • 2026
        </span>
      </div>
    </aside>
  );
};
