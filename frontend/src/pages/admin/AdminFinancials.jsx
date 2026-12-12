import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import {
  Wallet,
  DollarSign,
  ArrowUpRight,
  CheckCircle,
  Clock,
  Building,
} from 'lucide-react';

export const AdminFinancials = () => {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [overview, setOverview] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Process Modal
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [reference, setReference] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchFinancialData = async () => {
    setLoading(true);
    try {
      const [overRes, payRes] = await Promise.all([
        axiosClient.get('/financial/admin-overview'),
        axiosClient.get('/financial/payouts'),
      ]);
      setOverview(overRes.data);
      setPayouts(payRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFinancialData();
  }, []);

  const handleProcessPayout = async (e) => {
    e.preventDefault();
    if (!selectedPayout) return;
    setProcessing(true);

    try {
      await axiosClient.put(`/financial/payouts/${selectedPayout._id}/process`, {
        transactionReference: reference,
        adminNotes,
      });

      setSelectedPayout(null);
      setReference('');
      setAdminNotes('');
      fetchFinancialData();
      toast.success('تم تسجيل وتأكيد التحويل البنكي للمعلم وخصم المبلغ من محفظته بنجاح! 💸');
    } catch (err) {
      toast.error(err.message || 'فشلت معالجة التحويل');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">{t('financialManagementModule')}</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          التحكم المالي العام، عمولات المنصة، ومعالجة تحويلات مستحقات المعلمين
        </p>
      </div>

      {/* Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">إجمالي مبيعات الدروس</span>
          <div className="text-3xl font-black text-[#C8802E]">
            {overview?.totalRevenue || 0} {overview?.currency || 'SAR'}
          </div>
          <span className="text-[11px] text-[#999999] block pt-1">
            من {overview?.completedLessonsCount || 0} درس مكتمل
          </span>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">{t('platformCommissionTotal')}</span>
          <div className="text-2xl font-black text-[#C8802E]">
            {overview?.totalCommission || 0} {overview?.currency || 'SAR'}
          </div>
          <span className="text-[11px] text-[#999999] block pt-1">
            نسبة العمولة: {overview?.commissionRate || 20}%
          </span>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">{t('teacherEarningsTotal')}</span>
          <div className="text-2xl font-black text-[#111111]">
            {overview?.totalTeacherEarnings || 0} {overview?.currency || 'SAR'}
          </div>
          <span className="text-[11px] text-[#999999] block pt-1">صافي استحقاقات المعلمين</span>
        </div>

        <div className="p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-xs text-[#999999] font-medium">طلبات سحب معلقة</span>
          <div className="text-2xl font-black text-[#C8802E]">
            {overview?.totalPendingPayouts || 0} {overview?.currency || 'SAR'}
          </div>
          <span className="text-[11px] text-[#999999] block pt-1">تتطلب التحويل البنكي</span>
        </div>
      </div>

      {/* Payouts Processing Table */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm space-y-4 p-6">
        <h3 className="font-bold text-sm text-[#111111] flex items-center gap-2">
          <Building className="w-4 h-4 text-[#C8802E]" />
          <span>طلبات سحب أرباح المعلمين</span>
        </h3>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : payouts.length === 0 ? (
          <div className="p-8 text-center text-[#999999] text-xs">لا توجد طلبات سحب حالياً</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[#F7F7F7] text-[#999999] font-bold border-b border-[#E8E8E8]">
                <tr>
                  <th className="p-4">رقم الطلب</th>
                  <th className="p-4">المعلم</th>
                  <th className="p-4">المبلغ المطلوب</th>
                  <th className="p-4">طريقة التحويل</th>
                  <th className="p-4">بيانات الحساب / IBAN</th>
                  <th className="p-4">تاريخ الطلب</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4 text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {payouts.map((p) => (
                  <tr key={p._id} className="hover:bg-[#F7F7F7]/60 transition">
                    <td className="p-4 font-mono font-bold text-[#111111]">{p.payoutNumber}</td>
                    <td className="p-4 font-bold text-[#111111]">{p.teacherId?.name}</td>
                    <td className="p-4 font-black text-[#C8802E] text-sm">
                      {p.amount} {p.currency}
                    </td>
                    <td className="p-4 text-[#111111]">
                      {p.payoutMethod === 'bank_transfer' ? 'تحويل بنكي' : 'STC Pay'}
                    </td>
                    <td className="p-4 text-[#111111] font-mono text-[11px]">
                      {p.accountDetails?.iban || p.accountDetails?.stcPayNumber || '-'}
                      {p.accountDetails?.bankName && ` (${p.accountDetails.bankName})`}
                    </td>
                    <td className="p-4 text-[#999999]">
                      {new Date(p.requestedAt).toLocaleDateString('ar-SA')}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          p.status === 'processed'
                            ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                            : 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20'
                        }`}
                      >
                        {p.status === 'processed' ? 'تم التحويل' : 'معلق'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      {p.status === 'pending' ? (
                        <button
                          onClick={() => setSelectedPayout(p)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold transition text-xs shadow-sm"
                        >
                          تأكيد التحويل
                        </button>
                      ) : (
                        <span className="text-[#999999] text-[11px]">
                          المرجع: {p.transactionReference || 'مكتمل'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm & Process Modal */}
      {selectedPayout && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95">
            <h3 className="text-lg font-black text-[#111111]">
              تأكيد إرسال مستحقات المعلم: {selectedPayout.teacherId?.name}
            </h3>
            <div className="p-3 bg-[#FAF3EA] rounded-xl border border-[#C8802E]/20 text-xs text-[#111111] space-y-1">
              <div className="flex justify-between">
                <span>المبلغ المطلوب تحويله:</span>
                <span className="font-bold text-[#C8802E]">{selectedPayout.amount} {selectedPayout.currency}</span>
              </div>
              <div className="flex justify-between">
                <span>طريقة الدفع:</span>
                <span className="font-bold">{selectedPayout.payoutMethod === 'bank_transfer' ? 'تحويل بنكي' : 'STC Pay'}</span>
              </div>
              <div className="flex justify-between font-mono">
                <span>الآيبان / الجوال:</span>
                <span className="font-bold text-[#111111]">{selectedPayout.accountDetails?.iban || selectedPayout.accountDetails?.stcPayNumber}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#999999] leading-relaxed">
              * قم بتحويل المبلغ يدوياً عبر تطبيق البنك أو STC Pay، ثم أدخل الرقم المرجعي للتحويل أدناه ليتم خصم المبلغ تلقائياً من محفظة المعلم وإرسال إشعار فوري له.
            </p>

            <form onSubmit={handleProcessPayout} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#111111] font-bold mb-1">
                  الرقم المرجعي للتحويل البنكي (Transaction Reference)
                </label>
                <input
                  type="text"
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="مثال: REF-BANK-998822"
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 font-mono font-bold text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[#111111] font-bold mb-1">
                  ملاحظات إضافية (اختياري)
                </label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="ملاحظات الحوالة..."
                  className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-[#111111] focus:border-[#C8802E] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="submit"
                  disabled={processing}
                  className="flex-1 py-2.5 bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {processing ? t('loading') : 'تأكيد الإرسال وخصم الرصيد'}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const reason = window.prompt('سبب رفض طلب السحب وإعادة الرصيد للمعلم:');
                    if (reason === null) return;
                    setProcessing(true);
                    try {
                      await axiosClient.put(`/financial/payouts/${selectedPayout._id}/reject`, {
                        rejectionReason: reason,
                      });
                      setSelectedPayout(null);
                      fetchFinancialData();
                    } catch (err) {
                      alert(err.message || 'فشل رفض الطلب');
                    } finally {
                      setProcessing(false);
                    }
                  }}
                  disabled={processing}
                  className="px-3 py-2.5 bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold rounded-xl transition border border-rose-200"
                >
                  رفض
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedPayout(null)}
                  className="px-3.5 py-2.5 bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold rounded-xl transition"
                >
                  {t('cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
