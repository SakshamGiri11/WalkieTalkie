import type { Socket } from 'socket.io-client';
import type { SignalQualityLevel } from '../../types';
import type { MediaTransport, MediaTransportCallbacks } from './MediaTransport';

interface PeerEntry {
  pc: RTCPeerConnection;
  remoteStream: MediaStream;
  pendingCandidates: RTCIceCandidateInit[];
  makingOffer: boolean;
  ignoreOffer: boolean;
  isPolite: boolean;
  iceRestartTimer: number | null;
  lastRestartAt: number;
  prevPacketsReceived: number;
  prevPacketsLost: number;
}

const STATS_INTERVAL_MS = 3000;
const ICE_DISCONNECT_GRACE_MS = 2200;
const ICE_RESTART_COOLDOWN_MS = 6000;

/**
 * WebRTC Mesh PeerConnectionManager.
 * Engineered for ultra-low-latency 2-4 person calls (supports up to 10 participants),
 * featuring glare-free signaling, automatic ICE restarts on Wi-Fi drops,
 * seamless track replacement (screen share / audio-only), and getStats() signal quality.
 */
export class MeshTransport implements MediaTransport {
  readonly mode = 'mesh' as const;

  private peers = new Map<string, PeerEntry>();
  private localStream: MediaStream | null = null;
  private statsTimer: number | null = null;
  private destroyed = false;

  constructor(
    private readonly selfId: string,
    private readonly socket: Socket,
    private readonly iceServers: RTCIceServer[],
    private readonly callbacks: MediaTransportCallbacks,
  ) {
    this.statsTimer = window.setInterval(() => {
      void this.pollAllStats();
    }, STATS_INTERVAL_MS);
  }

  setLocalStream(stream: MediaStream | null): void {
    this.localStream = stream;
    for (const [, entry] of this.peers) {
      this.syncSendersWithLocalStream(entry.pc);
    }
  }

  async connectPeer(peerId: string, shouldInitiateOffer: boolean): Promise<void> {
    if (this.destroyed || peerId === this.selfId) return;
    if (this.peers.has(peerId)) return;

    const entry = this.createPeerEntry(peerId);
    this.peers.set(peerId, entry);

    if (shouldInitiateOffer) {
      await this.sendOffer(peerId, entry, false);
    }
  }

  removePeer(peerId: string): void {
    const entry = this.peers.get(peerId);
    if (!entry) return;

    if (entry.iceRestartTimer !== null) {
      window.clearTimeout(entry.iceRestartTimer);
    }
    entry.pc.onicecandidate = null;
    entry.pc.ontrack = null;
    entry.pc.oniceconnectionstatechange = null;
    entry.pc.onconnectionstatechange = null;
    entry.pc.onnegotiationneeded = null;
    entry.pc.close();

    entry.remoteStream.getTracks().forEach((t) => t.stop());
    this.peers.delete(peerId);
    this.callbacks.onRemoteStreamRemoved(peerId);
  }

  async replaceTrack(
    kind: 'audio' | 'video',
    newTrack: MediaStreamTrack | null,
  ): Promise<void> {
    const tasks: Promise<void>[] = [];

    for (const [peerId, entry] of this.peers) {
      const transceiver = entry.pc
        .getTransceivers()
        .find(
          (t) =>
            t.sender?.track?.kind === kind || t.receiver?.track?.kind === kind,
        );
      const sender =
        entry.pc.getSenders().find((s) => s.track?.kind === kind) ??
        transceiver?.sender;

      if (sender) {
        tasks.push(
          sender.replaceTrack(newTrack).catch((err) => {
            console.warn(`[webrtc] replaceTrack(${kind}) failed for ${peerId}:`, err);
          }),
        );
      } else if (newTrack) {
        const stream = this.localStream ?? new MediaStream([newTrack]);
        entry.pc.addTrack(newTrack, stream);
        tasks.push(this.sendOffer(peerId, entry, false));
      }
    }

    await Promise.all(tasks);
  }

  async handleOffer(
    fromPeerId: string,
    description: RTCSessionDescriptionInit,
  ): Promise<void> {
    if (this.destroyed) return;
    let entry = this.peers.get(fromPeerId);
    if (!entry) {
      entry = this.createPeerEntry(fromPeerId);
      this.peers.set(fromPeerId, entry);
    }

    const { pc } = entry;
    const offerCollision =
      description.type === 'offer' &&
      (entry.makingOffer || pc.signalingState !== 'stable');

    entry.ignoreOffer = !entry.isPolite && offerCollision;
    if (entry.ignoreOffer) {
      return;
    }

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(description));
      await this.flushPendingCandidates(entry);

      if (description.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          this.socket.emit('webrtc-answer', {
            targetSocketId: fromPeerId,
            description: pc.localDescription,
          });
        }
      }
    } catch (err) {
      console.warn(`[webrtc] handleOffer error from ${fromPeerId}:`, err);
    }
  }

  async handleAnswer(
    fromPeerId: string,
    description: RTCSessionDescriptionInit,
  ): Promise<void> {
    if (this.destroyed) return;
    const entry = this.peers.get(fromPeerId);
    if (!entry) return;

    try {
      if (entry.pc.signalingState === 'have-local-offer') {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(description));
        await this.flushPendingCandidates(entry);
      }
    } catch (err) {
      console.warn(`[webrtc] handleAnswer error from ${fromPeerId}:`, err);
    }
  }

  async handleIceCandidate(
    fromPeerId: string,
    candidate: RTCIceCandidateInit,
  ): Promise<void> {
    if (this.destroyed) return;
    let entry = this.peers.get(fromPeerId);
    if (!entry) {
      entry = this.createPeerEntry(fromPeerId);
      this.peers.set(fromPeerId, entry);
    }

    try {
      if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } else {
        entry.pendingCandidates.push(candidate);
      }
    } catch (err) {
      if (!entry.ignoreOffer) {
        console.warn(`[webrtc] addIceCandidate error from ${fromPeerId}:`, err);
      }
    }
  }

  disconnectAll(): void {
    this.destroyed = true;
    if (this.statsTimer !== null) {
      window.clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    const peerIds = Array.from(this.peers.keys());
    for (const id of peerIds) {
      this.removePeer(id);
    }
  }

  private createPeerEntry(peerId: string): PeerEntry {
    const pc = new RTCPeerConnection({
      iceServers: this.iceServers,
      iceCandidatePoolSize: 4,
    });

    const remoteStream = new MediaStream();
    const entry: PeerEntry = {
      pc,
      remoteStream,
      pendingCandidates: [],
      makingOffer: false,
      ignoreOffer: false,
      // Deterministic polite/impolite role prevents offer glare
      isPolite: this.selfId < peerId,
      iceRestartTimer: null,
      lastRestartAt: 0,
      prevPacketsReceived: 0,
      prevPacketsLost: 0,
    };

    this.syncSendersWithLocalStream(pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('webrtc-ice-candidate', {
          targetSocketId: peerId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        stream.getTracks().forEach((track) => {
          if (!entry.remoteStream.getTracks().some((t) => t.id === track.id)) {
            entry.remoteStream.addTrack(track);
          }
        });
      } else if (event.track) {
        if (!entry.remoteStream.getTracks().some((t) => t.id === event.track.id)) {
          entry.remoteStream.addTrack(event.track);
        }
      }
      this.callbacks.onRemoteStream(peerId, entry.remoteStream);
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        if (entry.iceRestartTimer !== null) {
          window.clearTimeout(entry.iceRestartTimer);
          entry.iceRestartTimer = null;
        }
      } else if (state === 'disconnected' || state === 'failed') {
        this.scheduleIceRestart(peerId, entry, state === 'failed');
      }
    };

    return entry;
  }

  private syncSendersWithLocalStream(pc: RTCPeerConnection): void {
    if (!this.localStream) return;
    const existingTracks = new Set(
      pc
        .getSenders()
        .map((s) => s.track?.id)
        .filter(Boolean),
    );
    for (const track of this.localStream.getTracks()) {
      if (!existingTracks.has(track.id)) {
        pc.addTrack(track, this.localStream);
      }
    }
  }

  private async sendOffer(
    peerId: string,
    entry: PeerEntry,
    iceRestart: boolean,
  ): Promise<void> {
    if (this.destroyed || entry.pc.signalingState === 'closed') return;
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer({ iceRestart });
      if (entry.pc.signalingState !== 'stable' && !iceRestart) {
        return;
      }
      await entry.pc.setLocalDescription(offer);
      if (entry.pc.localDescription) {
        this.socket.emit('webrtc-offer', {
          targetSocketId: peerId,
          description: entry.pc.localDescription,
        });
      }
    } catch (err) {
      console.warn(`[webrtc] sendOffer failed for ${peerId}:`, err);
    } finally {
      entry.makingOffer = false;
    }
  }

  private scheduleIceRestart(
    peerId: string,
    entry: PeerEntry,
    immediate: boolean,
  ): void {
    if (this.destroyed || entry.iceRestartTimer !== null) return;

    const now = Date.now();
    if (now - entry.lastRestartAt < ICE_RESTART_COOLDOWN_MS) return;

    const delay = immediate ? 350 : ICE_DISCONNECT_GRACE_MS;
    entry.iceRestartTimer = window.setTimeout(() => {
      entry.iceRestartTimer = null;
      if (this.destroyed) return;

      const state = entry.pc.iceConnectionState;
      if (state === 'disconnected' || state === 'failed') {
        entry.lastRestartAt = Date.now();
        console.info(`[webrtc] Triggering automatic ICE restart for peer ${peerId}`);
        void this.sendOffer(peerId, entry, true);
      }
    }, delay);
  }

  private async flushPendingCandidates(entry: PeerEntry): Promise<void> {
    while (entry.pendingCandidates.length > 0) {
      const cand = entry.pendingCandidates.shift();
      if (cand) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      }
    }
  }

  private async pollAllStats(): Promise<void> {
    if (this.destroyed) return;
    for (const [peerId, entry] of this.peers) {
      if (entry.pc.connectionState === 'closed') continue;
      try {
        const report = await entry.pc.getStats();
        let rttMs: number | null = null;
        let packetsReceived = 0;
        let packetsLost = 0;

        report.forEach((stat) => {
          if (
            stat.type === 'candidate-pair' &&
            (stat.nominated || stat.state === 'succeeded') &&
            typeof stat.currentRoundTripTime === 'number'
          ) {
            rttMs = Math.round(stat.currentRoundTripTime * 1000);
          }

          if (stat.type === 'inbound-rtp' && !stat.isRemote) {
            packetsReceived += stat.packetsReceived || 0;
            packetsLost += Math.max(0, stat.packetsLost || 0);
          }
        });

        const deltaRecv = packetsReceived - entry.prevPacketsReceived;
        const deltaLost = packetsLost - entry.prevPacketsLost;
        entry.prevPacketsReceived = packetsReceived;
        entry.prevPacketsLost = packetsLost;

        const totalDelta = deltaRecv + deltaLost;
        const packetLossPct =
          totalDelta > 0
            ? Number(((deltaLost / totalDelta) * 100).toFixed(1))
            : null;

        const level = computeSignalLevel(
          entry.pc.iceConnectionState,
          rttMs,
          packetLossPct,
        );

        this.callbacks.onPeerStats(peerId, {
          level,
          rttMs,
          packetLossPct,
          connectionState: entry.pc.iceConnectionState,
        });
      } catch {
        // Ignore transient getStats errors during teardown
      }
    }
  }
}

function computeSignalLevel(
  iceState: RTCIceConnectionState,
  rttMs: number | null,
  lossPct: number | null,
): SignalQualityLevel {
  if (iceState === 'new' || iceState === 'checking') return 0;
  if (iceState === 'disconnected' || iceState === 'failed' || iceState === 'closed') {
    return 1;
  }

  const rtt = rttMs ?? 50;
  const loss = lossPct ?? 0;

  if (rtt <= 140 && loss <= 2) return 3;
  if (rtt <= 320 && loss <= 6) return 2;
  return 1;
}
