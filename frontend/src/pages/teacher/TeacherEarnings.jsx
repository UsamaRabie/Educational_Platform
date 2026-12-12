import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useToast } from '../../contexts/ToastContext.jsx';
import {
  Wallet,
  ArrowUpRight,
  Clock,
  CheckCircle,
  FileText,
  DollarSign,
  AlertCircle,
} from 'lucide-react';

export const TeacherEarnings = () => {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Request Payout Modal
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('bank_transfer');
  const [bankName, setBankName] = useState('مصرف الراجحي');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [iban, setIban] = useState('');
  const [stcPayNumber, setStcPayNumber] = useState('');
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [modalMessage, setModalMessage] = useState('');

  const fetchWalletData = async () => {
    try {
      const res = await axiosClient.get('/financial/my-wallet');
      setWallet(res.data.wallet);
      setTransactions(res.data.transactions || []);
      setPayouts(res.data.payouts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWalletData();
  }, []);

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    setPayoutLoading(true);
    setModalMessage('');

    try {
      const accountDetails = {
        bankName,
        accountHolderName,
        iban,
        stcPayNumber,
      };

      await axiosClient.post('/financial/request-payout', {
        amount: Number(payoutAmount),
        payoutMethod,
        accountDetails,
      });

      setModalMessage('تم تقديم طلب السحب بنجاح للإدارة!');
      toast.success('تم تقديم طلب السحب بنجاح للإدارة وتحديث رصيد المحفظة! 💰');
      setTimeout(() => {
        setShowPayoutModal(false);
        setModalMessage('');
        fetchWalletData();
      }, 1200);
    } catch (err) {
      toast.error(err.message || 'فشل تقديم طلب السحب');
    } finally {
      setPayoutLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111]">{t('myEarnings')}</h1>
          <p className="text-xs text-[#999999] mt-0.5">
            كشف حساب المحفظة المالية ومتابعة المستحقات وطلبات السحب
          </p>
        </div>

        <button
          onClick={() => setShowPayoutModal(true)}
          disabled={!wallet || wallet.availableBalance <= 0}
          className="px-5 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm flex items-center gap-2 transition disabled:opacity-50"
        >
          <ArrowUpRight className="w-4 h-4" />
          <span>{t('requestPayout')}</span>
        </button>
      </div>

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] sm:text-xs text-[#999999] font-medium">{t('availableBalance')}</span>
          <div className="text-xl sm:text-3xl font-black text-[#C8802E]">
            {wallet?.availableBalance || 0} {wallet?.currency || 'SAR'}
          </div>
          <span className="text-[10px] sm:text-[11px] text-[#34A853] font-bold block pt-1">
            ● متاح للتحويل فوراً
          </span>
        </div>

        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] sm:text-xs text-[#999999] font-medium">{t('totalEarned')}</span>
          <div className="text-lg sm:text-2xl font-black text-[#111111]">
            {wallet?.totalEarned || 0} {wallet?.currency || 'SAR'}
          </div>
          <span className="text-[10px] sm:text-[11px] text-[#999999] block pt-1">إجمالي صافي الأرباح</span>
        </div>

        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] sm:text-xs text-[#999999] font-medium">{t('pendingBalance')}</span>
          <div className="text-lg sm:text-2xl font-black text-[#C8802E]">
            {wallet?.pendingBalance || 0} {wallet?.currency || 'SAR'}
          </div>
          <span className="text-[10px] sm:text-[11px] text-[#999999] block pt-1">طلبات قيد المعالجة</span>
        </div>

        <div className="p-4 sm:p-6 rounded-2xl bg-white border border-[#E8E8E8] shadow-sm space-y-1">
          <span className="text-[11px] sm:text-xs text-[#999999] font-medium">إجمالي المسحوبات</span>
          <div className="text-lg sm:text-2xl font-black text-[#111111]">
            {wallet?.totalWithdrawn || 0} {wallet?.currency || 'SAR'}
          </div>
          <span className="text-[10px] sm:text-[11px] text-[#999999] block pt-1">محولة لحسابك البنكي</span>
        </div>
      </div>

      {/* Transactions & Payouts Tabs / Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Completed Lesson Transactions */}
        <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
          <h3 className="font-black text-sm text-[#111111] flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#C8802E]" />
            <span>سجل أرباح الحصص المكتملة</span>
          </h3>

          <div className="divide-y divide-[#E8E8E8] text-xs">
            {transactions.length === 0 ? (
              <div className="p-6 text-center text-[#999999]">لا توجد حركات أرباح مسجلة بعد</div>
            ) : (
              transactions.map((tx) => (
                <div key={tx._id} className="py-3 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#111111] block">
                      {tx.notes || 'أرباح درس مكتمل'}
                    </span>
                    <span className="text-[10px] text-[#999999] font-mono">
                      {tx.transactionNumber} • {new Date(tx.createdAt).toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-black text-[#C8802E] text-sm">
                      +{tx.teacherNetEarnings || tx.amount} {tx.currency}
                    </span>
                    <span className="text-[10px] text-[#999999] block">
                      (العمولة: {tx.platformCommission} {tx.currency})
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Payout Requests History */}
        <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
          <h3 className="font-black text-sm text-[#111111] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C8802E]" />
            <span>سجل طلبات السحب والتحويل</span>
          </h3>

          <div className="divide-y divide-[#E8E8E8] text-xs">
            {payouts.length === 0 ? (
              <div className="p-6 text-center text-[#999999]">لا توجد طلبات سحب سابقة</div>
            ) : (
              payouts.map((p) => (
                <div key={p._id} className="py-3 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#111111] block">
                      سحب {p.amount} {p.currency}
                    </span>
                    <span className="text-[10px] text-[#999999] font-mono">
                      {p.payoutNumber} • {new Date(p.requestedAt).toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      p.status === 'processed'
                        ? 'bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20'
                        : p.status === 'pending'
                        ? 'bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {p.status === 'processed' ? 'تم التحويل' : p.status === 'pending' ? 'قيد المراجعة' : p.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Request Payout Modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E8E8] max-w-md w-full p-6 shadow-xl relative space-y-4 animate-in fade-in zoom-in-95">
            <h3 className="text-lg font-black text-[#111111]">{t('requestPayout')}</h3>
            <p className="text-xs text-[#999999]">
              الرصيد المتاح للسحب حالياً: {wallet?.availableBalance || 0} {wallet?.currency || 'SAR'}
            </p>

            {modalMessage ? (
              <div className="p-4 bg-[#EAF7ED] text-[#34A853] border border-[#34A853]/20 text-xs font-bold rounded-xl text-center">
                {modalMessage}
              </div>
            ) : (
              <form onSubmit={handleRequestPayout} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    المبلغ المطلوب سحبه
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={wallet?.availableBalance || 0}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="مثال: 500"
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-bold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    {t('payoutMethod')}
                  </label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value)}
                    className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                  >
                    <option value="bank_transfer">{t('bankTransfer')}</option>
                    <option value="stc_pay">{t('stcPay')}</option>
                  </select>
                </div>

                {payoutMethod === 'bank_transfer' ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">اسم البنك</label>
                      <input
                        type="text"
                        required
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">
                        اسم صاحب الحساب
                      </label>
                      <input
                        type="text"
                        required
                        value={accountHolderName}
                        onChange={(e) => setAccountHolderName(e.target.value)}
                        placeholder="مطابق للهوية الوطنية"
                        className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-semibold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">رقم الآيبان (IBAN)</label>
                      <input
                        type="text"
                        required
                        value={iban}
                        onChange={(e) => setIban(e.target.value)}
                        placeholder="SA..."
                        dir="ltr"
                        className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-mono font-bold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      رقم جوال STC Pay
                    </label>
                    <input
                      type="tel"
                      required
                      value={stcPayNumber}
                      onChange={(e) => setStcPayNumber(e.target.value)}
                      placeholder="+9665..."
                      className="w-full bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl p-2.5 text-xs font-mono font-bold text-[#111111] focus:outline-none focus:border-[#C8802E]"
                    />
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={payoutLoading}
                    className="flex-1 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white font-bold text-xs shadow-sm transition disabled:opacity-50"
                  >
                    {payoutLoading ? t('loading') : 'إرسال طلب السحب'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPayoutModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#F7F7F7] hover:bg-[#E8E8E8] text-[#111111] font-bold text-xs transition"
                  >
                    {t('cancel')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
