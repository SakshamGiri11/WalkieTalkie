import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '../lib/api';
import { createActiveSpeakerMonitor } from '../lib/activeSpeaker';
import { soundCues } from '../lib/soundCues';
import { MeshTransport } from '../lib/webrtc/MeshTransport';
import type { MediaTransport } from '../lib/webrtc/MediaTransport';
import type {
  EphemeralChatMessage,
  FloatingReaction,
  ParticipantMediaState,
  PeerConnectionStats,
  ReactionEmoji,
  RoomParticipant,
} from '../types';

interface UseWalkieCallParams {
  roomCode: string;
  displayName: string;
  localStream: MediaStream | null;
  initialMediaState: ParticipantMediaState;
  enabled: boolean;
}

interface JoinAckResponse {
  ok: boolean;
  error?: string;
  maxParticipants?: number;
  message?: string;
  roomCode?: string;
  self?: RoomParticipant;
  participants?: RoomParticipant[];
  messages?: EphemeralChatMessage[];
  iceServers?: RTCIceServer[];
}

export function useWalkieCall({
  roomCode,
  displayName,
  localStream,
  initialMediaState,
  enabled,
}: UseWalkieCallParams) {
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'full' | 'error'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string>('');
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peerStats, setPeerStats] = useState<Record<string, PeerConnectionStats>>({});
  const [messages, setMessages] = useState<EphemeralChatMessage[]>([]);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [localSpeaking, setLocalSpeaking] = useState<boolean>(false);

  const socketRef = useRef<Socket | null>(null);
  const transportRef = useRef<MediaTransport | null>(null);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const initialMediaRef = useRef<ParticipantMediaState>(initialMediaState);
  localStreamRef.current = localStream;

  // Keep transport updated if localStream changes
  useEffect(() => {
    transportRef.current?.setLocalStream(localStream);
  }, [localStream]);

  // Monitor local microphone energy for active speaker glow
  useEffect(() => {
    if (!enabled || !localStream) {
      setLocalSpeaking(false);
      return;
    }

    const stopMonitor = createActiveSpeakerMonitor(localStream, (speaking) => {
      setLocalSpeaking(speaking);
      socketRef.current?.emit('media-state-update', { isSpeaking: speaking });
    });

    return () => {
      stopMonitor();
    };
  }, [enabled, localStream]);

  const teardownCall = useCallback(() => {
    transportRef.current?.disconnectAll();
    transportRef.current = null;

    if (socketRef.current) {
      socketRef.current.emit('leave-room');
      socketRef.current.removeAllListeners();
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    // Wipe ephemeral chat & transient call state immediately on disconnect
    setParticipants([]);
    setRemoteStreams({});
    setPeerStats({});
    setMessages([]);
    setReactions([]);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let unmounted = false;
    setConnectionStatus('connecting');
    setErrorMessage(null);

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (unmounted) return;
      setSelfId(socket.id || '');

      socket.emit(
        'join-room',
        {
          roomCode,
          name: displayName,
          mediaState: initialMediaRef.current,
        },
        async (res: JoinAckResponse) => {
          if (unmounted) return;

          if (!res?.ok) {
            if (res?.error === 'ROOM_FULL') {
              setConnectionStatus('full');
            } else {
              setConnectionStatus('error');
            }
            setErrorMessage(res?.message || 'Unable to join channel.');
            return;
          }

          setConnectionStatus('connected');
          setParticipants(res.participants || []);
          setMessages(res.messages || []);

          // Clean up any previous transport before creating a fresh one on reconnect
          transportRef.current?.disconnectAll();
          transportRef.current = null;

          const transport = new MeshTransport(
            socket.id || '',
            socket,
            res.iceServers || [{ urls: 'stun:stun.l.google.com:19302' }],
            {
              onRemoteStream: (peerId, stream) => {
                setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
              },
              onRemoteStreamRemoved: (peerId) => {
                setRemoteStreams((prev) => {
                  const next = { ...prev };
                  delete next[peerId];
                  return next;
                });
              },
              onPeerStats: (peerId, stats) => {
                setPeerStats((prev) => ({ ...prev, [peerId]: stats }));
              },
            },
          );

          transport.setLocalStream(localStreamRef.current);
          transportRef.current = transport;

          // Initiate WebRTC offers to participants already in the room
          for (const peer of res.participants || []) {
            await transport.connectPeer(peer.socketId, true);
          }

          soundCues.playJoin();
        },
      );
    });

    socket.on('connect_error', () => {
      if (unmounted) return;
      setConnectionStatus('error');
      setErrorMessage('Could not reach WalkieTalkie signaling server.');
    });

    socket.on('user-joined', async ({ participant }: { participant: RoomParticipant }) => {
      if (unmounted) return;
      setParticipants((prev) => {
        if (prev.some((p) => p.socketId === participant.socketId)) return prev;
        return [...prev, participant];
      });
      soundCues.playJoin();
      await transportRef.current?.connectPeer(participant.socketId, false);
    });

    socket.on('user-left', ({ socketId }: { socketId: string }) => {
      if (unmounted) return;
      setParticipants((prev) => prev.filter((p) => p.socketId !== socketId));
      setPeerStats((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
      transportRef.current?.removePeer(socketId);
      soundCues.playLeave();
    });

    socket.on(
      'webrtc-offer',
      async ({
        fromSocketId,
        description,
      }: {
        fromSocketId: string;
        description: RTCSessionDescriptionInit;
      }) => {
        await transportRef.current?.handleOffer(fromSocketId, description);
      },
    );

    socket.on(
      'webrtc-answer',
      async ({
        fromSocketId,
        description,
      }: {
        fromSocketId: string;
        description: RTCSessionDescriptionInit;
      }) => {
        await transportRef.current?.handleAnswer(fromSocketId, description);
      },
    );

    socket.on(
      'webrtc-ice-candidate',
      async ({
        fromSocketId,
        candidate,
      }: {
        fromSocketId: string;
        candidate: RTCIceCandidateInit;
      }) => {
        await transportRef.current?.handleIceCandidate(fromSocketId, candidate);
      },
    );

    socket.on(
      'participant-media-updated',
      ({
        socketId,
        mediaState,
      }: {
        socketId: string;
        mediaState: ParticipantMediaState;
      }) => {
        setParticipants((prev) =>
          prev.map((p) =>
            p.socketId === socketId ? { ...p, mediaState } : p,
          ),
        );
      },
    );

    socket.on(
      'reaction-received',
      (payload: Omit<FloatingReaction, 'xPercent'>) => {
        const reaction: FloatingReaction = {
          ...payload,
          xPercent: 18 + Math.random() * 64,
        };
        setReactions((prev) => [...prev.slice(-18), reaction]);
        window.setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
        }, 2500);
      },
    );

    socket.on('chat-message-received', (message: EphemeralChatMessage) => {
      setMessages((prev) => [...prev.slice(-199), message]);
    });

    return () => {
      unmounted = true;
      teardownCall();
    };
  }, [displayName, enabled, roomCode, teardownCall]);

  const broadcastMediaState = useCallback(
    (patch: Partial<ParticipantMediaState>) => {
      socketRef.current?.emit('media-state-update', patch);
    },
    [],
  );

  const replaceTransportTrack = useCallback(
    async (kind: 'audio' | 'video', track: MediaStreamTrack | null) => {
      await transportRef.current?.replaceTrack(kind, track);
    },
    [],
  );

  const sendReaction = useCallback((emoji: ReactionEmoji) => {
    socketRef.current?.emit('send-reaction', { emoji });
  }, []);

  const sendChatMessage = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    socketRef.current?.emit('send-chat-message', { text: clean });
  }, []);

  return {
    connectionStatus,
    errorMessage,
    selfId,
    participants,
    remoteStreams,
    peerStats,
    messages,
    reactions,
    localSpeaking,
    broadcastMediaState,
    replaceTransportTrack,
    sendReaction,
    sendChatMessage,
    teardownCall,
  };
}
