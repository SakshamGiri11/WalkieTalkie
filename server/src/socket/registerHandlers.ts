import type { Server, Socket } from 'socket.io';
import { getIceServers } from '../config/iceServers.js';
import {
  roomManager,
  type ParticipantMediaState,
  normalizeChannelCode,
  isValidChannelCode,
} from '../services/roomManager.js';

const ALLOWED_REACTIONS = new Set(['👍', '😂', '🔥', '❤️', '👏']);

interface SessionDescriptionPayload {
  type: 'offer' | 'answer' | 'pranswer' | 'rollback';
  sdp?: string;
}

interface IceCandidatePayload {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

interface JoinRoomPayload {
  roomCode: string;
  name: string;
  mediaState?: Partial<ParticipantMediaState>;
}

interface SignalPayload {
  targetSocketId: string;
  description?: SessionDescriptionPayload;
  candidate?: IceCandidatePayload;
}

interface ReactionPayload {
  emoji: string;
}

interface ChatPayload {
  text: string;
}

export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket: Socket) => {
    socket.on(
      'join-room',
      (
        payload: JoinRoomPayload,
        ack?: (res: Record<string, unknown>) => void,
      ) => {
        const normalizedCode = normalizeChannelCode(payload?.roomCode || '');
        if (!isValidChannelCode(normalizedCode)) {
          ack?.({
            ok: false,
            error: 'INVALID_CODE',
            message: 'Channel code must look like WT-XXXX.',
          });
          return;
        }

        // Leave any previous room if socket was already in one
        const prev = roomManager.leaveRoom(socket.id);
        if (prev) {
          socket.leave(prev.roomCode);
          socket.to(prev.roomCode).emit('user-left', {
            socketId: socket.id,
            name: prev.participant.name,
            roomDestroyed: prev.roomDestroyed,
          });
        }

        const result = roomManager.joinRoom(
          normalizedCode,
          socket.id,
          payload?.name || 'Guest',
          payload?.mediaState,
        );

        if (!result.ok) {
          ack?.({
            ok: false,
            error: result.reason,
            maxParticipants: result.maxParticipants,
            message: `Channel Full (Max ${result.maxParticipants})`,
          });
          return;
        }

        socket.join(result.room.code);

        // Notify existing participants about the newcomer
        socket.to(result.room.code).emit('user-joined', {
          participant: result.participant,
        });

        ack?.({
          ok: true,
          roomCode: result.room.code,
          self: result.participant,
          participants: result.existingParticipants,
          messages: result.messages,
          iceServers: getIceServers(),
        });
      },
    );

    // WebRTC Signaling: Offer
    socket.on('webrtc-offer', (payload: SignalPayload) => {
      const roomCode = roomManager.getRoomCodeForSocket(socket.id);
      if (!roomCode || !payload?.targetSocketId || !payload?.description) return;
      if (roomManager.getRoomCodeForSocket(payload.targetSocketId) !== roomCode) {
        return;
      }

      io.to(payload.targetSocketId).emit('webrtc-offer', {
        fromSocketId: socket.id,
        description: payload.description,
      });
    });

    // WebRTC Signaling: Answer
    socket.on('webrtc-answer', (payload: SignalPayload) => {
      const roomCode = roomManager.getRoomCodeForSocket(socket.id);
      if (!roomCode || !payload?.targetSocketId || !payload?.description) return;
      if (roomManager.getRoomCodeForSocket(payload.targetSocketId) !== roomCode) {
        return;
      }

      io.to(payload.targetSocketId).emit('webrtc-answer', {
        fromSocketId: socket.id,
        description: payload.description,
      });
    });

    // WebRTC Signaling: ICE Candidate
    socket.on('webrtc-ice-candidate', (payload: SignalPayload) => {
      const roomCode = roomManager.getRoomCodeForSocket(socket.id);
      if (!roomCode || !payload?.targetSocketId || !payload?.candidate) return;
      if (roomManager.getRoomCodeForSocket(payload.targetSocketId) !== roomCode) {
        return;
      }

      io.to(payload.targetSocketId).emit('webrtc-ice-candidate', {
        fromSocketId: socket.id,
        candidate: payload.candidate,
      });
    });

    // Media, PTT, and Active-Speaker state updates
    socket.on('media-state-update', (patch: Partial<ParticipantMediaState>) => {
      const updated = roomManager.updateParticipantMedia(socket.id, patch);
      if (!updated) return;

      socket.to(updated.roomCode).emit('participant-media-updated', {
        socketId: socket.id,
        mediaState: updated.participant.mediaState,
      });
    });

    // Floating ephemeral emoji reactions (zero persistence)
    socket.on('send-reaction', (payload: ReactionPayload) => {
      const roomCode = roomManager.getRoomCodeForSocket(socket.id);
      if (!roomCode) return;
      const room = roomManager.getRoom(roomCode);
      const participant = room?.participants.get(socket.id);
      if (!participant) return;

      const emoji = payload?.emoji;
      if (!emoji || !ALLOWED_REACTIONS.has(emoji)) return;

      io.to(roomCode).emit('reaction-received', {
        id: `${socket.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: socket.id,
        senderName: participant.name,
        emoji,
        timestamp: Date.now(),
      });
    });

    // Ephemeral in-call chat (strictly in-memory; auto-wiped on room close)
    socket.on(
      'send-chat-message',
      (payload: ChatPayload, ack?: (res: { ok: boolean }) => void) => {
        const added = roomManager.addEphemeralMessage(
          socket.id,
          payload?.text || '',
        );
        if (!added) {
          ack?.({ ok: false });
          return;
        }

        io.to(added.roomCode).emit('chat-message-received', added.message);
        ack?.({ ok: true });
      },
    );

    const handleLeave = () => {
      const left = roomManager.leaveRoom(socket.id);
      if (!left) return;

      socket.leave(left.roomCode);
      socket.to(left.roomCode).emit('user-left', {
        socketId: socket.id,
        name: left.participant.name,
        roomDestroyed: left.roomDestroyed,
      });
    };

    socket.on('leave-room', handleLeave);
    socket.on('disconnect', handleLeave);
  });
}
