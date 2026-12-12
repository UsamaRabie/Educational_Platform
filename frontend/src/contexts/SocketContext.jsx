import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import axiosClient from '../api/axiosClient.js';
import { Bell, X, ExternalLink } from 'lucide-react';

const SocketContext = createContext();

// Pleasant Web Audio synthesizer chime for incoming notifications
const playNotificationSound = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const notes = [587.33, 739.99, 880]; // D5, F#5, A5 chord notes
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + index * 0.1);

      gain.gain.setValueAtTime(0, ctx.currentTime + index * 0.1);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + index * 0.1 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + index * 0.1 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + index * 0.1);
      osc.stop(ctx.currentTime + index * 0.1 + 0.4);
    });
  } catch (err) {
    // Audio context may be restricted before user gesture
  }
};

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeToast, setActiveToast] = useState(null);

  // Initialize Socket connection. The handshake carries the httpOnly session
  // cookie, so the access token is never handled by JavaScript here.
  useEffect(() => {
    if (!user?._id) {
      setSocket(null);
      return undefined;
    }

    const socketUrl =
      import.meta.env.VITE_BACKEND_URL ||
      (typeof window !== 'undefined' && window.location.port === '5173'
        ? 'http://localhost:5000'
        : '/');

    const socketInstance = io(socketUrl, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 15,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('⚡ Socket.IO connected successfully to backend:', socketInstance.id);
    });

    socketInstance.on('connect_error', (err) => {
      console.warn('⚠️ Socket connection error, retrying:', err.message);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
    // Re-handshake whenever the signed-in user changes; a renewed access token is
    // picked up on the next connection attempt because it comes from the cookie.
  }, [user?._id]);

  // After the access token is renewed the live socket re-handshakes, so the
  // connection is bound to the current session and not to a revoked one.
  useEffect(() => {
    if (!socket) return undefined;
    const reconnect = () => {
      socket.disconnect();
      socket.connect();
    };
    window.addEventListener('alm:session-refreshed', reconnect);
    return () => window.removeEventListener('alm:session-refreshed', reconnect);
  }, [socket]);

  // Request browser Web Notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  // Fetch initial notifications and join personal user channel
  useEffect(() => {
    if (socket && user?._id) {
      socket.emit('join_user_channel');

      const fetchNotifications = async () => {
        try {
          const res = await axiosClient.get('/notifications');
          setNotifications(res.data || []);
          setUnreadCount(res.unreadCount || 0);
        } catch (err) {
          console.error('Failed to fetch notifications:', err.message);
        }
      };

      fetchNotifications();

      // Listen for incoming real-time notifications
      const handleNewNotification = (notif) => {
        playNotificationSound();

        setNotifications((prev) => [notif, ...prev]);
        setUnreadCount((prev) => prev + 1);

        const titleText = typeof notif.title === 'object' ? notif.title.ar || notif.title.en : notif.title;
        const msgText = typeof notif.message === 'object' ? notif.message.ar || notif.message.en : notif.message;

        // Show in-app banner toast
        setActiveToast({
          id: notif._id || Date.now(),
          title: titleText,
          message: msgText,
          link: notif.link,
        });

        // Trigger native phone / browser notification
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(titleText, {
              body: msgText,
              icon: 'https://cdn-icons-png.flaticon.com/512/3135/3135755.png',
              dir: 'rtl',
            });
          } catch (e) {
            console.error('Native notification error:', e);
          }
        }
      };

      socket.on('new_notification', handleNewNotification);

      return () => {
        socket.off('new_notification', handleNewNotification);
      };
    }
  }, [socket, user]);

  // Auto-dismiss in-app toast after 6 seconds
  useEffect(() => {
    if (activeToast) {
      const timer = setTimeout(() => {
        setActiveToast(null);
      }, 6500);
      return () => clearInterval(timer);
    }
  }, [activeToast]);

  const markAllRead = async () => {
    try {
      await axiosClient.put('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        unreadCount,
        markAllRead,
      }}
    >
      {children}

      {/* Real-time In-App Toast Alert (Mobile-optimized) */}
      {activeToast && (
        <div className="fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-50 max-w-sm w-full bg-white text-[#111111] p-4 rounded-2xl shadow-xl border border-[#E8E8E8] animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FAF3EA] text-[#C8802E] flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 animate-bounce" />
            </div>
            <div className="flex-1 overflow-hidden">
              <h4 className="text-xs font-bold text-[#111111]">{activeToast.title}</h4>
              <p className="text-[11px] text-[#999999] mt-0.5 leading-relaxed">
                {activeToast.message}
              </p>
              {activeToast.link && (
                <a
                  href={activeToast.link}
                  onClick={() => setActiveToast(null)}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C8802E] hover:underline mt-2"
                >
                  <span>عرض التفاصيل</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <button
              onClick={() => setActiveToast(null)}
              className="text-[#999999] hover:text-[#111111] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
