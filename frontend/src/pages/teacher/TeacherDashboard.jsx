import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import {
  Video,
  Calendar,
  Users,
  Wallet,
  Star,
  Clock,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CheckCircle,
  Upload,
  FileText,
  Save,
  BookOpen,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { formatSlotRange12Hour } from '../../utils/timeUtils.js';
import { LessonChatModal } from '../../components/chat/LessonChatModal.jsx';

export const TeacherDashboard = () => {
  const { user, profile, refreshUser } = useAuth();
  const { t, lang, isRTL } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [upcomingBookings, setUpcomingBookings] = useState([]);
  const [activeChatBooking, setActiveChatBooking] = useState(null);

  // Complete Booking Modal
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState(null);
  const [completingAction, setCompletingAction] = useState(false);

  // Profile completion states
  const [showFormModal, setShowFormModal] = useState(false);
  const [quadrupleName, setQuadrupleName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [universityDegreeFile, setUniversityDegreeFile] = useState(null);
  const [coursesCertificatesFile, setCoursesCertificatesFile] = useState(null);
  const [skillsText, setSkillsText] = useState('');
  const [stages, setStages] = useState([]);
  const [selectedStageId, setSelectedStageId] = useState('');
  const [stageCourses, setStageCourses] = useState([]);
  const [loadingStageCourses, setLoadingStageCourses] = useState(false);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [bio, setBio] = useState('');

  // Uploading & Saving states
  const [uploadingDegree, setUploadingDegree] = useState(false);
  const [uploadingCourses, setUploadingCourses] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [saveError, setSaveError] = useState('');

  const fetchDashboardData = async () => {
    try {
      const [statsRes, bookingsRes] = await Promise.all([
        axiosClient.get('/teachers/dashboard-stats'),
        axiosClient.get('/bookings/my?timeframe=upcoming'),
      ]);
      setStats(statsRes.data);
      setUpcomingBookings(bookingsRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const triggerCompleteBooking = (b) => {
    setCompleteTarget({
      id: b._id,
      title: `درس: ${b.courseId?.name?.ar || 'المقرر'} مع الطالب ${b.studentId?.name} (مستحقاتك: ${b.teacherEarning} ر.س)`,
    });
    setCompleteModalOpen(true);
  };

  const handleConfirmComplete = async () => {
    if (!completeTarget) return;
    setCompletingAction(true);
    try {
      await axiosClient.put(`/bookings/${completeTarget.id}/complete`);
      fetchDashboardData();
      toast.success('تم تأكيد اكتمال الدرس وإيداع الأرباح في محفظتك بنجاح! 💰');
      setCompleteModalOpen(false);
      setCompleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'فشل إتمام الدرس');
    } finally {
      setCompletingAction(false);
    }
  };

  // Load stages
  useEffect(() => {
    const fetchStages = async () => {
      try {
        const res = await axiosClient.get('/education/stages?activeOnly=true');
        setStages(res.data || []);
        if (res.data?.length > 0 && !selectedStageId) {
          setSelectedStageId(res.data[0]._id);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchStages();
  }, []);

  // Load courses when stage changes
  useEffect(() => {
    if (!selectedStageId) return;
    const fetchCourses = async () => {
      setLoadingStageCourses(true);
      try {
        const res = await axiosClient.get(`/education/courses?stageId=${selectedStageId}&activeOnly=true`);
        setStageCourses(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingStageCourses(false);
      }
    };
    fetchCourses();
  }, [selectedStageId]);

  // Pre-fill fields from existing profile
  useEffect(() => {
    if (profile) {
      setQuadrupleName(profile.quadrupleName || user?.name || '');
      if (profile.dateOfBirth) {
        setDateOfBirth(new Date(profile.dateOfBirth).toISOString().split('T')[0]);
      }
      setGraduationYear(profile.graduationYear || '');
      setUniversityDegreeFile(profile.universityDegreeFile || null);
      setCoursesCertificatesFile(profile.coursesCertificatesFile || null);
      setSkillsText((profile.skills || []).join(', '));
      setBio(profile.bio || user?.bio || '');
      if (profile.courses?.length > 0) {
        setSelectedCourses(profile.courses.map((c) => c._id || c));
      }
      if (profile.stages?.length > 0) {
        const firstStage = profile.stages[0]._id || profile.stages[0];
        setSelectedStageId(firstStage);
      }
    }
  }, [profile, user]);

  const handleFileUpload = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    if (type === 'degree') setUploadingDegree(true);
    if (type === 'courses') setUploadingCourses(true);

    try {
      const res = await axiosClient.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (type === 'degree') {
        setUniversityDegreeFile({
          title: file.name,
          url: res.url,
        });
      } else {
        setCoursesCertificatesFile({
          title: file.name,
          url: res.url,
        });
      }
    } catch (err) {
      alert(err.message || 'فشل رفع الملف');
    } finally {
      if (type === 'degree') setUploadingDegree(false);
      if (type === 'courses') setUploadingCourses(false);
    }
  };

  const toggleCourseSelection = (courseId) => {
    setSelectedCourses((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaveError('');
    setSaveSuccessMsg('');
    setSavingProfile(true);

    try {
      const skillsArray = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const stagesSet = new Set();
      if (selectedStageId) stagesSet.add(selectedStageId);

      const res = await axiosClient.put('/teachers/profile', {
        quadrupleName,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        graduationYear: graduationYear ? Number(graduationYear) : null,
        universityDegreeFile,
        coursesCertificatesFile,
        skills: skillsArray,
        stages: Array.from(stagesSet),
        courses: selectedCourses,
        bio,
      });

      await refreshUser();
      const msg = res.message || 'تم حفظ البيانات بنجاح ورفع الملف للإدارة للاعتماد!';
      setSaveSuccessMsg(msg);
      toast.success(msg);
      setTimeout(() => {
        setShowFormModal(false);
      }, 1500);
    } catch (err) {
      setSaveError(err.message || 'فشل حفظ البيانات، يرجى التأكد من تعبئة كافة الحقول المطلوبة');
      toast.error(err.message || 'فشل حفظ البيانات');
    } finally {
      setSavingProfile(false);
    }
  };

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-8 bg-[#F7F7F7] text-[#111111]">
      {/* 1. Incomplete Profile Yellow Warning Banner */}
      {!profile?.isProfileComplete && (
        <div className="p-6 rounded-2xl bg-[#FAF3EA] border border-[#C8802E]/40 text-[#111111] space-y-4 shadow-sm animate-in fade-in">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-xl bg-[#C8802E]/10 text-[#C8802E] shrink-0 mt-0.5">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#111111]">
                  ⚠️ تنبيه: ملفك المهني غير مكتمل!
                </h2>
                <p className="text-xs sm:text-sm text-[#999999] mt-1 leading-relaxed max-w-2xl">
                  مرحباً بك! لتتمكن إدارة المنصة من مراجعة واعتماد حسابك والبدء في استقبال الحجوزات والظهور للطلاب، يرجى رفع بياناتك الشخصية (الاسم رباعي، سنة التخرج، شهادة الجامعة، والدورات، والمهارات) واختيار المواد التي تدرسها في المناهج السعودية.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowFormModal(true)}
              className="px-6 py-3 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shrink-0 shadow-sm transition flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>استكمال ورفع البيانات الآن</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Complete Profile Awaiting Approval Banner */}
      {profile?.isProfileComplete && !profile?.isApproved && (
        <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#FAF3EA] text-[#C8802E] shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[#111111]">
                بياناتك مكتملة وبانتظار اعتماد الإدارة ⏳
              </h3>
              <p className="text-xs text-[#999999] mt-0.5">
                تم استلام ملفك المهني بنجاح وهو قيد التدقيق لدى الإدارة. لن يظهر ملفك للطلاب في البحث حتى يتم اعتماده رسمياً.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowFormModal(true)}
            className="px-4 py-2 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold text-xs transition shrink-0 border border-[#E8E8E8]"
          >
            تعديل أو مراجعة البيانات
          </button>
        </div>
      )}

      {/* 3. Approved Badge */}
      {profile?.isApproved && (
        <div className="p-4 rounded-2xl bg-[#EAF7ED] border border-[#34A853]/30 text-[#111111] flex items-center gap-3 shadow-xs">
          <CheckCircle className="w-5 h-5 text-[#34A853] shrink-0" />
          <span className="text-xs font-bold text-[#111111]">
            حسابك معتمد رسمياً كمعلم في منصة عِلم وملفك متاح لجميع الطلاب للبحث وحجز الحصص المباشرة.
          </span>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20 text-xs font-bold">
            {t('roleTeacher')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#111111]">
            مرحباً بك، {profile?.quadrupleName || user?.name} 👨‍🏫
          </h1>
          <p className="text-xs sm:text-sm text-[#999999] max-w-xl leading-relaxed">
            لوحة تحكم المعلم لمتابعة مواعيد الدروس، رصيد المحفظة، والأوقات المتاحة للحجز.
          </p>
        </div>

        <div className="flex gap-3">
          <Link
            to="/teacher/schedule"
            className="px-4 py-3 rounded-xl bg-[#FAF3EA] hover:bg-[#F5E4CE] text-[#C8802E] font-bold text-xs transition border border-[#C8802E]/20 shrink-0 flex items-center gap-2"
          >
            <Clock className="w-4 h-4 text-[#C8802E]" />
            <span>{t('availabilitySchedule')}</span>
          </Link>
          <Link
            to="/teacher/earnings"
            className="px-4 py-3 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs transition shadow-sm shrink-0 flex items-center gap-2"
          >
            <Wallet className="w-4 h-4 text-white" />
            <span>{t('myEarnings')}</span>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">الدروس القادمة</span>
          <div className="text-2xl font-black text-[#111111]">{stats?.totalUpcoming || 0}</div>
        </div>

        <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">الدروس المنفذة</span>
          <div className="text-2xl font-black text-[#111111]">{stats?.totalCompleted || 0}</div>
        </div>

        <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">الرصيد المتاح للسحب</span>
          <div className="text-2xl font-black text-[#C8802E]">
            {stats?.wallet?.availableBalance || 0} ر.س
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">إجمالي الطلاب المخدومين</span>
          <div className="text-2xl font-black text-[#111111]">{stats?.totalStudentsCount || 0}</div>
        </div>
      </div>

      {/* Core Teacher Pillars: Fast Access Cards */}
      <div className="space-y-3">
        <h2 className="text-base font-black text-[#111111] flex items-center gap-2">
          <span>المهام والعمليات الرئيسية للمعلم</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Academic Profile & Saudi Subjects */}
          <div className="p-5 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex flex-col justify-between space-y-4 hover:border-[#C8802E] transition">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
                <FileText className="w-5 h-5 text-[#C8802E]" />
              </div>
              <h3 className="font-bold text-sm text-[#111111]">الملف والبيانات الأكاديمية</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                الاسم رباعي، سنة التخرج، الشهادة الجامعية، الدورات، والمهارات، ومواد المناهج السعودية.
              </p>
            </div>
            <button
              onClick={() => setShowFormModal(true)}
              className="w-full py-2.5 rounded-xl bg-[#FAF3EA] hover:bg-[#C8802E] text-[#C8802E] hover:text-white font-bold text-xs transition"
            >
              تعديل واستكمال البيانات
            </button>
          </div>

          {/* 2. Availability Schedule */}
          <div className="p-5 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex flex-col justify-between space-y-4 hover:border-[#C8802E] transition">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
                <Clock className="w-5 h-5 text-[#C8802E]" />
              </div>
              <h3 className="font-bold text-sm text-[#111111]">جدول المواعيد وساعات العمل</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                أوقات الحصص المتاحة طوال الأسبوع (الأحد إلى السبت) واستثناء أيام الإجازات.
              </p>
            </div>
            <Link
              to="/teacher/schedule"
              className="w-full py-2.5 rounded-xl bg-[#FAF3EA] hover:bg-[#C8802E] text-[#C8802E] hover:text-white font-bold text-xs transition text-center"
            >
              إدارة جدول المواعيد
            </Link>
          </div>

          {/* 3. Wallet & Payouts */}
          <div className="p-5 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex flex-col justify-between space-y-4 hover:border-[#C8802E] transition">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
                <Wallet className="w-5 h-5 text-[#C8802E]" />
              </div>
              <h3 className="font-bold text-sm text-[#111111]">الأرباح والمحفظة المالية</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                متابعة عوائد الحصص المكتملة وتقديم طلبات سحب الأرباح لحسابك البنكي أو STC Pay.
              </p>
            </div>
            <Link
              to="/teacher/earnings"
              className="w-full py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs transition text-center shadow-xs"
            >
              طلب سحب الأرباح
            </Link>
          </div>

          {/* 4. Booked Lessons & Live Classes */}
          <div className="p-5 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex flex-col justify-between space-y-4 hover:border-[#C8802E] transition">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center font-bold">
                <Video className="w-5 h-5 text-[#C8802E]" />
              </div>
              <h3 className="font-bold text-sm text-[#111111]">الحصص والدروس المقررة</h3>
              <p className="text-xs text-[#999999] leading-relaxed">
                استقبال مواعيد الطلاب، بدء الفصول الافتراضية، ومتابعة الحصص المنفذة.
              </p>
            </div>
            <Link
              to="/teacher/lessons"
              className="w-full py-2.5 rounded-xl bg-[#FAF3EA] hover:bg-[#C8802E] text-[#C8802E] hover:text-white font-bold text-xs transition text-center"
            >
              عرض سجل الحصص ({stats?.totalUpcoming || 0})
            </Link>
          </div>
        </div>
      </div>

      {/* Upcoming Lessons Ready to Start */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-[#111111]">الحصص القادمة المقررة مع الطلاب</h2>
            <p className="text-xs text-[#999999]">الحصص المحجوزة التي يمكنك بدء فصولها الافتراضية مباشرة الآن</p>
          </div>
          <Link
            to="/teacher/lessons"
            className="text-xs font-bold text-[#C8802E] hover:underline"
          >
            عرض كافة الحصص
          </Link>
        </div>

        {upcomingBookings.length === 0 ? (
          <div className="p-8 text-center bg-[#F7F7F7] rounded-xl border border-[#E8E8E8] space-y-1.5 text-xs text-[#999999]">
            <p className="font-bold text-[#111111]">لا توجد حصص محجوزة قادمة حالياً</p>
            <p>
              عندما يقوم الطلاب بحجز حصص معك في أوقاتك المتاحة، ستظهر هنا فوراً مع زر الدخول المباشر للفصل الافتراضي.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8E8E8]">
            {upcomingBookings.map((b) => (
              <div
                key={b._id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-[#FAF3EA] overflow-hidden shrink-0 border border-[#E8E8E8]">
                    <img
                      src={
                        b.studentId?.avatar ||
                        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
                      }
                      alt={b.studentId?.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-black text-sm text-[#111111]">
                        {b.courseId?.name?.ar || b.courseId?.name || 'مقرر دراسي'}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20">
                        {b.stageId?.name?.ar || 'المرحلة التعليمية'}
                      </span>
                    </div>
                    <p className="text-xs text-[#999999] mt-0.5">
                      الطالب: <span className="font-bold text-[#111111]">{b.studentId?.name}</span>
                      {b.studentId?.phone && (
                        <span dir="ltr" className="inline-block"> ({b.studentId.phone})</span>
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#999999] mt-1 font-medium">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#C8802E]" />
                        {new Date(b.lessonDate).toLocaleDateString('ar-SA')}
                      </span>
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="w-3.5 h-3.5 text-[#C8802E]" />
                        {formatSlotRange12Hour(b.startTime, b.endTime, 'ar')}
                      </span>
                      <span className="font-bold text-[#C8802E]">
                        صافي ربحك: {b.teacherEarning} ر.س
                      </span>
                    </div>
                  </div>
                </div>

                {/* Direct Action: Start Live Session & Chat */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveChatBooking(b)}
                    className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/30 text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                    title="محادثة مع الطالب للتنسيق"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>محادثة الطالب</span>
                  </button>

                  <button
                    onClick={() => navigate(`/live/room/${b.meetingRoomId}`)}
                    className="px-4 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition"
                  >
                    <Video className="w-4 h-4" />
                    <span>بدء الحصة الآن (فيديو وسبورة)</span>
                  </button>
                  <button
                    onClick={() => triggerCompleteBooking(b)}
                    className="px-3 py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-[#EAF7ED] text-[#111111] hover:text-[#34A853] text-xs font-bold transition border border-[#E8E8E8]"
                    title="تأكيد اكتمال الدرس وإيداع الأرباح"
                  >
                    <CheckCircle className="w-4 h-4 text-[#34A853]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Profile Onboarding & Saudi Curriculum Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-[#111111]/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] max-w-2xl w-full p-6 sm:p-8 shadow-lg relative space-y-6 my-8 animate-in fade-in text-[#111111]">
            <div className="flex items-start justify-between border-b border-[#E8E8E8] pb-4">
              <div>
                <span className="text-[11px] font-bold text-[#C8802E] uppercase">
                  بيانات المعلم والاعتماد الأكاديمي
                </span>
                <h2 className="text-xl font-black text-[#111111]">
                  استكمال الملف المهني والمواد السعودية
                </h2>
                <p className="text-xs text-[#999999] mt-0.5">
                  يرجى تعبئة الحقول ورفع الوثائق ليتم مراجعتها واعتمادك من قبل الإدارة
                </p>
              </div>
              <button
                onClick={() => setShowFormModal(false)}
                className="text-[#999999] hover:text-[#111111] text-2xl font-light"
              >
                &times;
              </button>
            </div>

            {saveSuccessMsg && (
              <div className="p-3.5 rounded-xl bg-[#EAF7ED] border border-[#34A853]/30 text-[#34A853] text-xs font-bold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            {saveError && (
              <div className="p-3.5 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 text-[#C8802E] text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-5 text-xs">
              {/* 1. Quadruple Name */}
              <div>
                <label className="block text-[#111111] font-bold mb-1.5">
                  الاسم رباعي <span className="text-[#C8802E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={quadrupleName}
                  onChange={(e) => setQuadrupleName(e.target.value)}
                  placeholder="مثال: أحمد بن خالد بن عبدالعزيز المنصور"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                />
              </div>

              {/* 2. DOB and Graduation Year */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#111111] font-bold mb-1.5">
                    تاريخ الميلاد <span className="text-[#C8802E]">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>

                <div>
                  <label className="block text-[#111111] font-bold mb-1.5">
                    سنة التخرج <span className="text-[#C8802E]">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1970}
                    max={new Date().getFullYear()}
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    placeholder="مثال: 2018"
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>
              </div>

              {/* 3. File Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* University Degree File */}
                <div className="p-4 rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] space-y-2">
                  <span className="font-bold text-[#111111] block">
                    ملف وثيقة شهادة الجامعة <span className="text-[#C8802E]">*</span>
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => handleFileUpload(e, 'degree')}
                    className="w-full text-[11px] text-[#999999] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#C8802E] file:text-white hover:file:bg-[#B36E22] cursor-pointer"
                  />
                  {uploadingDegree && (
                    <span className="text-[11px] text-[#C8802E] font-bold block">
                      جاري رفع ملف الشهادة...
                    </span>
                  )}
                  {universityDegreeFile?.url && (
                    <div className="text-[11px] text-[#C8802E] font-bold flex items-center gap-1.5 bg-[#FAF3EA] p-2 rounded-lg border border-[#C8802E]/20">
                      <FileText className="w-3.5 h-3.5 text-[#C8802E]" />
                      <span className="truncate">{universityDegreeFile.title || 'تم إرفاق الشهادة'}</span>
                    </div>
                  )}
                </div>

                {/* Courses / Certificates File */}
                <div className="p-4 rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] space-y-2">
                  <span className="font-bold text-[#111111] block">
                    ملف شهادات الدورات والكورسات (اختياري)
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => handleFileUpload(e, 'courses')}
                    className="w-full text-[11px] text-[#999999] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#111111] file:text-white hover:file:bg-black cursor-pointer"
                  />
                  {uploadingCourses && (
                    <span className="text-[11px] text-[#C8802E] font-bold block">
                      جاري رفع ملف الدورات...
                    </span>
                  )}
                  {coursesCertificatesFile?.url && (
                    <div className="text-[11px] text-[#111111] font-bold flex items-center gap-1.5 bg-[#FFFFFF] p-2 rounded-lg border border-[#E8E8E8]">
                      <FileText className="w-3.5 h-3.5 text-[#C8802E]" />
                      <span className="truncate">{coursesCertificatesFile.title || 'تم إرفاق ملف الدورات'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Skills Input */}
              <div>
                <label className="block text-[#111111] font-bold mb-1.5">
                  المهارات الخاصة بك (افصل بينها بفواصل) <span className="text-[#C8802E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="مثال: شرح مبسط، حل تجميعات قياس، استراتيجيات الحل السريع، تأسيس قدرات"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                />
              </div>

              {/* 5. Saudi Curriculum: Stage & Subject Multi-Select */}
              <div className="p-4 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 space-y-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C8802E]" />
                  <span className="font-bold text-[#111111] text-sm">
                    المناهج السعودية والمواد التي تدرسها
                  </span>
                </div>

                {/* Stage Selection */}
                <div>
                  <label className="block text-[#111111] font-bold mb-1">
                    اختر المرحلة التعليمية:
                  </label>
                  <select
                    value={selectedStageId}
                    onChange={(e) => setSelectedStageId(e.target.value)}
                    className="w-full bg-[#FFFFFF] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                  >
                    {stages.map((st) => (
                      <option key={st._id} value={st._id}>
                        {lang === 'ar' ? st.name.ar : st.name.en}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subject Multi-Select List formatted as: [فقه أول متوسط], [رياضيات أول متوسط], etc. */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-[#111111]">
                      المواد الدراسية في هذه المرحلة (يمكنك اختيار أكثر من مادة):
                    </span>
                    <span className="text-[11px] text-[#C8802E] font-bold">
                      تم اختيار: {selectedCourses.length} مواد
                    </span>
                  </div>

                  <div className="max-h-52 overflow-y-auto p-3 bg-[#FFFFFF] rounded-xl border border-[#E8E8E8] grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {loadingStageCourses ? (
                      <div className="col-span-1 sm:col-span-2 text-center text-[#999999] py-4 text-xs">
                        جاري تحميل مواد المرحلة...
                      </div>
                    ) : stageCourses.length === 0 ? (
                      <div className="col-span-1 sm:col-span-2 text-center text-[#999999] py-4 text-xs">
                        لا توجد مواد مسجلة لهذه المرحلة حالياً
                      </div>
                    ) : (
                      stageCourses.map((c) => {
                        const isSelected = selectedCourses.includes(c._id);
                        return (
                          <button
                            key={c._id}
                            type="button"
                            onClick={() => toggleCourseSelection(c._id)}
                            className={`p-2.5 rounded-xl border text-right transition flex items-center justify-between ${
                              isSelected
                                ? 'bg-[#FAF3EA] border-[#C8802E] text-[#C8802E] font-black'
                                : 'bg-[#F7F7F7] border-[#E8E8E8] text-[#111111] font-medium hover:bg-[#FFFFFF]'
                            }`}
                          >
                            <span className="truncate">{c.name.ar}</span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ml-1.5 ${
                                isSelected
                                  ? 'bg-[#C8802E] border-[#C8802E] text-white'
                                  : 'border-[#E8E8E8]'
                              }`}
                            >
                              {isSelected && <CheckCircle className="w-3.5 h-3.5" />}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Bio */}
              <div>
                <label className="block text-[#111111] font-bold mb-1.5">
                  نبذة تعريفية ومختصر خبراتك التدريسية
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="اكتب نبذة عن مؤهلاتك وتجاربك التعليمية..."
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
                />
              </div>

              {/* Save & Submit Button */}
              <div className="flex gap-3 pt-3 border-t border-[#E8E8E8]">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex-1 py-3.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingProfile ? 'جاري الحفظ والرفع...' : 'حفظ البيانات وإرسالها للاعتماد'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-5 py-3.5 rounded-xl bg-[#F7F7F7] text-[#111111] font-bold text-xs hover:bg-[#E8E8E8] transition border border-[#E8E8E8]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Booking Modal */}
      <ConfirmModal
        isOpen={completeModalOpen}
        onClose={() => {
          setCompleteModalOpen(false);
          setCompleteTarget(null);
        }}
        onConfirm={handleConfirmComplete}
        title="تأكيد اكتمال الدرس وإيداع الأرباح"
        message="هل تود تأكيد اكتمال هذا الدرس وإيداع صافي أرباحه فوراً في محفظتك المتاحة للسحب؟"
        itemTitle={completeTarget?.title}
        confirmText="نعم، تأكيد الاكتمال والإيداع"
        cancelText="التراجع"
        loading={completingAction}
        danger={false}
      />
      {/* Direct Chat Modal */}
      {activeChatBooking && (
        <LessonChatModal
          isOpen={!!activeChatBooking}
          onClose={() => setActiveChatBooking(null)}
          booking={activeChatBooking}
          currentUser={user}
        />
      )}
    </div>
  );
};
