import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import {
  Save,
  CheckCircle,
  GraduationCap,
  Upload,
  FileText,
  AlertTriangle,
  BookOpen,
  Camera,
  User,
} from 'lucide-react';

export const TeacherProfileEdit = () => {
  const { user, profile, refreshUser } = useAuth();
  const { t, lang } = useLanguage();
  const { toast } = useToast();

  const [quadrupleName, setQuadrupleName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [universityDegreeFile, setUniversityDegreeFile] = useState(null);
  const [coursesCertificatesFile, setCoursesCertificatesFile] = useState(null);
  const [skillsText, setSkillsText] = useState('');
  const [stages, setStages] = useState([]);
  const [selectedStageId, setSelectedStageId] = useState('');
  const [stageCourses, setStageCourses] = useState([]);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [experienceYears, setExperienceYears] = useState(5);

  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingDegree, setUploadingDegree] = useState(false);
  const [uploadingCourses, setUploadingCourses] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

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

  useEffect(() => {
    if (!selectedStageId) return;
    const fetchCourses = async () => {
      try {
        const res = await axiosClient.get(`/education/courses?stageId=${selectedStageId}&activeOnly=true`);
        setStageCourses(res.data || []);
      } catch (err) {
        console.error(err);
      }
    };
    fetchCourses();
  }, [selectedStageId]);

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
      setHeadline(profile.headline || '');
      setBio(profile.bio || user?.bio || '');
      setExperienceYears(profile.experienceYears || 5);
      if (profile.courses?.length > 0) {
        setSelectedCourses(profile.courses.map((c) => c._id || c));
      }
      if (profile.stages?.length > 0) {
        const first = profile.stages[0]._id || profile.stages[0];
        setSelectedStageId(first);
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

  // A profile photo is a public image, so it is uploaded with purpose=avatar:
  // the API then returns the public Cloudinary URL instead of a private document.
  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('purpose', 'avatar');

    setUploadingAvatar(true);
    try {
      const res = await axiosClient.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (!res?.url) throw new Error('لم يصل رابط الصورة من الخادم');
      setAvatarUrl(res.url);
      toast.success('تم رفع الصورة، اضغط حفظ لتثبيتها على ملفك');
    } catch (err) {
      toast.error(err.message || 'فشل رفع الصورة');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const toggleCourseSelection = (courseId) => {
    setSelectedCourses((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');

    try {
      const skillsArray = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const stagesSet = new Set();
      if (selectedStageId) stagesSet.add(selectedStageId);

      if (avatarUrl && avatarUrl !== user?.avatar) {
        await axiosClient.put('/auth/profile', { avatar: avatarUrl });
      }

      const res = await axiosClient.put('/teachers/profile', {
        quadrupleName,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        graduationYear: graduationYear ? Number(graduationYear) : null,
        universityDegreeFile,
        coursesCertificatesFile,
        skills: skillsArray,
        stages: Array.from(stagesSet),
        courses: selectedCourses,
        headline,
        bio,
        experienceYears: Number(experienceYears),
      });

      await refreshUser();
      const successNotice = res.message || 'تم تحديث الملف المهني للمعلم وحفظه في قاعدة البيانات بنجاح!';
      setMsg(successNotice);
      toast.success(successNotice);
      setTimeout(() => setMsg(''), 4000);
    } catch (err) {
      setError(err.message || 'فشل التحديث');
      toast.error(err.message || 'فشل تحديث الملف');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl text-[#111111]">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">الملف الشخصي والبيانات الأكاديمية</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          إدارة بيانات المعلم، وثائق التخرج، المهارات، والمواد الدراسية في المناهج السعودية
        </p>
      </div>

      {msg && (
        <div className="p-4 bg-[#EAF7ED] text-[#34A853] text-xs font-bold rounded-2xl border border-[#34A853]/30 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-[#FAF3EA] text-[#C8802E] text-xs font-bold rounded-2xl border border-[#C8802E]/30 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-[#FFFFFF] rounded-2xl border border-[#E8E8E8] p-6 sm:p-8 shadow-sm space-y-5 text-xs">
        {/* Profile photo */}
        <div className="flex items-center gap-4 pb-5 border-b border-[#E8E8E8]">
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#FAF3EA] border border-[#E8E8E8] flex items-center justify-center shrink-0">
            {avatarUrl || user?.avatar ? (
              <img
                src={avatarUrl || user.avatar}
                alt={user?.name || 'صورة المعلم'}
                className="w-full h-full object-cover"
                data-testid="avatar-preview"
              />
            ) : (
              <User className="w-8 h-8 text-[#C8802E]" />
            )}
          </div>
          <div className="space-y-1.5">
            <span className="block font-bold text-[#111111]">الصورة الشخصية</span>
            <p className="text-[11px] text-[#999999]">صورة واضحة تظهر للطلاب على كرت المعلم. PNG أو JPG حتى 10 ميجابايت.</p>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20 font-bold cursor-pointer hover:bg-[#C8802E] hover:text-white transition">
              <Camera className="w-3.5 h-3.5" />
              <span>{uploadingAvatar ? 'جاري الرفع...' : avatarUrl || user?.avatar ? 'تغيير الصورة' : 'رفع صورة'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
                data-testid="avatar-input"
              />
            </label>
          </div>
        </div>

        {/* Quadruple Name */}
        <div>
          <label className="block text-[#111111] font-bold mb-1.5">
            الاسم رباعي <span className="text-[#C8802E]">*</span>
          </label>
          <input
            type="text"
            required
            value={quadrupleName}
            onChange={(e) => setQuadrupleName(e.target.value)}
            className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
          />
        </div>

        {/* DOB and Graduation Year */}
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
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
            />
          </div>
        </div>

        {/* Uploads */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] space-y-2">
            <span className="font-bold text-[#111111] block">
              ملف وثيقة شهادة الجامعة <span className="text-[#C8802E]">*</span>
            </span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => handleFileUpload(e, 'degree')}
              className="w-full text-[11px] text-[#999999] file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#C8802E] file:text-white"
            />
            {uploadingDegree && <span className="text-[11px] text-[#C8802E] font-bold block">جاري الرفع...</span>}
            {universityDegreeFile?.url && (
              <div className="text-[11px] text-[#C8802E] font-bold flex items-center gap-1.5 bg-[#FAF3EA] p-2 rounded-lg border border-[#C8802E]/20">
                <FileText className="w-3.5 h-3.5 text-[#C8802E]" />
                <span className="truncate">{universityDegreeFile.title || 'تم إرفاق الشهادة'}</span>
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl border border-[#E8E8E8] bg-[#F7F7F7] space-y-2">
            <span className="font-bold text-[#111111] block">
              ملف شهادات الدورات والكورسات
            </span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => handleFileUpload(e, 'courses')}
              className="w-full text-[11px] text-[#999999] file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#111111] file:text-white"
            />
            {uploadingCourses && <span className="text-[11px] text-[#C8802E] font-bold block">جاري الرفع...</span>}
            {coursesCertificatesFile?.url && (
              <div className="text-[11px] text-[#111111] font-bold flex items-center gap-1.5 bg-[#FFFFFF] p-2 rounded-lg border border-[#E8E8E8]">
                <FileText className="w-3.5 h-3.5 text-[#C8802E]" />
                <span className="truncate">{coursesCertificatesFile.title || 'تم إرفاق الدورات'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Skills */}
        <div>
          <label className="block text-[#111111] font-bold mb-1.5">
            المهارات الخاصة بك (مفصولة بفواصل) <span className="text-[#C8802E]">*</span>
          </label>
          <input
            type="text"
            required
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="مثال: شرح مبسط، حل تجميعات قياس، استراتيجيات الحل السريع"
            className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
          />
        </div>

        {/* Saudi Curriculum Multi-Select */}
        <div className="p-4 rounded-xl bg-[#FAF3EA] border border-[#C8802E]/30 space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#C8802E]" />
            <span className="font-bold text-[#111111] text-sm">
              المناهج السعودية والمواد التي تدرسها
            </span>
          </div>

          <div>
            <label className="block text-[#111111] font-bold mb-1">المرحلة التعليمية:</label>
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

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-[#111111]">المواد الدراسية (اختيار متعدد):</span>
              <span className="text-[11px] text-[#C8802E] font-bold">
                تم اختيار {selectedCourses.length} مادة
              </span>
            </div>

            <div className="max-h-52 overflow-y-auto p-3 bg-[#FFFFFF] rounded-xl border border-[#E8E8E8] grid grid-cols-1 sm:grid-cols-2 gap-2">
              {stageCourses.length === 0 ? (
                <div className="col-span-1 sm:col-span-2 text-center text-[#999999] py-4 text-xs">
                  لا توجد مواد دراسية مسجلة لهذه المرحلة حالياً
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
                          isSelected ? 'bg-[#C8802E] border-[#C8802E] text-white' : 'border-[#E8E8E8]'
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

        {/* Bio & Experience */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[#111111] font-bold mb-1.5">سنوات الخبرة</label>
            <input
              type="number"
              min={0}
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
            />
          </div>

          <div>
            <label className="block text-[#111111] font-bold mb-1.5">العنوان المهني (Headline)</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="مثال: معلم خبير في الرياضيات والقدرات"
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 font-semibold text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[#111111] font-bold mb-1.5">النبذة التعريفية</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-3 text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="py-3.5 px-8 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-black text-xs shadow-sm flex items-center gap-2 transition disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ البيانات'}</span>
        </button>
      </form>
    </div>
  );
};
