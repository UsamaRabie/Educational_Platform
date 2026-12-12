import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { ShieldCheck, Clock } from 'lucide-react';

export const AdminAuditLogs = () => {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await axiosClient.get('/admin/audit-logs');
        setLogs(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">{t('auditLogsModule')}</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          سجل تدقيق العمليات الإدارية الحساسة والرقابة على تعديل الأسعار والحسابات
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-[#999999] text-xs">لا توجد سجلات تدقيق مسجلة بعد</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                <tr>
                  <th className="p-4">المسؤول (Actor)</th>
                  <th className="p-4">نوع الإجراء</th>
                  <th className="p-4">الكيان المستهدف</th>
                  <th className="p-4">التفاصيل</th>
                  <th className="p-4">التاريخ والوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-[#F7F7F7]/60 transition">
                    <td className="p-4 font-bold text-[#111111]">
                      {log.actorId?.name || 'النظام'}
                    </td>
                    <td className="p-4 font-mono font-bold text-[#C8802E]">{log.action}</td>
                    <td className="p-4 text-[#111111] font-semibold">{log.targetType}</td>
                    <td className="p-4 text-[#999999] font-mono text-[11px] max-w-xs truncate">
                      {JSON.stringify(log.details)}
                    </td>
                    <td className="p-4 text-[#999999]">
                      {new Date(log.createdAt).toLocaleString('ar-SA')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
