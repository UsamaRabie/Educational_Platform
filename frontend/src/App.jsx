import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext.jsx';
import { DashboardLayout } from './components/layout/DashboardLayout.jsx';
import { Navbar } from './components/layout/Navbar.jsx';

// Public Pages
import { Home } from './pages/public/Home.jsx';
import { FindTeachers } from './pages/public/FindTeachers.jsx';
import { Login } from './pages/auth/Login.jsx';
import { Register } from './pages/auth/Register.jsx';
import { AdminLogin } from './pages/auth/AdminLogin.jsx';

// Video Room
import { LiveRoom } from './components/video/LiveRoom.jsx';

// Student Pages
import { StudentDashboard } from './pages/student/StudentDashboard.jsx';
import { StudentLessons } from './pages/student/StudentLessons.jsx';

// Teacher Pages
import { TeacherDashboard } from './pages/teacher/TeacherDashboard.jsx';
import { TeacherLessons } from './pages/teacher/TeacherLessons.jsx';
import { TeacherSchedule } from './pages/teacher/TeacherSchedule.jsx';
import { TeacherEarnings } from './pages/teacher/TeacherEarnings.jsx';
import { TeacherProfileEdit } from './pages/teacher/TeacherProfileEdit.jsx';
import { TeacherReviews } from './pages/teacher/TeacherReviews.jsx';

// Admin Pages
import { AdminDashboard } from './pages/admin/AdminDashboard.jsx';
import { AdminTeacherApprovals } from './pages/admin/AdminTeacherApprovals.jsx';
import { AdminUsers } from './pages/admin/AdminUsers.jsx';
import { AdminStagesCourses } from './pages/admin/AdminStagesCourses.jsx';
import { AdminPricing } from './pages/admin/AdminPricing.jsx';
import { AdminBookings } from './pages/admin/AdminBookings.jsx';
import { AdminLiveMonitoring } from './pages/admin/AdminLiveMonitoring.jsx';
import { AdminFinancials } from './pages/admin/AdminFinancials.jsx';
import { AdminSettings } from './pages/admin/AdminSettings.jsx';
import { AdminAuditLogs } from './pages/admin/AdminAuditLogs.jsx';

// Protected Route Guard
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs text-slate-500 font-bold">
        جاري التحميل...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Layout Wrapper with Navbar for Public Pages
const PublicLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-[#F7F7F7] text-[#111111] flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
    </div>
  );
};

// Route wrapper for Home: Redirect teachers & admins straight to their dedicated dashboards
const RoleBasedHome = () => {
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated && user) {
    if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  }
  return (
    <PublicLayout>
      <Home />
    </PublicLayout>
  );
};

// Route wrapper for FindTeachers: Strictly for students & visitors (redirects teachers)
const RoleBasedFindTeachers = () => {
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated && user) {
    if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  }
  return (
    <PublicLayout>
      <FindTeachers />
    </PublicLayout>
  );
};

export const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public / Role-smart Routes with Navbar */}
        <Route path="/" element={<RoleBasedHome />} />
        <Route path="/find-teachers" element={<RoleBasedFindTeachers />} />
        <Route
          path="/login"
          element={
            <PublicLayout>
              <Login />
            </PublicLayout>
          }
        />
        <Route
          path="/register"
          element={
            <PublicLayout>
              <Register />
            </PublicLayout>
          }
        />
        <Route path="/admin/login" element={<AdminLogin />} />

        {/* Live Classroom (Standalone Fullscreen) */}
        <Route
          path="/live/room/:roomId"
          element={
            <ProtectedRoute allowedRoles={['admin', 'teacher', 'student']}>
              <LiveRoom />
            </ProtectedRoute>
          }
        />

        {/* Student Routes */}
        <Route
          path="/student"
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<StudentDashboard />} />
          <Route path="lessons" element={<StudentLessons />} />
        </Route>

        {/* Teacher Routes */}
        <Route
          path="/teacher"
          element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<TeacherDashboard />} />
          <Route path="lessons" element={<TeacherLessons />} />
          <Route path="schedule" element={<TeacherSchedule />} />
          <Route path="earnings" element={<TeacherEarnings />} />
          <Route path="profile" element={<TeacherProfileEdit />} />
          <Route path="reviews" element={<TeacherReviews />} />
        </Route>

        {/* Admin Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="teacher-approvals" element={<AdminTeacherApprovals />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="stages-courses" element={<AdminStagesCourses />} />
          <Route path="pricing" element={<AdminPricing />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="live-monitoring" element={<AdminLiveMonitoring />} />
          <Route path="financials" element={<AdminFinancials />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="audit-logs" element={<AdminAuditLogs />} />
        </Route>

        {/* 404 Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
