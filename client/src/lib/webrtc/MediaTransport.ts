import type { PeerConnectionStats } from '../../types';

export interface MediaTransportCallbacks {
  onRemoteStream: (peerId: string, stream: MediaStream) => void;
  onRemoteStreamRemoved: (peerId: string) => void;
  onPeerStats: (peerId: string, stats: PeerConnectionStats) => void;
}

/**
 * Abstract MediaTransport interface for WalkieTalkie.
 * Allows seamless swapping between WebRTC Mesh (zero media-server cost, ideal for 2-4 users)
 * and an SFU adapter (e.g., LiveKit or mediasoup) for larger 6-10+ participant scaling.
 */
export interface MediaTransport {
  readonly mode: 'mesh' | 'sfu';
  setLocalStream(stream: MediaStream | null): void;
  connectPeer(peerId: string, shouldInitiateOffer: boolean): Promise<void>;
  removePeer(peerId: string): void;
  replaceTrack(kind: 'audio' | 'video', newTrack: MediaStreamTrack | null): Promise<void>;
  handleOffer(fromPeerId: string, description: RTCSessionDescriptionInit): Promise<void>;
  handleAnswer(fromPeerId: string, description: RTCSessionDescriptionInit): Promise<void>;
  handleIceCandidate(fromPeerId: string, candidate: RTCIceCandidateInit): Promise<void>;
  disconnectAll(): void;
}
