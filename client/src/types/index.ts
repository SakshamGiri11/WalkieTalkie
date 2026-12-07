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

export type SignalQualityLevel = 0 | 1 | 2 | 3; // 0 = connecting/unknown, 1 = poor, 2 = fair, 3 = strong

export interface PeerConnectionStats {
  level: SignalQualityLevel;
  rttMs: number | null;
  packetLossPct: number | null;
  connectionState: RTCIceConnectionState | 'new';
}

export interface EphemeralChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export type ReactionEmoji = '👍' | '😂' | '🔥' | '❤️' | '👏';

export interface FloatingReaction {
  id: string;
  senderId: string;
  senderName: string;
  emoji: ReactionEmoji;
  timestamp: number;
  xPercent: number;
}

export interface RoomInfoResponse {
  code: string;
  exists: boolean;
  participantCount: number;
  maxParticipants: number;
  isFull: boolean;
}

export interface CreateRoomResponse {
  code: string;
  maxParticipants: number;
  participantCount: number;
}
