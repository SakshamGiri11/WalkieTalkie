import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Mic,
  MicOff,
  Radio,
  Users,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ChannelFullScreen } from '../components/ChannelFullScreen';
import { VideoTile } from '../components/VideoTile';
import { fetchChannelInfo } from '../lib/api';
import type { MediaDeviceLists } from '../hooks/useMediaDevices';

interface GreenRoomLobbyProps {
  roomCode: string;
  displayName: string;
  onChangeDisplayName: (name: string) => void;
  localStream: MediaStream | null;
  devices: MediaDeviceLists;
  selectedAudioInput: string;
  selectedVideoInput: string;
  selectedAudioOutput: string;
  onSelectAudioInput: (id: string) => void;
  onSelectVideoInput: (id: string) => void;
  onSelectAudioOutput: (id: string) => void;
  isMuted: boolean;
  isCameraOff: boolean;
  isAudioOnly: boolean;
  isPttMode: boolean;
  mediaError: string | null;
  isInitializing: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleAudioOnly: () => void;
  onTogglePttMode: () => void;
  onJoinCall: () => void;
  onGoHome: () => void;
}

export function GreenRoomLobby({
  roomCode,
  displayName,
  onChangeDisplayName,
  localStream,
  devices,
  selectedAudioInput,
  selectedVideoInput,
  selectedAudioOutput,
  onSelectAudioInput,
  onSelectVideoInput,
  onSelectAudioOutput,
  isMuted,
  isCameraOff,
  isAudioOnly,
  isPttMode,
  mediaError,
  isInitializing,
  onToggleMute,
  onToggleCamera,
  onToggleAudioOnly,
  onTogglePttMode,
  onJoinCall,
  onGoHome,
}: GreenRoomLobbyProps) {
  const [participantCount, setParticipantCount] = useState<number>(0);
  const [isRoomFull, setIsRoomFull] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const checkRoom = async () => {
      try {
        const info = await fetchChannelInfo(roomCode);
        if (!active) return;
        setParticipantCount(info.participantCount);
        setIsRoomFull(info.isFull);
      } catch {
        // Ignore transient network errors before join
      }
    };
    void checkRoom();
    const timer = window.setInterval(() => void checkRoom(), 6000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [roomCode]);

  if (isRoomFull) {
    return <ChannelFullScreen roomCode={roomCode} onGoHome={onGoHome} />;
  }

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/call/${roomCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinCall();
  };

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2c323d] bg-[#181b21] text-slate-300 transition hover:text-white"
            aria-label="Back to home"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <BrandLogo />
        </div>

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#2c323d] bg-[#181b21] px-2.5 sm:px-3 py-2 text-xs font-mono font-semibold text-slate-200 transition hover:border-emerald-500/40"
        >
          <Radio className="h-3.5 w-3.5 text-emerald-400" />
          <span>{roomCode}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>
      </header>

      {/* Green Room Main Content */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 sm:px-5 py-4 sm:py-6">
        <div className="grid w-full gap-6 lg:gap-8 lg:grid-cols-12 items-center">
          {/* Camera / Audio Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#181b21] shadow-2xl">
              <VideoTile
                name={displayName || 'Guest'}
                stream={localStream}
                isLocal
                mediaState={{
                  isMuted: isPttMode ? true : isMuted,
                  isCameraOff,
                  isAudioOnly,
                  isScreenSharing: false,
                  isPttMode,
                  isTransmitting: false,
                  isSpeaking: false,
                }}
              />
              {isInitializing && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm text-xs text-slate-300">
                  Initializing camera &amp; microphone...
                </div>
              )}
            </div>

            {mediaError && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                {mediaError} — You can still join to listen or chat.
              </div>
            )}

            {/* Quick Pre-Join Controls */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onToggleMute}
                disabled={isPttMode}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs font-semibold transition ${
                  isMuted || isPttMode
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-[#181b21] text-slate-100 border border-[#2c323d] hover:bg-[#21262e]'
                } disabled:opacity-60`}
              >
                {isMuted || isPttMode ? (
                  <MicOff className="h-4 w-4 shrink-0" />
                ) : (
                  <Mic className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <span className="truncate">{isPttMode ? 'Muted (PTT)' : isMuted ? 'Mic Muted' : 'Mic On'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleCamera}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs font-semibold transition ${
                  isCameraOff || isAudioOnly
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-[#181b21] text-slate-100 border border-[#2c323d] hover:bg-[#21262e]'
                }`}
              >
                {isCameraOff || isAudioOnly ? (
                  <VideoOff className="h-4 w-4 shrink-0" />
                ) : (
                  <Video className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <span className="truncate">{isCameraOff || isAudioOnly ? 'Camera Off' : 'Camera On'}</span>
              </button>

              <button
                type="button"
                onClick={onTogglePttMode}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs font-semibold transition ${
                  isPttMode
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-[#181b21] text-slate-300 border border-[#2c323d] hover:bg-[#21262e]'
                }`}
              >
                <Radio className="h-4 w-4 shrink-0" />
                <span className="truncate">{isPttMode ? 'PTT: ON' : 'Open Mic'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleAudioOnly}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs font-semibold transition ${
                  isAudioOnly
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-[#181b21] text-slate-300 border border-[#2c323d] hover:bg-[#21262e]'
                }`}
              >
                <Wifi className="h-4 w-4 shrink-0" />
                <span className="truncate">{isAudioOnly ? 'Audio-Only' : 'Low-Bandwidth'}</span>
              </button>
            </div>
          </div>

          {/* Join & Device Settings Form */}
          <form
            onSubmit={handleFormSubmit}
            className="lg:col-span-5 rounded-2xl sm:rounded-3xl border border-[#2c323d] bg-[#181b21] p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5"
          >
            <div>
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-white">Ready to tune in?</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#21262e] px-2.5 py-1 text-xs text-slate-300">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  {participantCount} / 10
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Channel <span className="font-mono text-emerald-400">{roomCode}</span> •
                Ephemeral chat wipes on exit
              </p>
            </div>

            <div>
              <label
                htmlFor="wt-display-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Your Name
              </label>
              <input
                id="wt-display-name"
                type="text"
                required
                maxLength={32}
                value={displayName}
                onChange={(e) => onChangeDisplayName(e.target.value)}
                placeholder="e.g. Alex"
                className="w-full rounded-xl border border-[#2c323d] bg-[#0f1115] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* Device Selectors */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Microphone
                </label>
                <select
                  value={selectedAudioInput}
                  onChange={(e) => onSelectAudioInput(e.target.value)}
                  className="w-full rounded-xl border border-[#2c323d] bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {devices.audioInputs.length === 0 ? (
                    <option value="">Default Microphone</option>
                  ) : (
                    devices.audioInputs.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Microphone ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Camera
                </label>
                <select
                  value={selectedVideoInput}
                  onChange={(e) => onSelectVideoInput(e.target.value)}
                  disabled={isAudioOnly}
                  className="w-full rounded-xl border border-[#2c323d] bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
                >
                  {devices.videoInputs.length === 0 ? (
                    <option value="">Default Camera</option>
                  ) : (
                    devices.videoInputs.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Camera ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {devices.audioOutputs.length > 0 && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Speaker / Output
                  </label>
                  <select
                    value={selectedAudioOutput}
                    onChange={(e) => onSelectAudioOutput(e.target.value)}
                    className="w-full rounded-xl border border-[#2c323d] bg-[#0f1115] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  >
                    {devices.audioOutputs.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Speaker ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98]"
            >
              Join Channel Now
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
