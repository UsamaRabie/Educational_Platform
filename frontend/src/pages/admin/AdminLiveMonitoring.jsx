import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { Video, Users, Clock, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AdminLiveMonitoring = () => {
  const { t } = useLanguage();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActive = async () => {
      try {
        const res = await axiosClient.get('/live/active');
        setSessions(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchActive();
    const interval = setInterval(fetchActive, 5000); // Polling every 5 seconds for live status
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">{t('liveMonitoringModule')}</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          المراقبة الحية لغرف الدروس الفردية النشطة وفحص حالة الاتصال في الوقت الفعلي
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : sessions.length === 0 ? (
          <div className="col-span-full p-12 text-center bg-white rounded-2xl border border-[#E8E8E8] text-[#999999] text-xs">
            لا توجد جلسات دروس مباشرة نشطة في هذه اللحظة
          </div>
        ) : (
          sessions.map((s) => (
            <div
              key={s._id}
              className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#34A853] bg-[#EAF7ED] border border-[#34A853]/20 px-2.5 py-1 rounded-full">
                  <span className="w-2 h-2 rounded-full bg-[#34A853] animate-ping" />
                  <span>{s.status}</span>
                </span>
                <span className="text-[10px] font-mono text-[#999999]">الغرفة: {s.roomId}</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#999999]">المعلم:</span>
                  <span className="font-bold text-[#111111]">{s.teacherId?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#999999]">الطالب:</span>
                  <span className="font-bold text-[#111111]">{s.studentId?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#999999]">المادة:</span>
                  <span className="font-semibold text-[#C8802E]">
                    {s.bookingId?.courseId?.name?.ar || 'مقرر'}
                  </span>
                </div>
              </div>

              <Link
                to={`/live/room/${s.roomId}`}
                className="w-full py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-sm"
              >
                <span>دخول المراقبة الإدارية</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
