import { useState } from 'react';
import {
  Check,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Radio,
  Smile,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import type { ReactionEmoji } from '../types';

const REACTIONS: ReactionEmoji[] = ['👍', '😂', '🔥', '❤️', '👏'];

interface ControlDockProps {
  roomCode: string;
  isMuted: boolean;
  isCameraOff: boolean;
  isAudioOnly: boolean;
  isScreenSharing: boolean;
  isPttMode: boolean;
  isTransmitting: boolean;
  soundCuesMuted: boolean;
  isChatOpen: boolean;
  unreadChatCount: number;
  onToggleMute: () => void;
  onTogglePttMode: () => void;
  onPttPressStart: () => void;
  onPttPressEnd: () => void;
  onToggleCamera: () => void;
  onToggleAudioOnly: () => void;
  onToggleScreenShare: () => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
  onCopyInvite: () => void;
  copiedInvite: boolean;
  onToggleChat: () => void;
  onToggleSoundCues: () => void;
  onLeave: () => void;
}

export function ControlDock({
  roomCode,
  isMuted,
  isCameraOff,
  isAudioOnly,
  isScreenSharing,
  isPttMode,
  isTransmitting,
  soundCuesMuted,
  isChatOpen,
  unreadChatCount,
  onToggleMute,
  onTogglePttMode,
  onPttPressStart,
  onPttPressEnd,
  onToggleCamera,
  onToggleAudioOnly,
  onToggleScreenShare,
  onSendReaction,
  onCopyInvite,
  copiedInvite,
  onToggleChat,
  onToggleSoundCues,
  onLeave,
}: ControlDockProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  return (
    <div className="relative z-30 flex flex-col items-center gap-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1">
      {/* Live PTT Transmitting indicator pill */}
      {isPttMode && (
        <div
          className={`inline-flex max-w-[92vw] items-center gap-2 rounded-full px-3 sm:px-3.5 py-1 text-[11px] sm:text-xs font-medium text-center transition-all ${
            isTransmitting
              ? 'bg-amber-500 text-slate-950 font-bold shadow-[0_0_20px_rgba(245,158,11,0.5)]'
              : 'bg-[#181b21]/90 text-slate-300 border border-[#2c323d]'
          }`}
        >
          <Radio className={`h-3.5 w-3.5 shrink-0 ${isTransmitting ? 'animate-pulse' : 'text-amber-400'}`} />
          {isTransmitting ? (
            <span>TRANSMITTING — Release to Mute</span>
          ) : (
            <>
              <span className="sm:hidden">Hold Talk button to transmit</span>
              <span className="hidden sm:inline">
                Push-to-Talk Active — Hold Spacebar or Talk Button
              </span>
            </>
          )}
        </div>
      )}

      {/* Emoji Reaction Popover */}
      {showEmojiPicker && (
        <div className="flex items-center gap-1.5 rounded-2xl border border-[#2c323d] bg-[#181b21]/95 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onSendReaction(emoji);
                setShowEmojiPicker(false);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-xl transition hover:scale-125 hover:bg-[#21262e] active:scale-95"
              aria-label={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Main Floating Control Bar */}
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#2c323d] bg-[#181b21]/95 px-2 py-1.5 sm:px-3.5 sm:py-2 shadow-2xl backdrop-blur-xl">
        {/* Mic / Hold-to-Talk Button */}
        {isPttMode ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onPttPressStart();
            }}
            onPointerUp={onPttPressEnd}
            onPointerLeave={onPttPressEnd}
            onPointerCancel={onPttPressEnd}
            title="Hold to Transmit (or hold Spacebar)"
            className={`inline-flex h-10 sm:h-11 items-center gap-2 rounded-xl px-3 sm:px-3.5 text-sm font-semibold select-none touch-none transition ${
              isTransmitting
                ? 'bg-amber-500 text-slate-950 ptt-transmitting-ring'
                : 'bg-[#21262e] text-amber-300 border border-amber-500/40 hover:bg-[#282e38]'
            }`}
          >
            <Radio className={`h-4 w-4 ${isTransmitting ? 'animate-pulse' : ''}`} />
            <span className="hidden sm:inline">
              {isTransmitting ? 'Transmitting' : 'Hold to Talk'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
            className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl transition ${
              isMuted
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                : 'bg-[#21262e] text-slate-100 hover:bg-[#2a303b]'
            }`}
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
        )}

        {/* Open Mic <-> Push-to-Talk Mode Switch */}
        <button
          type="button"
          onClick={onTogglePttMode}
          title={isPttMode ? 'Switch to Open Mic' : 'Switch to Push-to-Talk'}
          className={`inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-xl px-2.5 sm:px-3 text-xs font-semibold transition ${
            isPttMode
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 hover:bg-amber-500/25'
              : 'bg-[#21262e] text-slate-300 hover:bg-[#2a303b]'
          }`}
        >
          <Radio className="h-4 w-4" />
          <span className="hidden md:inline">{isPttMode ? 'PTT' : 'Open Mic'}</span>
        </button>

        {/* Camera Toggle */}
        <button
          type="button"
          onClick={onToggleCamera}
          title={isCameraOff || isAudioOnly ? 'Turn Camera On' : 'Turn Camera Off'}
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl transition ${
            isCameraOff || isAudioOnly
              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
              : 'bg-[#21262e] text-slate-100 hover:bg-[#2a303b]'
          }`}
        >
          {isCameraOff || isAudioOnly ? (
            <VideoOff className="h-5 w-5" />
          ) : (
            <Video className="h-5 w-5" />
          )}
        </button>

        {/* Audio-Only / Low-Bandwidth Mode Toggle */}
        <button
          type="button"
          onClick={onToggleAudioOnly}
          title={
            isAudioOnly
              ? 'Disable Audio-Only Mode'
              : 'Enable Audio-Only / Low-Bandwidth Mode'
          }
          className={`inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-xl px-2.5 sm:px-3 text-xs font-semibold transition ${
            isAudioOnly
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30'
              : 'bg-[#21262e] text-slate-300 hover:bg-[#2a303b]'
          }`}
        >
          <Wifi className="h-4 w-4" />
          <span className="hidden lg:inline">Audio Only</span>
        </button>

        {/* Screen Share Toggle */}
        <button
          type="button"
          onClick={onToggleScreenShare}
          title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
          className={`hidden sm:flex h-11 w-11 items-center justify-center rounded-xl transition ${
            isScreenSharing
              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30'
              : 'bg-[#21262e] text-slate-200 hover:bg-[#2a303b]'
          }`}
        >
          <MonitorUp className="h-5 w-5" />
        </button>

        {/* Emoji Reactions */}
        <button
          type="button"
          onClick={() => setShowEmojiPicker((v) => !v)}
          title="Send Floating Reaction"
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl transition ${
            showEmojiPicker
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#21262e] text-slate-200 hover:bg-[#2a303b]'
          }`}
        >
          <Smile className="h-5 w-5" />
        </button>

        {/* Copy Channel Code / Link */}
        <button
          type="button"
          onClick={onCopyInvite}
          title={`Copy Invite Link (${roomCode})`}
          className="inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-xl bg-[#21262e] px-2.5 sm:px-3 text-xs font-mono font-semibold text-slate-200 transition hover:bg-[#2a303b]"
        >
          {copiedInvite ? (
            <Check className="h-4 w-4 text-emerald-400" />
          ) : (
            <Copy className="h-4 w-4 text-slate-300" />
          )}
          <span className="hidden md:inline">{copiedInvite ? 'Copied!' : roomCode}</span>
        </button>

        {/* Ephemeral Chat Drawer Toggle */}
        <button
          type="button"
          onClick={onToggleChat}
          title="Toggle Ephemeral Chat"
          className={`relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl transition ${
            isChatOpen
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#21262e] text-slate-200 hover:bg-[#2a303b]'
          }`}
        >
          <MessageSquare className="h-5 w-5" />
          {unreadChatCount > 0 && !isChatOpen && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-slate-950">
              {unreadChatCount > 9 ? '9+' : unreadChatCount}
            </span>
          )}
        </button>

        {/* Radio Sound Cues Toggle */}
        <button
          type="button"
          onClick={onToggleSoundCues}
          title={soundCuesMuted ? 'Unmute Radio Sound Cues' : 'Mute Radio Sound Cues'}
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl transition ${
            soundCuesMuted
              ? 'bg-[#21262e] text-slate-500 hover:bg-[#2a303b]'
              : 'bg-[#21262e] text-emerald-400 hover:bg-[#2a303b]'
          }`}
        >
          {soundCuesMuted ? (
            <VolumeX className="h-5 w-5" />
          ) : (
            <Volume2 className="h-5 w-5" />
          )}
        </button>

        {/* Leave Call */}
        <button
          type="button"
          onClick={onLeave}
          title="Leave Channel"
          className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-xl bg-rose-600 px-3 sm:px-4 text-sm font-semibold text-white transition hover:bg-rose-500 active:scale-95"
        >
          <PhoneOff className="h-4 w-4" />
          <span className="hidden sm:inline">Leave</span>
        </button>
      </div>
    </div>
  );
}
