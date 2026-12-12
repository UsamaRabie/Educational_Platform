import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useSocket } from '../../contexts/SocketContext.jsx';
import {
  GraduationCap,
  Globe,
  Bell,
  User,
  LogOut,
  LayoutDashboard,
  Menu,
  X,
  CheckCircle,
  BookOpen,
  Video,
  Clock,
  Wallet,
  Calendar,
  Users,
  UserCheck,
  DollarSign,
  Layers,
  Settings,
  ShieldCheck,
  Star,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

export const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const { notifications = [], unreadCount = 0, markAllRead } = useSocket();
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const notifDropdownRef = useRef(null);

  // Close mobile drawer and notifications on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
    setShowNotifications(false);
  }, [location.pathname]);

  // Click outside to close notifications dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  // Safe localized text extractor to prevent ANY object render crash in React
  const getLocalizedText = (val, currentLang = 'ar') => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (typeof val === 'object') {
      return val[currentLang] || val.ar || val.en || Object.values(val)[0] || '';
    }
    return String(val);
  };

  const getBrandLink = () => {
    if (!isAuthenticated || !user) return '/';
    if (user.role === 'teacher') return '/teacher/dashboard';
    if (user.role === 'admin') return '/admin/dashboard';
    return '/student/dashboard';
  };

  // Teacher navigation items for mobile drawer
  const teacherNavItems = [
    { to: '/teacher/dashboard', icon: LayoutDashboard, label: 'لوحة التحكم الرئيسية' },
    { to: '/teacher/lessons', icon: Video, label: 'الحصص والدروس المحجوزة' },
    { to: '/teacher/schedule', icon: Clock, label: 'جدول المواعيد المتاحة' },
    { to: '/teacher/earnings', icon: Wallet, label: 'المحفظة وسحب الأرباح' },
    { to: '/teacher/profile', icon: GraduationCap, label: 'الملف الشخصي والبيانات الأكاديمية' },
    { to: '/teacher/reviews', icon: Star, label: 'تقييمات وآراء الطلاب' },
  ];

  // Student navigation items for mobile drawer
  const studentNavItems = [
    { to: '/student/dashboard', icon: LayoutDashboard, label: 'لوحة تحكم الطالب' },
    { to: '/find-teachers', icon: BookOpen, label: 'البحث عن معلّم وحجز حصة' },
    { to: '/student/lessons', icon: Video, label: 'حصصي ودروسي القادمة' },
  ];

  // Admin navigation items for mobile drawer
  const adminNavItems = [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: 'لوحة الإدارة المركزية' },
    { to: '/admin/teacher-approvals', icon: UserCheck, label: 'طلبات اعتماد المعلمين' },
    { to: '/admin/users', icon: Users, label: 'إدارة المستخدمين' },
    { to: '/admin/stages-courses', icon: Layers, label: 'المراحل والمناهج التعليمية' },
    { to: '/admin/pricing', icon: DollarSign, label: 'التسعير والعمولات' },
    { to: '/admin/bookings', icon: Calendar, label: 'إدارة الحجوزات' },
    { to: '/admin/financials', icon: Wallet, label: 'المالية وطلبات السحب' },
    { to: '/admin/settings', icon: Settings, label: 'إعدادات المنصة' },
  ];

  const currentNavItems =
    user?.role === 'teacher'
      ? teacherNavItems
      : user?.role === 'admin'
      ? adminNavItems
      : studentNavItems;

  const handleNotificationClick = (item) => {
    setShowNotifications(false);
    if (item.link) {
      navigate(item.link);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFFFFF] border-b border-[#E8E8E8]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to={getBrandLink()} className="flex items-center gap-2.5 min-w-0 shrink">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#C8802E] flex items-center justify-center text-white shadow-2xs shrink-0">
              <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <span className="text-sm sm:text-xl font-black text-[#C8802E] block leading-tight whitespace-nowrap truncate">
                {t('platformName')}
              </span>
              <span className="hidden sm:block text-[11px] text-[#999999] font-medium leading-none">
                {user?.role === 'teacher'
                  ? 'بوابة المعلم المعتمد'
                  : user?.role === 'admin'
                  ? 'لوحة الإدارة المركزية'
                  : t('platformTagline')}
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links ONLY for Guests / Public Users (Sidebar handles all authenticated views cleanly) */}
          {!isAuthenticated && (
            <nav className="hidden md:flex items-center gap-6">
              <Link
                to="/"
                className="text-xs font-bold text-[#111111] hover:text-[#C8802E] transition"
              >
                {t('home')}
              </Link>
              <Link
                to="/find-teachers"
                className="text-xs font-bold text-[#111111] hover:text-[#C8802E] transition flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#C8802E]" />
                <span>{t('findTeachers')}</span>
              </Link>
            </nav>
          )}

          {/* Actions on Desktop & Mobile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="p-2 rounded-xl text-[#111111] hover:bg-[#F7F7F7] flex items-center gap-1.5 text-xs font-bold transition border border-[#E8E8E8]"
              title="تغيير اللغة / Switch Language"
            >
              <Globe className="w-4 h-4 text-[#C8802E]" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'English' : 'عربي'}</span>
            </button>

            {/* Notification Bell (if logged in) with CRASH-PROOF Renderer */}
            {isAuthenticated && (
              <div className="relative" ref={notifDropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="p-2 rounded-xl text-[#111111] hover:bg-[#F7F7F7] relative transition border border-[#E8E8E8]"
                  title="الإشعارات"
                >
                  <Bell className="w-4 h-4 text-[#111111]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#34A853] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className="fixed left-3 right-3 top-16 w-auto sm:absolute sm:left-0 sm:right-auto sm:top-auto sm:mt-2 sm:w-96 bg-[#FFFFFF] rounded-2xl shadow-xl border border-[#E8E8E8] overflow-hidden z-50 animate-in fade-in">
                    <div className="p-3 bg-[#F7F7F7] border-b border-[#E8E8E8] flex items-center justify-between">
                      <span className="font-bold text-xs text-[#111111] flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-[#C8802E]" />
                        <span>الإشعارات ({notifications.length})</span>
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs text-[#C8802E] hover:underline font-bold"
                        >
                          {t('markAllRead')}
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#E8E8E8]">
                      {notifications.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[#999999]">
                          لا توجد إشعارات جديدة حالياً
                        </div>
                      ) : (
                        notifications.map((item) => {
                          const titleStr = getLocalizedText(item.title, lang);
                          const messageStr = getLocalizedText(item.message, lang);
                          const timeStr = item.createdAt
                            ? new Date(item.createdAt).toLocaleTimeString('ar-SA', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : '';

                          return (
                            <div
                              key={item._id || Math.random()}
                              onClick={() => handleNotificationClick(item)}
                              className={`p-3.5 text-xs space-y-1 transition cursor-pointer hover:bg-[#FAF3EA] ${
                                item.isRead ? 'bg-[#FFFFFF]' : 'bg-[#FAF3EA]/60'
                              }`}
                            >
                              <div className="font-bold text-[#111111] flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      item.isRead ? 'bg-[#999999]' : 'bg-[#C8802E]'
                                    }`}
                                  />
                                  <span>{titleStr}</span>
                                </span>
                                {item.link && (
                                  <ExternalLink className="w-3 h-3 text-[#999999] shrink-0" />
                                )}
                              </div>

                              <p className="text-[#999999] text-[11px] leading-relaxed pr-3.5">
                                {messageStr}
                              </p>

                              {timeStr && (
                                <span className="text-[10px] text-[#999999] block font-mono pr-3.5">
                                  {timeStr}
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User Profile on Desktop */}
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#F7F7F7] border border-[#E8E8E8]">
                  <div className="w-7 h-7 rounded-lg bg-[#FAF3EA] text-[#C8802E] font-bold text-xs flex items-center justify-center overflow-hidden border border-[#C8802E]/20">
                    {user?.avatar ? (
                      <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      user?.name?.charAt(0) || 'U'
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#111111] max-w-[120px] truncate">
                    {user?.name}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="hidden sm:flex p-2 rounded-xl text-[#999999] hover:text-rose-600 hover:bg-rose-50 transition border border-[#E8E8E8]"
                  title={t('logout')}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-xs font-bold text-[#111111] hover:text-[#C8802E] transition"
                >
                  {t('login')}
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold transition shadow-sm"
                >
                  {t('register')}
                </Link>
              </div>
            )}

            {/* Mobile Menu Toggle Button (Prominent, Stylish, Accessible) */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden p-2 rounded-xl bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20 hover:bg-[#C8802E] hover:text-white transition flex items-center justify-center shadow-2xs"
              aria-label="قائمة التنقل للموبايل"
              title="القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modern Slide-over Mobile Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden" dir="rtl">
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-[#111111]/50 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={() => setMobileDrawerOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="fixed inset-y-0 right-0 w-[82%] max-w-xs bg-white shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-250">
            {/* Drawer Header */}
            <div className="p-4 bg-[#F7F7F7] border-b border-[#E8E8E8] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#C8802E] text-white flex items-center justify-center font-bold">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="font-black text-sm text-[#C8802E]">{t('platformName')}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#999999] hover:bg-[#E8E8E8] hover:text-[#111111] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Profile Card in Drawer */}
            {isAuthenticated && user && (
              <div className="p-4 border-b border-[#E8E8E8] bg-white flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#FAF3EA] text-[#C8802E] font-black text-base flex items-center justify-center overflow-hidden border border-[#C8802E]/30 shrink-0">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    user.name.charAt(0)
                  )}
                </div>
                <div className="overflow-hidden flex-1">
                  <h4 className="text-xs font-bold text-[#111111] truncate">{user.name}</h4>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20">
                    {user.role === 'teacher'
                      ? 'معلّم معتمد'
                      : user.role === 'admin'
                      ? 'إدارة المنصة'
                      : 'طالب'}
                  </span>
                </div>
              </div>
            )}

            {/* Navigation Links in Drawer */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              <span className="text-[10px] font-bold text-[#999999] px-3 py-1 block uppercase tracking-wider">
                صفحات المنصة
              </span>

              {isAuthenticated ? (
                currentNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.to;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-bold transition ${
                        isActive
                          ? 'bg-[#C8802E] text-white shadow-xs'
                          : 'text-[#111111] hover:bg-[#F7F7F7] hover:text-[#C8802E]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </div>
                      <ChevronRight className={`w-3.5 h-3.5 rtl:rotate-180 ${isActive ? 'text-white' : 'text-[#999999]'}`} />
                    </NavLink>
                  );
                })
              ) : (
                <>
                  <Link
                    to="/"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold text-[#111111] hover:bg-[#F7F7F7]"
                  >
                    <span>{t('home')}</span>
                  </Link>
                  <Link
                    to="/find-teachers"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-bold text-[#111111] hover:bg-[#F7F7F7]"
                  >
                    <BookOpen className="w-4 h-4 text-[#C8802E]" />
                    <span>{t('findTeachers')}</span>
                  </Link>
                </>
              )}
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-4 border-t border-[#E8E8E8] bg-[#F7F7F7] space-y-2">
              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full py-2.5 px-3 bg-white hover:bg-[#FAF3EA] text-[#111111] rounded-xl text-xs font-bold flex items-center justify-center gap-2 border border-[#E8E8E8] transition"
              >
                <Globe className="w-4 h-4 text-[#C8802E]" />
                <span>{lang === 'ar' ? 'English Language' : 'اللغة العربية'}</span>
              </button>

              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    logout();
                    navigate('/');
                  }}
                  className="w-full py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition border border-rose-200"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('logout')}</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="flex-1 py-2.5 text-center bg-white border border-[#E8E8E8] rounded-xl text-xs font-bold text-[#111111]"
                  >
                    {t('login')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="flex-1 py-2.5 text-center bg-[#C8802E] text-white rounded-xl text-xs font-bold shadow-sm"
                  >
                    {t('register')}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
