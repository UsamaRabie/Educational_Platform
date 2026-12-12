import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Navbar } from './Navbar.jsx';
import { Sidebar } from './Sidebar.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  LayoutDashboard,
  Video,
  Clock,
  Wallet,
  GraduationCap,
  BookOpen,
  UserCheck,
  DollarSign,
} from 'lucide-react';

export const DashboardLayout = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F7F7] text-[#111111] flex flex-col pb-24 md:pb-8">
      <Navbar />
      <div className="flex flex-1 max-w-7xl w-full mx-auto">
        <Sidebar />
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Always on top, thumb-friendly for Teacher, Student & Admin) */}
      {user && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E8E8E8] shadow-xl flex items-center justify-around py-1.5 px-1.5"
          aria-label="شريط التنقل السفلي السريع"
        >
          {user.role === 'teacher' ? (
            <>
              <NavLink
                to="/teacher/dashboard"
                end
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-2.5 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <LayoutDashboard className="w-5 h-5" />
                <span>الرئيسية</span>
              </NavLink>

              <NavLink
                to="/teacher/lessons"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-2.5 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <Video className="w-5 h-5" />
                <span>الحصص</span>
              </NavLink>

              <NavLink
                to="/teacher/schedule"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-2.5 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <Clock className="w-5 h-5" />
                <span>المواعيد</span>
              </NavLink>

              <NavLink
                to="/teacher/earnings"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-2.5 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <Wallet className="w-5 h-5" />
                <span>الأرباح</span>
              </NavLink>

              <NavLink
                to="/teacher/profile"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-2.5 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <GraduationCap className="w-5 h-5" />
                <span>الملف</span>
              </NavLink>
            </>
          ) : user.role === 'student' ? (
            <>
              <NavLink
                to="/student/dashboard"
                end
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-4 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <LayoutDashboard className="w-5 h-5" />
                <span>الرئيسية</span>
              </NavLink>

              <NavLink
                to="/find-teachers"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-4 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <BookOpen className="w-5 h-5" />
                <span>معلّمون</span>
              </NavLink>

              <NavLink
                to="/student/lessons"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-4 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <Video className="w-5 h-5" />
                <span>حصصي</span>
              </NavLink>
            </>
          ) : (
            <>
              <NavLink
                to="/admin/dashboard"
                end
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <LayoutDashboard className="w-5 h-5" />
                <span>الإدارة</span>
              </NavLink>

              <NavLink
                to="/admin/teacher-approvals"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <UserCheck className="w-5 h-5" />
                <span>الاعتمادات</span>
              </NavLink>

              <NavLink
                to="/admin/pricing"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <DollarSign className="w-5 h-5" />
                <span>التسعير</span>
              </NavLink>

              <NavLink
                to="/admin/financials"
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 text-[10px] font-bold py-1 px-3 rounded-xl transition ${
                    isActive ? 'text-[#C8802E] bg-[#FAF3EA]/80' : 'text-[#999999] hover:text-[#111111]'
                  }`
                }
              >
                <Wallet className="w-5 h-5" />
                <span>المالية</span>
              </NavLink>
            </>
          )}
        </nav>
      )}
    </div>
  );
};
