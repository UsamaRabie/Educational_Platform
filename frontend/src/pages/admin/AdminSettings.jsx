import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { Settings, Save, CheckCircle, Percent, Mail, Phone } from 'lucide-react';

export const AdminSettings = () => {
  const { t } = useLanguage();

  const [platformNameAr, setPlatformNameAr] = useState('');
  const [platformNameEn, setPlatformNameEn] = useState('');
  const [defaultCommissionRate, setDefaultCommissionRate] = useState(20);
  const [currency, setCurrency] = useState('SAR');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await axiosClient.get('/settings');
        const s = res.data;
        if (s) {
          setPlatformNameAr(s.platformName?.ar || '');
          setPlatformNameEn(s.platformName?.en || '');
          setDefaultCommissionRate(s.defaultCommissionRate || 20);
          setCurrency(s.currency || 'SAR');
          setContactEmail(s.contactEmail || '');
          setContactPhone(s.contactPhone || '');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    try {
      await axiosClient.put('/settings', {
        platformName: { ar: platformNameAr, en: platformNameEn },
        defaultCommissionRate: Number(defaultCommissionRate),
        currency,
        contactEmail,
        contactPhone,
      });

      setSuccessMsg('تم حفظ وتحديث إعدادات المنصة والعمولة بنجاح!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      alert(err.message || 'فشل تحديث الإعدادات');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">{t('platformSettingsModule')}</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          إعدادات النظام العامة ونسبة العمولة المركزية المقتطعة من الدروس
        </p>
      </div>

      {successMsg && (
        <div className="p-4 bg-[#EAF7ED] text-[#34A853] text-xs font-bold rounded-2xl border border-[#34A853]/20 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4 text-xs">
        <div>
          <label className="block text-[#111111] font-bold mb-1">اسم المنصة (بالعربية)</label>
          <input
            type="text"
            required
            value={platformNameAr}
            onChange={(e) => setPlatformNameAr(e.target.value)}
            className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[#111111] font-bold mb-1">اسم المنصة (بالإنجليزية)</label>
          <input
            type="text"
            required
            value={platformNameEn}
            onChange={(e) => setPlatformNameEn(e.target.value)}
            className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
          />
        </div>

        <div className="p-4 bg-[#FAF3EA] rounded-2xl border border-[#C8802E]/20 space-y-2">
          <label className="block text-[#111111] font-black text-sm flex items-center gap-1.5">
            <Percent className="w-4 h-4 text-[#C8802E]" />
            <span>نسبة عمولة المنصة الافتراضية (%)</span>
          </label>
          <p className="text-[11px] text-[#999999]">
            هذه النسبة يتم تطبيقها تلقائياً على كل حصة جديدة عند الحساب المالي لصافي أرباح المعلم.
          </p>
          <input
            type="number"
            min={0}
            max={100}
            required
            value={defaultCommissionRate}
            onChange={(e) => setDefaultCommissionRate(e.target.value)}
            className="w-32 bg-white border border-[#E8E8E8] rounded-xl p-2.5 text-base font-black text-[#C8802E] focus:border-[#C8802E] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[#111111] font-bold mb-1">البريد الإلكتروني للدعم</label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-medium text-[#111111] focus:border-[#C8802E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[#111111] font-bold mb-1">رقم هاتف الدعم</label>
            <input
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-medium text-[#111111] focus:border-[#C8802E] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="py-3 px-6 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm flex items-center gap-2 transition disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? t('loading') : t('save')}</span>
        </button>
      </form>
    </div>
  );
};
