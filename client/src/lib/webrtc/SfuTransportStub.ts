import type { MediaTransport, MediaTransportCallbacks } from './MediaTransport';

/**
 * SFU Adapter Blueprint (e.g., LiveKit / mediasoup) implementing MediaTransport.
 *
 * WalkieTalkie uses MeshTransport out-of-the-box for 2-4 participant calls (zero SFU cost,
 * direct P2P latency). When scaling 6-10+ person rooms for low-upload devices, swap
 * MeshTransport for an SFU implementation of MediaTransport here without changing UI hooks.
 */
export class SfuTransportAdapter implements MediaTransport {
  readonly mode = 'sfu' as const;

  constructor(_callbacks: MediaTransportCallbacks) {}

  setLocalStream(_stream: MediaStream | null): void {
    throw new Error('SfuTransportAdapter is a blueprint for LiveKit/mediasoup integration.');
  }

  async connectPeer(_peerId: string, _shouldInitiateOffer: boolean): Promise<void> {
    // SFU connects to a single room endpoint rather than N-1 peers
  }

  removePeer(_peerId: string): void {}

  async replaceTrack(
    _kind: 'audio' | 'video',
    _newTrack: MediaStreamTrack | null,
  ): Promise<void> {}

  async handleOffer(
    _fromPeerId: string,
    _description: RTCSessionDescriptionInit,
  ): Promise<void> {}

  async handleAnswer(
    _fromPeerId: string,
    _description: RTCSessionDescriptionInit,
  ): Promise<void> {}

  async handleIceCandidate(
    _fromPeerId: string,
    _candidate: RTCIceCandidateInit,
  ): Promise<void> {}

  disconnectAll(): void {}
}
