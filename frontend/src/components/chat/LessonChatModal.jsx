import React, { useState, useEffect, useRef } from 'react';
import axiosClient from '../../api/axiosClient.js';
import { useSocket } from '../../contexts/SocketContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { format12Hour, formatSlotRange12Hour } from '../../utils/timeUtils.js';
import {
  X,
  Send,
  Loader2,
  Calendar,
  Clock,
  User,
  MessageSquare,
  Check,
  CheckCheck,
} from 'lucide-react';

export const LessonChatModal = ({ isOpen, onClose, booking, currentUser }) => {
  const { socket } = useSocket();
  const { lang } = useLanguage();
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch chat history
  const fetchMessages = async () => {
    if (!booking?._id) return;
    try {
      setLoading(true);
      const res = await axiosClient.get(`/chat/${booking._id}`);
      const list = Array.isArray(res) ? res : (res?.data || []);
      setMessages(list);
      setTimeout(scrollToBottom, 100);
    } catch (err) {
      console.error('Failed to load chat messages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && booking?._id) {
      fetchMessages();

      if (socket) {
        socket.emit('join_chat_channel', booking._id);

        const handleReconnect = () => {
          socket.emit('join_chat_channel', booking._id);
        };
        socket.on('connect', handleReconnect);

        const handleNewMessage = (msg) => {
          if (String(msg.bookingId) === String(booking._id)) {
            setMessages((prev) => {
              if (prev.some((m) => m._id === msg._id)) return prev;
              return [...prev, msg];
            });
            setTimeout(scrollToBottom, 50);
          }
        };

        socket.on('direct_chat_message', handleNewMessage);

        return () => {
          socket.emit('leave_chat_channel', booking._id);
          socket.off('connect', handleReconnect);
          socket.off('direct_chat_message', handleNewMessage);
        };
      }
    }
  }, [isOpen, booking?._id, socket]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  // Hook rules preserved: guard is evaluated after all hooks have been declared
  if (!isOpen || !booking) return null;

  const isCurrentStudent =
    currentUser?.role === 'student' ||
    String(booking?.studentId?._id || booking?.studentId) === String(currentUser?._id);
  const otherUser = isCurrentStudent ? booking?.teacherId : booking?.studentId;
  const otherRoleTitle = isCurrentStudent ? 'معلم المادة' : 'الطالب';
  const otherName = otherUser?.name || (isCurrentStudent ? 'المعلم' : 'الطالب');
  const otherAvatar =
    otherUser?.avatar ||
    (isCurrentStudent
      ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
      : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150');

  const courseTitle = booking?.courseId?.name?.ar || booking?.courseId?.name || 'مقرر دراسي';
  const timeRange12h = formatSlotRange12Hour(booking?.startTime, booking?.endTime, 'ar');
  const dateFormatted = booking?.lessonDate ? new Date(booking.lessonDate).toLocaleDateString('ar-SA') : '';

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || sending) return;

    const messageText = inputMessage.trim();
    setInputMessage('');
    setSending(true);

    try {
      const res = await axiosClient.post(`/chat/${booking._id}`, {
        message: messageText,
      });

      if (res.data) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === res.data._id)) return prev;
          return [...prev, res.data];
        });
        setTimeout(scrollToBottom, 50);
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      // Restore input if sending failed
      setInputMessage(messageText);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in"
      dir="rtl"
    >
      <div className="bg-white rounded-3xl border border-[#E8E8E8] max-w-lg w-full h-[85vh] max-h-[640px] flex flex-col shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="p-4 bg-white border-b border-[#E8E8E8] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={otherAvatar}
                alt={otherName}
                className="w-11 h-11 rounded-2xl object-cover border border-[#E8E8E8] bg-[#FAF3EA]"
              />
              <span className="w-3 h-3 rounded-full bg-[#34A853] border-2 border-white absolute -bottom-0.5 -right-0.5" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-[#111111]">{otherName}</h3>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FAF3EA] text-[#C8802E] border border-[#C8802E]/20">
                  {otherRoleTitle}
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#999999] mt-0.5">
                <span className="font-medium text-[#111111]">{courseTitle}</span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#C8802E]" />
                  {dateFormatted}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3 text-[#C8802E]" />
                  {timeRange12h}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#999999] hover:bg-[#F7F7F7] hover:text-[#111111] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chat Messages Body */}
        <div className="flex-1 bg-[#F7F7F7] p-4 overflow-y-auto space-y-3">
          {/* Welcome Card */}
          <div className="bg-white rounded-2xl border border-[#E8E8E8] p-3.5 text-center text-xs text-[#999999] shadow-2xs space-y-1">
            <div className="flex items-center justify-center gap-1.5 text-[#C8802E] font-bold text-xs">
              <MessageSquare className="w-4 h-4" />
              <span>محادثة التنسيق المباشر للحصة</span>
            </div>
            <p className="text-[11px]">
              يمكنكم هنا الاتفاق على محاور الحصة، إرسال ملفات الشرح، وتنسيق كافة التفاصيل قبل أو بعد موعد الحصة.
            </p>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[#999999] flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#C8802E]" />
              <span>جاري تحميل المحادثة...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#999999]">
              لا توجد رسائل سابقة. ابدأ المحادثة الآن لإرسال رسالة ترحيبية أو التنسيق للحصة!
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = String(msg.senderId?._id || msg.senderId) === String(currentUser?._id);
              const timeDisplay = format12Hour(new Date(msg.createdAt), 'ar');

              return (
                <div
                  key={msg._id}
                  className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                      isMine
                        ? 'bg-[#C8802E] text-white rounded-tr-xs'
                        : 'bg-white text-[#111111] border border-[#E8E8E8] rounded-tl-xs'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                  </div>

                  <div className="flex items-center gap-1.5 px-1 pt-1 text-[10px] text-[#999999]">
                    <span>{timeDisplay}</span>
                    {isMine && (
                      <span>
                        {msg.read ? (
                          <CheckCheck className="w-3.5 h-3.5 text-[#34A853]" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-[#999999]" />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={handleSendMessage}
          className="p-3 bg-white border-t border-[#E8E8E8] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="اكتب رسالتك هنا..."
            className="flex-1 bg-[#F7F7F7] border border-[#E8E8E8] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#C8802E] transition"
          />

          <button
            type="submit"
            disabled={!inputMessage.trim() || sending}
            className="p-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white transition disabled:opacity-40 shadow-xs"
            title="إرسال"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4 rtl:rotate-180" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
