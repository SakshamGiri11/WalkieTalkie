import { useEffect, useRef } from 'react';
import { MicOff, MonitorUp, Radio, WifiOff } from 'lucide-react';
import type { ParticipantMediaState, PeerConnectionStats } from '../types';
import { SignalBars } from './SignalBars';

interface VideoTileProps {
  name: string;
  stream: MediaStream | null;
  mediaState: ParticipantMediaState;
  isLocal?: boolean;
  stats?: PeerConnectionStats;
  audioOutputId?: string;
  compact?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_GRADIENTS = [
  'from-emerald-500/30 to-teal-700/40 text-emerald-200 border-emerald-500/30',
  'from-amber-500/30 to-orange-700/40 text-amber-200 border-amber-500/30',
  'from-sky-500/30 to-indigo-700/40 text-sky-200 border-sky-500/30',
  'from-violet-500/30 to-fuchsia-700/40 text-violet-200 border-violet-500/30',
];

function pickAvatarClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

export function VideoTile({
  name,
  stream,
  mediaState,
  isLocal = false,
  stats,
  audioOutputId,
  compact = false,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const hasLiveVideoTrack = Boolean(
    stream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled),
  );
  const showVideo =
    hasLiveVideoTrack &&
    (!mediaState.isCameraOff && !mediaState.isAudioOnly || mediaState.isScreenSharing);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
  }, [stream, showVideo]);

  useEffect(() => {
    const el = videoRef.current as (HTMLVideoElement & {
      setSinkId?: (id: string) => Promise<void>;
    }) | null;
    if (!el || isLocal || !audioOutputId || typeof el.setSinkId !== 'function') {
      return;
    }
    el.setSinkId(audioOutputId).catch(() => undefined);
  }, [audioOutputId, isLocal]);

  const isTransmittingPtt = mediaState.isPttMode && mediaState.isTransmitting;
  const isActivelyTalking =
    isTransmittingPtt || (mediaState.isSpeaking && !mediaState.isMuted);

  const borderClass = isTransmittingPtt
    ? 'ring-2 ring-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
    : isActivelyTalking
      ? 'ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
      : 'ring-1 ring-[#2c323d]';

  const shouldMirror = isLocal && !mediaState.isScreenSharing;

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-2xl bg-[#181b21] transition-all duration-200 ${borderClass}`}
    >
      {/* Always keep video element mounted when stream exists so remote audio plays even in audio-only */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full object-cover transition-opacity duration-200 ${
          showVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
        } ${shouldMirror ? '-scale-x-100' : ''} ${
          mediaState.isScreenSharing ? 'object-contain bg-black' : ''
        }`}
      />

      {/* Initials Avatar Fallback when Camera is Off or Audio-Only */}
      {!showVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#181b21] to-[#12151b] p-3">
          <div
            className={`flex items-center justify-center rounded-full border bg-gradient-to-br font-bold tracking-wide transition-transform duration-200 ${pickAvatarClass(
              name,
            )} ${isActivelyTalking ? 'scale-105' : ''} ${
              compact ? 'h-12 w-12 text-base' : 'h-20 w-20 sm:h-24 sm:w-24 text-2xl sm:text-3xl'
            }`}
          >
            {getInitials(name)}
          </div>
          {mediaState.isAudioOnly && !compact && (
            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-[#21262e] px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 border border-emerald-500/20">
              <WifiOff className="h-3 w-3" />
              Audio-Only
            </span>
          )}
        </div>
      )}

      {/* Top Badges: PTT Transmitting / Screen Share / Signal Strength */}
      <div className="absolute top-1.5 left-1.5 right-1.5 sm:top-2.5 sm:left-2.5 sm:right-2.5 flex items-center justify-between gap-1.5 sm:gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 min-w-0">
          {isTransmittingPtt && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-950 shadow-md">
              <Radio className="h-3 w-3 animate-pulse shrink-0" />
              <span className="truncate">Transmitting</span>
            </span>
          )}
          {mediaState.isScreenSharing && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/90 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-950">
              <MonitorUp className="h-3 w-3 shrink-0" />
              <span>Screen</span>
            </span>
          )}
        </div>
        <div className="pointer-events-auto shrink-0">
          <SignalBars stats={stats} isLocal={isLocal} />
        </div>
      </div>

      {/* Bottom Name & Mic Badge */}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 sm:bottom-2.5 sm:left-2.5 sm:right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="inline-flex max-w-[90%] items-center gap-1.5 rounded-lg bg-black/60 px-2 sm:px-2.5 py-0.5 sm:py-1 backdrop-blur-md border border-white/10">
          {mediaState.isMuted && !isTransmittingPtt ? (
            <MicOff className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-rose-400" />
          ) : mediaState.isPttMode ? (
            <Radio
              className={`h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 ${
                isTransmittingPtt ? 'text-amber-400' : 'text-slate-400'
              }`}
            />
          ) : null}
          <span className="truncate text-[11px] sm:text-sm font-medium text-white">
            {name}
            {isLocal ? ' (You)' : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
