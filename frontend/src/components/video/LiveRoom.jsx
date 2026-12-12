import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useLanguage } from '../../contexts/LanguageContext.jsx';
import { useSocket } from '../../contexts/SocketContext.jsx';
import axiosClient from '../../api/axiosClient.js';
import { Whiteboard } from './Whiteboard.jsx';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Share2,
  PhoneOff,
  Maximize,
  Minimize,
  MessageSquare,
  PenTool,
  Info,
  Send,
  Users,
  Shield,
  Clock,
  LogOut,
} from 'lucide-react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export const LiveRoom = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { socket } = useSocket();

  // Session & Media States
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roleInRoom, setRoleInRoom] = useState('');

  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // connecting, connected, disconnected

  // UI Tabs & Duration
  const [activeTab, setActiveTab] = useState('chat'); // chat | whiteboard | details
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);

  // References
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const roomContainerRef = useRef(null);
  const iceCandidatesQueueRef = useRef([]);
  const pendingOfferRef = useRef(null);
  const remoteMediaStreamRef = useRef(null);
  const offerTimeoutRef = useRef(null);

  // 1. Fetch & Authorize Room Session
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const res = await axiosClient.get(`/live/room/${roomId}`);
        setSession(res.data);
        setRoleInRoom(res.roleInRoom);
        if (res.data.chatMessages) {
          setChatMessages(res.data.chatMessages);
        }

        // Notify backend of joining
        await axiosClient.post(`/live/room/${roomId}/join`);
      } catch (err) {
        setError(err.message || 'فشل التحقق من صلاحية دخول قاعة الدرس');
      } finally {
        setLoading(false);
      }
    };

    fetchSession();
  }, [roomId]);

  // 2. Initialize WebRTC and Local Media Stream
  useEffect(() => {
    if (!session || !socket) return;

    let isMounted = true;
    remoteMediaStreamRef.current = new MediaStream();

    const drainIceCandidates = async () => {
      const pc = peerConnectionRef.current;
      if (!pc || !pc.remoteDescription) return;
      while (iceCandidatesQueueRef.current.length > 0) {
        const candidate = iceCandidatesQueueRef.current.shift();
        try {
          await pc.addIceCandidate(candidate);
        } catch (err) {
          console.warn('[WebRTC] Error adding queued ICE candidate:', err);
        }
      }
    };

    const createPeerConnection = () => {
      if (peerConnectionRef.current) {
        try {
          peerConnectionRef.current.close();
        } catch (e) {}
      }

      const pc = new RTCPeerConnection(ICE_SERVERS);
      peerConnectionRef.current = pc;
      iceCandidatesQueueRef.current = [];

      // Attach local stream tracks
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // Handle incoming remote media
      pc.ontrack = (event) => {
        console.log('[WebRTC] Incoming remote track:', event.track.kind);
        let stream = (event.streams && event.streams[0]) || remoteMediaStreamRef.current;
        if (!stream.getTracks().includes(event.track)) {
          stream.addTrack(event.track);
        }
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
          remoteVideoRef.current.play().catch((err) => {
            console.warn('[WebRTC] Autoplay prevented:', err);
          });
        }
        setConnectionStatus('connected');
      };

      // Handle local ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('send_ice_candidate', {
            roomId,
            candidate: event.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        console.log('[WebRTC] Connection state:', pc.connectionState);
        if (pc.connectionState === 'connected') {
          setConnectionStatus('connected');
        } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setConnectionStatus('disconnected');
        }
      };

      return pc;
    };

    const makeOffer = async () => {
      let pc = peerConnectionRef.current;
      if (!pc) {
        pc = createPeerConnection();
      }
      try {
        console.log('[WebRTC] Creating and sending offer...');
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        socket.emit('send_offer', { roomId, sdp: pc.localDescription });
      } catch (err) {
        console.error('[WebRTC] Failed to create offer:', err);
      }
    };

    const handleReceiveOffer = async ({ sdp }) => {
      let pc = peerConnectionRef.current;
      if (!pc) {
        console.log('[WebRTC] Buffering incoming offer while local stream initializes...');
        pendingOfferRef.current = sdp;
        return;
      }

      try {
        console.log('[WebRTC] Received offer, setting remote description...');
        if (pc.signalingState !== 'stable') {
          console.warn('[WebRTC] Signaling state not stable, rolling back local description:', pc.signalingState);
          await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
        }
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await drainIceCandidates();

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('send_answer', { roomId, sdp: pc.localDescription });
        console.log('[WebRTC] Answer created and sent');
      } catch (err) {
        console.error('[WebRTC] Failed to handle offer:', err);
      }
    };

    const handleReceiveAnswer = async ({ sdp }) => {
      const pc = peerConnectionRef.current;
      if (!pc) return;
      try {
        console.log('[WebRTC] Received answer, setting remote description...');
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await drainIceCandidates();
      } catch (err) {
        console.error('[WebRTC] Failed to handle answer:', err);
      }
    };

    const handleReceiveIceCandidate = async ({ candidate }) => {
      if (!candidate) return;
      const pc = peerConnectionRef.current;
      const rtcCandidate = new RTCIceCandidate(candidate);
      if (pc && pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(rtcCandidate);
        } catch (err) {
          console.warn('[WebRTC] Error adding ICE candidate directly:', err);
        }
      } else {
        iceCandidatesQueueRef.current.push(rtcCandidate);
      }
    };

    const startLocalStream = async () => {
      try {
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
        } catch (err) {
          console.warn('getUserMedia failed, falling back to simulated stream:', err);
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 480;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, 0, 640, 480);
          ctx.fillStyle = '#C8802E';
          ctx.font = 'bold 24px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(user?.name || 'مستخدم', 320, 240);
          stream = canvas.captureStream(15);

          try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
              const audioCtx = new AudioContext();
              const osc = audioCtx.createOscillator();
              const dst = osc.connect(audioCtx.createMediaStreamDestination());
              osc.start();
              const audioTrack = dst.stream.getAudioTracks()[0];
              if (audioTrack) {
                audioTrack.enabled = false;
                stream.addTrack(audioTrack);
              }
            }
          } catch (audioErr) {
            console.warn('Could not create simulated audio track:', audioErr);
          }
        }

        if (!isMounted) return;
        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        // Initialize PeerConnection
        createPeerConnection();

        // Join lesson room on socket
        socket.emit('join_lesson_room', { roomId, user });

        // If an offer arrived before local stream was ready, process it now
        if (pendingOfferRef.current) {
          const sdp = pendingOfferRef.current;
          pendingOfferRef.current = null;
          await handleReceiveOffer({ sdp });
        }
      } catch (err) {
        console.error('Fatal media setup error:', err);
      }
    };

    startLocalStream();

    // 3. Socket event listeners for WebRTC signaling
    socket.on('peer_joined', async () => {
      console.log('[WebRTC] Peer joined room event');
      await makeOffer();
    });

    socket.on('peer_ready_for_offer', async () => {
      console.log('[WebRTC] Peer ready for offer event');
      const pc = peerConnectionRef.current;
      if (pc && (!pc.remoteDescription || pc.signalingState === 'stable')) {
        await makeOffer();
      }
    });

    socket.on('room_ready', ({ otherParticipantsCount }) => {
      console.log('[WebRTC] Room ready, other participants:', otherParticipantsCount);
      if (otherParticipantsCount > 0) {
        socket.emit('peer_ready_for_offer', { roomId });

        if (offerTimeoutRef.current) clearTimeout(offerTimeoutRef.current);
        offerTimeoutRef.current = setTimeout(() => {
          const pc = peerConnectionRef.current;
          if (pc && !pc.remoteDescription) {
            console.log('[WebRTC] Fallback initiating offer after timeout');
            makeOffer();
          }
        }, 2000);
      }
    });

    socket.on('receive_offer', handleReceiveOffer);
    socket.on('receive_answer', handleReceiveAnswer);
    socket.on('receive_ice_candidate', handleReceiveIceCandidate);

    socket.on('peer_disconnected', () => {
      console.log('[WebRTC] Peer disconnected');
      setConnectionStatus('disconnected');
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
      }
      remoteMediaStreamRef.current = new MediaStream();
      iceCandidatesQueueRef.current = [];
    });

    socket.on('receive_room_chat', (payload) => {
      setChatMessages((prev) => [...prev, payload]);
    });

    socket.on('lesson_ended_by_peer', () => {
      if (user?.role === 'student') {
        navigate('/student/lessons');
      } else if (user?.role === 'teacher') {
        navigate('/teacher/lessons');
      } else {
        navigate('/admin/dashboard');
      }
    });

    return () => {
      isMounted = false;
      if (offerTimeoutRef.current) clearTimeout(offerTimeoutRef.current);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
      socket.off('peer_joined');
      socket.off('peer_ready_for_offer');
      socket.off('room_ready');
      socket.off('receive_offer');
      socket.off('receive_answer');
      socket.off('receive_ice_candidate');
      socket.off('peer_disconnected');
      socket.off('receive_room_chat');
      socket.off('lesson_ended_by_peer');
    };
  }, [session, socket, roomId]);

  // Duration Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const remainder = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
  };

  // Media Controls
  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMicOn(audioTrack.enabled);
        socket?.emit('toggle_media', { roomId, type: 'audio', enabled: audioTrack.enabled });
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOn(videoTrack.enabled);
        socket?.emit('toggle_media', { roomId, type: 'video', enabled: videoTrack.enabled });
      }
    }
  };

  const toggleScreenShare = async () => {
    const pc = peerConnectionRef.current;
    if (!pc) return;

    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = screenStream;
        const screenTrack = screenStream.getVideoTracks()[0];

        const senders = pc.getSenders();
        const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(screenTrack);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
        }

        screenTrack.onended = () => {
          stopScreenSharing();
        };

        setIsScreenSharing(true);
      } catch (err) {
        console.error('Failed to share screen:', err);
      }
    } else {
      stopScreenSharing();
    }
  };

  const stopScreenSharing = () => {
    const pc = peerConnectionRef.current;
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (localStreamRef.current && pc) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      const senders = pc.getSenders();
      const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
      if (videoSender && videoTrack) {
        videoSender.replaceTrack(videoTrack);
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
    }
    setIsScreenSharing(false);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      roomContainerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !socket) return;

    socket.emit('send_room_chat', {
      roomId,
      message: chatInput.trim(),
      user,
    });

    setChatInput('');
  };

  const handleTemporaryLeave = async () => {
    try {
      if (socket) {
        socket.emit('leave_lesson_room', { roomId });
      }
      await axiosClient.post(`/live/room/${roomId}/leave`, { endLesson: false });
    } catch (err) {
      console.error(err);
    }

    if (user?.role === 'student') {
      navigate('/student/lessons');
    } else if (user?.role === 'teacher') {
      navigate('/teacher/lessons');
    } else {
      navigate('/admin/dashboard');
    }
  };

  const handlePermanentEnd = async () => {
    try {
      if (socket) {
        socket.emit('end_lesson_call', { roomId });
        socket.emit('leave_lesson_room', { roomId });
      }
      await axiosClient.post(`/live/room/${roomId}/leave`, { endLesson: true });
    } catch (err) {
      console.error(err);
    }

    if (user?.role === 'student') {
      navigate('/student/lessons');
    } else if (user?.role === 'teacher') {
      navigate('/teacher/lessons');
    } else {
      navigate('/admin/dashboard');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-4">
        <div className="w-12 h-12 border-4 border-[#C8802E] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold">{t('connectingToPeer')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white p-4">
        <div className="max-w-md w-full bg-slate-800 p-6 rounded-2xl border border-rose-500/30 text-center space-y-4">
          <Shield className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold">غير مصرح بدخول القاعة</h2>
          <p className="text-xs text-slate-300 leading-relaxed">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-xl bg-[#C8802E] hover:bg-[#B36E22] text-white text-xs font-bold transition"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={roomContainerRef}
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <header className="min-h-14 bg-slate-900/90 border-b border-slate-800 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#34A853] animate-pulse shrink-0" />
            <h1 className="font-bold text-xs sm:text-sm text-slate-100 truncate">{t('liveClassroom')}</h1>
          </div>
          <span className="hidden md:inline-block px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 text-xs shrink-0">
            {roomId}
          </span>
          <span
            className={`hidden sm:inline-flex shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
              connectionStatus === 'connected'
                ? 'bg-[#34A853]/20 text-[#34A853] border border-[#34A853]/30'
                : 'bg-[#C8802E]/20 text-[#C8802E] border border-[#C8802E]/30'
            }`}
          >
            {connectionStatus === 'connected' ? t('peerConnected') : t('connectingToPeer')}
          </span>
        </div>

        {/* Timer */}
        <div className="flex items-center gap-2 px-2 sm:px-3 py-1 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-[#C8802E] shrink-0">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatTimer(elapsedSeconds)}</span>
        </div>

        {/* Right Header Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Temporary Leave */}
          <button
            type="button"
            onClick={handleTemporaryLeave}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700"
            title="مغادرة القاعة مؤقتاً (يمكنك العودة إلى الدرس لاحقاً)"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">مغادرة مؤقتة</span>          </button>

          {/* End Lesson Permanently: only the teacher (or an admin) may end and settle the lesson */}
          {(roleInRoom === 'teacher' || user?.role === 'admin') && (
            <button
              type="button"
              onClick={() => setIsEndModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-rose-600/30"
              title="إنهاء الحصة نهائياً واعتمادها"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إنهاء الحصة</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Classroom Area: Video Feeds + Collaborative Panel */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden p-3 gap-3">
        {/* Left Side: Video Grid */}
        <div className="flex-1 flex flex-col justify-between gap-3">
          {/* Main Remote Video View */}
          <div className="flex-1 relative bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden flex items-center justify-center min-h-[300px]">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            {connectionStatus !== 'connected' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 text-center p-4">
                <Users className="w-12 h-12 text-slate-600 mb-2 animate-bounce" />
                <p className="text-sm font-semibold text-slate-300">
                  بانتظار انضمام الطرف الآخر إلى الدرس...
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  شارك معرف الغرفة أو تأكد من موعد الدرس المحدد
                </p>
              </div>
            )}

            {/* Remote User Label */}
            <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur px-3 py-1 rounded-lg text-xs font-semibold text-white border border-slate-700">
              {roleInRoom === 'teacher'
                ? `الطالب: ${session?.studentId?.name || 'الطالب'}`
                : `المعلم: ${session?.teacherId?.name || 'المعلم'}`}
            </div>

            {/* Local Video Picture-in-Picture */}
            <div className="absolute top-3 right-3 w-28 sm:w-48 aspect-video bg-slate-950 rounded-xl overflow-hidden border-2 border-slate-700 shadow-xl">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <div
                className="absolute bottom-1 left-1 right-1 bg-black/60 px-1.5 py-0.5 rounded text-[10px] text-white truncate whitespace-nowrap text-center"
                title={`أنت (${user?.name || ''})`}
                aria-label={`أنت (${user?.name || ''})`}
              >
                أنت ({user?.name})
              </div>
            </div>
          </div>

          {/* Bottom Floating Video Controls Bar */}
          <div className="h-16 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 flex items-center justify-center gap-3 shrink-0 backdrop-blur">
            {/* Mic */}
            <button
              onClick={toggleMic}
              className={`p-3 rounded-xl transition ${
                isMicOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'
              }`}
              title={isMicOn ? t('muteMic') : t('unmuteMic')}
            >
              {isMicOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            {/* Camera */}
            <button
              onClick={toggleVideo}
              className={`p-3 rounded-xl transition ${
                isVideoOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-rose-600 text-white'
              }`}
              title={isVideoOn ? t('turnOffCamera') : t('turnOnCamera')}
            >
              {isVideoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>

            {/* Screen Share */}
            <button
              onClick={toggleScreenShare}
              className={`p-3 rounded-xl transition ${
                isScreenSharing ? 'bg-[#C8802E] text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
              title={isScreenSharing ? t('stopShareScreen') : t('shareScreen')}
            >
              <Share2 className="w-5 h-5" />
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white transition"
              title="ملء الشاشة"
            >
              {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
            </button>

            {/* Disconnect / Temporary Leave Button */}
            <button
              type="button"
              onClick={handleTemporaryLeave}
              className="p-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition shadow-lg shadow-rose-600/30"
              title="مغادرة القاعة مؤقتاً (يمكنك العودة في أي وقت)"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Right Side: Tabbed Interactive Panel (Chat, Whiteboard, Info) */}
        <div className="w-full lg:w-96 bg-slate-900 rounded-2xl border border-slate-800 flex flex-col overflow-hidden shrink-0 h-[360px] lg:h-auto">
          {/* Tab Navigation Header */}
          <div className="flex border-b border-slate-800 bg-slate-900/50 p-1">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition ${
                activeTab === 'chat'
                  ? 'bg-[#C8802E] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{t('chatTab')}</span>
            </button>
            <button
              onClick={() => setActiveTab('whiteboard')}
              className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition ${
                activeTab === 'whiteboard'
                  ? 'bg-[#C8802E] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{t('whiteboardTab')}</span>
            </button>
            <button
              onClick={() => setActiveTab('details')}
              className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition ${
                activeTab === 'details'
                  ? 'bg-[#C8802E] text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>{t('detailsTab')}</span>
            </button>
          </div>

          {/* Tab Contents */}
          <div className="flex-1 overflow-hidden p-3 flex flex-col">
            {/* 1. Chat Tab */}
            {activeTab === 'chat' && (
              <div className="flex-1 flex flex-col justify-between overflow-hidden">
                <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                      لا توجد رسائل بعد. ابدأ المحادثة الآن!
                    </div>
                  ) : (
                    chatMessages.map((msg, index) => {
                      const isMe = String(msg.senderId) === String(user?._id);
                      return (
                        <div
                          key={index}
                          className={`p-2.5 rounded-xl max-w-[85%] ${
                            isMe
                              ? 'ml-auto bg-[#C8802E] text-white'
                              : 'mr-auto bg-slate-800 text-slate-200 border border-slate-700'
                          }`}
                        >
                          <span className="block text-[10px] font-bold opacity-80 mb-0.5">
                            {msg.senderName}
                          </span>
                          <p className="leading-relaxed">{msg.message}</p>
                        </div>
                      );
                    })
                  )}
                </div>

                <form onSubmit={handleSendChat} className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t('typeMessage')}
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C8802E]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 bg-[#C8802E] hover:bg-[#B36E22] rounded-xl text-white transition text-xs font-bold"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}

            {/* 2. Whiteboard Tab */}
            {activeTab === 'whiteboard' && (
              <div className="flex-1 overflow-hidden">
                <Whiteboard socket={socket} roomId={roomId} />
              </div>
            )}

            {/* 3. Details Tab */}
            {activeTab === 'details' && (
              <div className="space-y-4 text-xs text-slate-300">
                <div className="p-3 bg-slate-800 rounded-xl border border-slate-700 space-y-2">
                  <h4 className="font-bold text-white text-sm">بيانات الجلسة</h4>
                  <div className="flex justify-between">
                    <span className="text-slate-400">المعلم:</span>
                    <span className="font-semibold text-white">{session?.teacherId?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">الطالب:</span>
                    <span className="font-semibold text-white">{session?.studentId?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">حالة الدرس:</span>
                    <span className="font-bold text-[#34A853]">{session?.status}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-800 rounded-xl border border-slate-700 space-y-1">
                  <span className="text-slate-400">ملاحظات الطالب:</span>
                  <p className="text-white italic">
                    {session?.bookingId?.studentNotes || 'لا توجد ملاحظات إضافية'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* End Lesson Permanent Confirmation Modal */}
      {isEndModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          dir="rtl"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center mx-auto">
              <PhoneOff className="w-7 h-7" />
            </div>

            <div>
              <h3 className="font-bold text-base text-white">تأكيد إنهاء الحصة نهائياً</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                هل أنت متأكد من رغبتك في إنهاء هذه الحصة نهائياً؟ بعد الإنهاء سيتم اعتماد الحصة وتحويل مستحقات المعلم، ولن يتمكن أي من الطرفين من إعادة فتح قاعة الدرس مرة أخرى.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handlePermanentEnd}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-md shadow-rose-600/30"
              >
                نعم، إنهاء الحصة الآن
              </button>
              <button
                type="button"
                onClick={() => setIsEndModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition border border-slate-700"
              >
                إلغاء والعودة للدرس
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
