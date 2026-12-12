import React, { useState, useEffect } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { Star, MessageSquare } from 'lucide-react';

export const TeacherReviews = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await axiosClient.get(`/reviews/teacher/${user._id}`);
        setReviews(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (user?._id) fetchReviews();
  }, [user]);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#111111]">تقييمات وآراء الطلاب</h1>
        <p className="text-xs text-[#999999] mt-0.5">
          مراجعات وتجارب الطلاب بعد إتمام الدروس والحصص الخصوصية
        </p>
      </div>

      {/* Summary Score Card */}
      <div className="p-6 bg-white rounded-2xl border border-[#E8E8E8] shadow-sm flex items-center gap-6">
        <div className="text-center border-l border-[#E8E8E8] pl-6">
          <div className="text-4xl font-black text-[#C8802E]">{avgRating}</div>
          <div className="flex items-center gap-1 justify-center my-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} className="w-4 h-4 fill-[#C8802E] text-[#C8802E]" />
            ))}
          </div>
          <span className="text-[10px] text-[#999999] font-bold">{reviews.length} تقييم</span>
        </div>

        <p className="text-xs text-[#999999] leading-relaxed max-w-lg">
          تعتمد المنصة على التقييمات الحقيقية والموثقة بعد كل حصة لتسليط الضوء على جودة التدريس ودقة المواعيد.
        </p>
      </div>

      {/* Reviews List */}
      <div className="bg-white rounded-2xl border border-[#E8E8E8] p-6 shadow-sm space-y-4">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#999999]">{t('loading')}</div>
        ) : reviews.length === 0 ? (
          <div className="p-8 text-center text-[#999999] text-xs">لا توجد مراجعات مسجلة بعد</div>
        ) : (
          <div className="divide-y divide-[#E8E8E8]">
            {reviews.map((r) => (
              <div key={r._id} className="py-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-[#111111]">
                      {r.studentId?.name || 'طالب مجهول'}
                    </span>
                    <span className="text-[10px] text-[#999999]">
                      {new Date(r.createdAt).toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[#C8802E] text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-[#C8802E] text-[#C8802E]" />
                    <span>{r.rating} / 5</span>
                  </div>
                </div>
                <p className="text-xs text-[#111111] leading-relaxed bg-[#F7F7F7] border border-[#E8E8E8] p-3 rounded-xl">
                  {r.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
