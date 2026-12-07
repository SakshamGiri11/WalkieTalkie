import crypto from 'node:crypto';
import { isDatabaseConnected } from '../config/db.js';
import { ChannelMetric } from '../models/ChannelMetric.js';

export const MAX_PARTICIPANTS_PER_ROOM = 10;
export const MAX_EPHEMERAL_CHAT_MESSAGES = 200;

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export interface ParticipantMediaState {
  isMuted: boolean;
  isCameraOff: boolean;
  isAudioOnly: boolean;
  isScreenSharing: boolean;
  isPttMode: boolean;
  isTransmitting: boolean;
  isSpeaking: boolean;
}

export interface RoomParticipant {
  socketId: string;
  name: string;
  joinedAt: number;
  mediaState: ParticipantMediaState;
}

export interface EphemeralChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface ActiveRoom {
  code: string;
  createdAt: number;
  startedAt: number | null;
  peakParticipants: number;
  participants: Map<string, RoomParticipant>;
  /**
   * 100% in-memory ephemeral chat messages.
   * Never persisted to MongoDB and wiped immediately when the last participant leaves.
   */
  messages: EphemeralChatMessage[];
}

export type JoinRoomResult =
  | {
      ok: true;
      room: ActiveRoom;
      participant: RoomParticipant;
      existingParticipants: RoomParticipant[];
      messages: EphemeralChatMessage[];
    }
  | {
      ok: false;
      reason: 'ROOM_FULL';
      maxParticipants: number;
    };

/**
 * Normalizes user-entered channel codes or invite URLs into `WT-XXXX` format.
 * Examples:
 * - "wt-k9m2" -> "WT-K9M2"
 * - "k9m2" -> "WT-K9M2"
 * - "https://app.com/call/wt-8492" -> "WT-8492"
 */
export function normalizeChannelCode(input: string): string {
  const trimmed = input.trim();
  const callMatch = trimmed.match(/\/call\/([^/?#]+)/i);
  const rawSegment = callMatch ? callMatch[1] : trimmed;
  const cleaned = rawSegment.toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (!cleaned) return '';
  if (cleaned.startsWith('WT') && cleaned.length === 6) {
    return `WT-${cleaned.slice(2)}`;
  }
  if (cleaned.length === 4) {
    return `WT-${cleaned}`;
  }
  if (cleaned.startsWith('WT') && cleaned.length > 2) {
    return `WT-${cleaned.slice(2, 6)}`;
  }
  return `WT-${cleaned.slice(0, 4)}`;
}

export function isValidChannelCode(code: string): boolean {
  return /^WT-[A-Z0-9]{4}$/.test(code);
}

/**
 * In-memory manager for active WalkieTalkie channels and ephemeral chat.
 * Active rooms and messages live exclusively in RAM and self-destruct when empty.
 */
export class RoomManager {
  private rooms = new Map<string, ActiveRoom>();
  private socketToRoom = new Map<string, string>();

  generateChannelCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let suffix = '';
      for (let i = 0; i < 4; i++) {
        const idx = crypto.randomInt(0, CODE_ALPHABET.length);
        suffix += CODE_ALPHABET[idx];
      }
      const code = `WT-${suffix}`;
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    // Fallback using random bytes hex
    return `WT-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  }

  createRoom(preferredCode?: string): ActiveRoom {
    const normalized = preferredCode ? normalizeChannelCode(preferredCode) : '';
    const code =
      normalized && isValidChannelCode(normalized)
        ? normalized
        : this.generateChannelCode();

    const existing = this.rooms.get(code);
    if (existing) {
      return existing;
    }

    const room: ActiveRoom = {
      code,
      createdAt: Date.now(),
      startedAt: null,
      peakParticipants: 0,
      participants: new Map(),
      messages: [],
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): ActiveRoom | undefined {
    const normalized = normalizeChannelCode(code);
    return this.rooms.get(normalized);
  }

  getRoomInfo(code: string): {
    code: string;
    exists: boolean;
    participantCount: number;
    maxParticipants: number;
    isFull: boolean;
  } {
    const normalized = normalizeChannelCode(code);
    const room = this.rooms.get(normalized);
    const participantCount = room ? room.participants.size : 0;
    return {
      code: normalized,
      exists: Boolean(room),
      participantCount,
      maxParticipants: MAX_PARTICIPANTS_PER_ROOM,
      isFull: participantCount >= MAX_PARTICIPANTS_PER_ROOM,
    };
  }

  joinRoom(
    rawCode: string,
    socketId: string,
    name: string,
    initialMediaState?: Partial<ParticipantMediaState>,
  ): JoinRoomResult {
    const normalized = normalizeChannelCode(rawCode);
    const room = this.rooms.get(normalized) ?? this.createRoom(normalized);

    // If re-joining from the same socket, remove old entry first
    if (room.participants.has(socketId)) {
      room.participants.delete(socketId);
    }

    if (room.participants.size >= MAX_PARTICIPANTS_PER_ROOM) {
      return {
        ok: false,
        reason: 'ROOM_FULL',
        maxParticipants: MAX_PARTICIPANTS_PER_ROOM,
      };
    }

    const existingParticipants = Array.from(room.participants.values());

    const safeName = name.trim().slice(0, 32) || 'Guest';
    const participant: RoomParticipant = {
      socketId,
      name: safeName,
      joinedAt: Date.now(),
      mediaState: {
        isMuted: initialMediaState?.isMuted ?? false,
        isCameraOff: initialMediaState?.isCameraOff ?? false,
        isAudioOnly: initialMediaState?.isAudioOnly ?? false,
        isScreenSharing: initialMediaState?.isScreenSharing ?? false,
        isPttMode: initialMediaState?.isPttMode ?? false,
        isTransmitting: initialMediaState?.isTransmitting ?? false,
        isSpeaking: false,
      },
    };

    room.participants.set(socketId, participant);
    this.socketToRoom.set(socketId, room.code);

    if (room.startedAt === null) {
      room.startedAt = Date.now();
    }
    if (room.participants.size > room.peakParticipants) {
      room.peakParticipants = room.participants.size;
    }

    return {
      ok: true,
      room,
      participant,
      existingParticipants,
      messages: [...room.messages],
    };
  }

  updateParticipantMedia(
    socketId: string,
    patch: Partial<ParticipantMediaState>,
  ): { roomCode: string; participant: RoomParticipant } | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const participant = room.participants.get(socketId);
    if (!participant) return null;

    participant.mediaState = {
      ...participant.mediaState,
      ...patch,
    };
    return { roomCode, participant };
  }

  addEphemeralMessage(
    socketId: string,
    text: string,
  ): { roomCode: string; message: EphemeralChatMessage } | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const participant = room.participants.get(socketId);
    if (!participant) return null;

    const cleanText = text.trim().slice(0, 1000);
    if (!cleanText) return null;

    const message: EphemeralChatMessage = {
      id: crypto.randomUUID(),
      senderId: socketId,
      senderName: participant.name,
      text: cleanText,
      timestamp: Date.now(),
    };

    room.messages.push(message);
    if (room.messages.length > MAX_EPHEMERAL_CHAT_MESSAGES) {
      room.messages.shift();
    }

    return { roomCode, message };
  }

  leaveRoom(socketId: string): {
    roomCode: string;
    participant: RoomParticipant;
    remainingCount: number;
    roomDestroyed: boolean;
  } | null {
    const roomCode = this.socketToRoom.get(socketId);
    if (!roomCode) return null;

    this.socketToRoom.delete(socketId);
    const room = this.rooms.get(roomCode);
    if (!room) return null;

    const participant = room.participants.get(socketId);
    if (!participant) return null;

    room.participants.delete(socketId);
    const remainingCount = room.participants.size;
    let roomDestroyed = false;

    if (remainingCount === 0) {
      // Wipe all ephemeral messages and room state immediately from memory
      room.messages.length = 0;
      this.rooms.delete(roomCode);
      roomDestroyed = true;

      // Record optional anonymous duration metric if MongoDB is connected
      if (room.startedAt && room.peakParticipants > 0) {
        const durationSeconds = Math.max(
          0,
          Math.round((Date.now() - room.startedAt) / 1000),
        );
        void this.persistAnonymousMetric({
          channelCode: room.code,
          peakParticipants: room.peakParticipants,
          durationSeconds,
          startedAt: new Date(room.startedAt),
          endedAt: new Date(),
        });
      }
    }

    return {
      roomCode,
      participant,
      remainingCount,
      roomDestroyed,
    };
  }

  getRoomCodeForSocket(socketId: string): string | undefined {
    return this.socketToRoom.get(socketId);
  }

  getStats(): { activeRooms: number; activeParticipants: number } {
    let activeParticipants = 0;
    for (const room of this.rooms.values()) {
      activeParticipants += room.participants.size;
    }
    return {
      activeRooms: this.rooms.size,
      activeParticipants,
    };
  }

  clearAllRooms(): void {
    for (const room of this.rooms.values()) {
      room.messages.length = 0;
      room.participants.clear();
    }
    this.rooms.clear();
    this.socketToRoom.clear();
  }

  private async persistAnonymousMetric(metric: {
    channelCode: string;
    peakParticipants: number;
    durationSeconds: number;
    startedAt: Date;
    endedAt: Date;
  }): Promise<void> {
    if (!isDatabaseConnected()) return;
    try {
      await ChannelMetric.create(metric);
    } catch (err) {
      console.warn(
        '[metrics] Failed to persist anonymous channel metric:',
        err instanceof Error ? err.message : err,
      );
    }
  }
}

export const roomManager = new RoomManager();
