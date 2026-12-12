import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import {
  Users,
  UserCheck,
  Clock,
  Video,
  DollarSign,
  TrendingUp,
  Award,
  Layers,
  BookOpen,
  Calendar,
  ShieldCheck,
  CheckCircle,
  XCircle,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

const CHART_COLORS = ['#C8802E', '#DF9648', '#E9B377', '#A6661E', '#7F4C11', '#573307'];

export const AdminDashboard = () => {
  const { t, lang } = useLanguage();

  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [timeFilter, setTimeFilter] = useState('month'); // today, week, month, last_month
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, analyticsRes] = await Promise.all([
        axiosClient.get('/admin/dashboard-stats'),
        axiosClient.get(`/admin/analytics?timeFilter=${timeFilter}`),
      ]);
      setStats(statsRes.data);
      setAnalytics(analyticsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [timeFilter]);

  // Chart data mappings
  const stageData = (analytics?.stageBreakdown || []).map((s) => ({
    name: lang === 'ar' ? s.name?.ar : s.name?.en || 'مرحلة',
    value: s.count,
    revenue: s.revenue,
  }));

  const courseData = (analytics?.courseBreakdown || []).map((c) => ({
    name: lang === 'ar' ? c.name?.ar : c.name?.en || 'مقرر',
    count: c.count,
    revenue: c.revenue,
  }));

  const monthlyTrendData = (analytics?.monthlyLessons || []).map((m) => ({
    month: `${m._id.year}/${m._id.month}`,
    lessons: m.total,
    revenue: m.revenue,
    commission: m.commission,
  }));

  return (
    <div className="space-y-8">
      {/* Top Bar with Time Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('adminDashboard')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            مؤشرات الأداء الحية، التقارير الإحصائية، والرقابة المركزية على النظام
          </p>
        </div>

        {/* Time Filters */}
        <div className="flex p-1 bg-white border border-[#E8E8E8] rounded-xl shadow-sm text-xs font-bold">
          {['today', 'week', 'month', 'last_month'].map((f) => (
            <button
              key={f}
              onClick={() => setTimeFilter(f)}
              className={`px-3 py-1.5 rounded-lg transition ${
                timeFilter === f
                  ? 'bg-[#C8802E] text-white shadow-sm'
                  : 'text-[#111111] hover:text-[#C8802E]'
              }`}
            >
              {f === 'today'
                ? t('filterToday')
                : f === 'week'
                ? t('filterWeek')
                : f === 'month'
                ? t('filterMonth')
                : t('filterLastMonth')}
            </button>
          ))}
        </div>
      </div>

      {/* 11 Statistical Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {/* Total Students */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('totalStudents')}</span>
          <div className="text-xl font-black text-[#111111]">{stats?.totalStudents || 0}</div>
        </div>

        {/* Approved Teachers */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('totalApprovedTeachers')}</span>
          <div className="text-xl font-black text-[#34A853]">{stats?.totalApprovedTeachers || 0}</div>
        </div>

        {/* Pending Applications */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('pendingTeacherRequests')}</span>
          <div className="text-xl font-black text-[#C8802E]">{stats?.pendingApplications || 0}</div>
        </div>

        {/* Lessons This Month */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('lessonsThisMonth')}</span>
          <div className="text-xl font-black text-[#111111]">{stats?.lessonsThisMonth || 0}</div>
        </div>

        {/* Lessons Today */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('lessonsToday')}</span>
          <div className="text-xl font-black text-[#111111]">{stats?.lessonsToday || 0}</div>
        </div>

        {/* Active Live Lessons */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('activeLiveLessons')}</span>
          <div className="text-xl font-black text-[#34A853] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#34A853] animate-pulse" />
            <span>{stats?.activeLiveLessons || 0}</span>
          </div>
        </div>

        {/* Upcoming Lessons */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">الدروس القادمة</span>
          <div className="text-xl font-black text-[#111111]">{stats?.upcomingLessons || 0}</div>
        </div>

        {/* Cancelled Lessons */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">الدروس الملغاة</span>
          <div className="text-xl font-black text-rose-500">{stats?.cancelledLessons || 0}</div>
        </div>

        {/* Total Platform Revenue */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1 col-span-2">
          <span className="text-[11px] text-[#999999] font-medium">{t('totalRevenue')}</span>
          <div className="text-2xl font-black text-[#C8802E]">{stats?.totalRevenue || 0} ر.س</div>
          <span className="text-[10px] text-[#999999] block">من إجمالي الحصص المنفذة</span>
        </div>

        {/* Platform Commission */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('platformCommissionTotal')}</span>
          <div className="text-xl font-black text-[#C8802E]">{stats?.platformCommission || 0} ر.س</div>
        </div>

        {/* Total Teacher Earnings */}
        <div className="p-4 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] text-[#999999] font-medium">{t('teacherEarningsTotal')}</span>
          <div className="text-xl font-black text-[#111111]">{stats?.totalTeacherEarnings || 0} ر.س</div>
        </div>
      </div>

      {/* Analytics Charts Row 1: Monthly Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-[#111111]">{t('revenueAnalytics')}</h3>
            <span className="text-xs text-[#999999]">إيرادات المنصة وحصص المعلمين شهرياً</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrendData}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C8802E" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#C8802E" stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id="colorComm" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#999999" stopOpacity={0.6} />
                    <stop offset="95%" stopColor="#999999" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#999999" fontSize={11} />
                <YAxis stroke="#999999" fontSize={11} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="إجمالي الإيرادات"
                  stroke="#C8802E"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorRev)"
                />
                <Area
                  type="monotone"
                  dataKey="commission"
                  name="عمولة المنصة"
                  stroke="#999999"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorComm)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Completion & Cancellation Stats */}
        <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-bold text-sm text-[#111111]">{t('completionCancellationRate')}</h3>
            <p className="text-xs text-[#999999] mt-1">كفاءة تشغيل الحصص والتزام الأطراف</p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-[#34A853]">نسبة إتمام الدروس</span>
                <span className="text-[#111111]">{analytics?.completionStats?.completionRate || 0}%</span>
              </div>
              <div className="h-2.5 bg-[#F7F7F7] border border-[#E8E8E8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#34A853] rounded-full"
                  style={{ width: `${analytics?.completionStats?.completionRate || 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-rose-600">نسبة الإلغاء</span>
                <span className="text-[#111111]">{analytics?.completionStats?.cancellationRate || 0}%</span>
              </div>
              <div className="h-2.5 bg-[#F7F7F7] border border-[#E8E8E8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 rounded-full"
                  style={{ width: `${analytics?.completionStats?.cancellationRate || 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="p-3 bg-[#F7F7F7] rounded-xl border border-[#E8E8E8] text-xs text-[#111111] space-y-1">
            <div className="flex justify-between">
              <span className="text-[#999999]">إجمالي الحجوزات:</span>
              <span className="font-bold text-[#111111]">{analytics?.completionStats?.total || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#999999]">الدروس المكتملة:</span>
              <span className="font-bold text-[#34A853]">{analytics?.completionStats?.completed || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#999999]">الدروس الملغاة:</span>
              <span className="font-bold text-rose-500">{analytics?.completionStats?.cancelled || 0}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Charts Row 2: Stages & Courses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lessons by Stage */}
        <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-[#111111]">{t('lessonsByStage')}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stageData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  fill="#C8802E"
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {stageData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lessons by Course */}
        <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-[#111111]">{t('lessonsByCourse')}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseData}>
                <XAxis dataKey="name" stroke="#999999" fontSize={11} />
                <YAxis stroke="#999999" fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" name="عدد الحصص" fill="#C8802E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Teachers */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-[#111111] flex items-center gap-2">
          <Award className="w-4 h-4 text-[#C8802E]" />
          <span>{t('topTeachers')}</span>
        </h3>

        <div className="divide-y divide-[#E8E8E8] text-xs">
          {(analytics?.activeTeachers || []).length === 0 ? (
            <div className="p-4 text-center text-[#999999]">لا توجد بيانات للمعلمين بعد</div>
          ) : (
            analytics.activeTeachers.map((teach) => (
              <div key={teach._id} className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] overflow-hidden border border-[#E8E8E8]">
                    <img
                      src={
                        teach.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
                      }
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <span className="font-bold text-[#111111] block">{teach.name}</span>
                    <span className="text-[10px] text-[#999999]">{teach.email}</span>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <span className="text-[#999999] text-[10px] block">الحصص المنفذة</span>
                    <span className="font-bold text-[#111111]">{teach.lessonsCount} درس</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#999999] text-[10px] block">إجمالي أرباحه</span>
                    <span className="font-black text-[#C8802E]">{teach.totalEarned} ر.س</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
