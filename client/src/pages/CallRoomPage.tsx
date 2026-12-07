import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Radio, Users, Wifi } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ChannelFullScreen } from '../components/ChannelFullScreen';
import { ControlDock } from '../components/ControlDock';
import { EphemeralChatDrawer } from '../components/EphemeralChatDrawer';
import { FloatingReactions } from '../components/FloatingReactions';
import { VideoGrid } from '../components/VideoGrid';
import { useMediaDevices } from '../hooks/useMediaDevices';
import { usePushToTalk } from '../hooks/usePushToTalk';
import { useWalkieCall } from '../hooks/useWalkieCall';
import { soundCues } from '../lib/soundCues';
import { GreenRoomLobby } from './GreenRoomLobby';

interface CallRoomPageProps {
  roomCode: string;
  onGoHome: () => void;
}

const NAME_STORAGE_KEY = 'walkietalkie_display_name';

export function CallRoomPage({ roomCode, onGoHome }: CallRoomPageProps) {
  const [displayName, setDisplayName] = useState<string>(() => {
    return localStorage.getItem(NAME_STORAGE_KEY) || 'Guest';
  });
  const [hasJoined, setHasJoined] = useState(false);
  const [isPttMode, setIsPttMode] = useState(false);
  const [soundCuesMuted, setSoundCuesMuted] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const [dismissedWeakBanner, setDismissedWeakBanner] = useState(false);

  const media = useMediaDevices();
  const prevMessageCountRef = useRef(0);
  const isChatOpenRef = useRef(isChatOpen);
  isChatOpenRef.current = isChatOpen;

  const handleNameChange = (next: string) => {
    setDisplayName(next);
    localStorage.setItem(NAME_STORAGE_KEY, next);
  };

  // Start camera/mic in Green Room preview on mount; guarantee cleanup on unmount/tab close
  useEffect(() => {
    void media.startLocalMedia();

    const handleBeforeUnload = () => {
      media.stopAllMedia();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      media.stopAllMedia();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const call = useWalkieCall({
    roomCode,
    displayName: displayName.trim() || 'Guest',
    localStream: media.localStream,
    enabled: hasJoined,
    initialMediaState: {
      isMuted: isPttMode ? true : media.isMuted,
      isCameraOff: media.isCameraOff,
      isAudioOnly: media.isAudioOnly,
      isScreenSharing: false,
      isPttMode,
      isTransmitting: false,
      isSpeaking: false,
    },
  });

  // Push-to-Talk controller
  const ptt = usePushToTalk({
    enabled: hasJoined && isPttMode,
    onTransmitChange: (transmitting) => {
      media.setAudioEnabled(transmitting);
      call.broadcastMediaState({
        isPttMode: true,
        isTransmitting: transmitting,
        isMuted: !transmitting,
      });
    },
  });

  // Track unread chat messages when drawer is closed
  useEffect(() => {
    const count = call.messages.length;
    if (count > prevMessageCountRef.current && !isChatOpenRef.current) {
      setUnreadChatCount((prev) => prev + (count - prevMessageCountRef.current));
    }
    prevMessageCountRef.current = count;
  }, [call.messages.length]);

  const showToast = useCallback((text: string) => {
    setToastText(text);
    window.setTimeout(() => {
      setToastText((curr) => (curr === text ? null : curr));
    }, 2400);
  }, []);

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}/call/${roomCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedInvite(true);
      showToast(`Copied invite link for ${roomCode}`);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      showToast(`Channel Code: ${roomCode}`);
    }
  };

  const handleToggleMute = () => {
    if (isPttMode) return;
    const nextMuted = !media.isMuted;
    media.toggleMute();
    call.broadcastMediaState({ isMuted: nextMuted });
  };

  const handleTogglePttMode = () => {
    const nextPtt = !isPttMode;
    setIsPttMode(nextPtt);
    if (nextPtt) {
      // Entering PTT mutes mic until Spacebar or Talk button is held
      media.setAudioEnabled(false);
      if (hasJoined) {
        call.broadcastMediaState({
          isPttMode: true,
          isTransmitting: false,
          isMuted: true,
        });
        showToast('Push-to-Talk ON — Hold Spacebar or Talk button');
      }
    } else {
      // Returning to Open Mic unmutes mic
      media.setAudioEnabled(true);
      if (hasJoined) {
        call.broadcastMediaState({
          isPttMode: false,
          isTransmitting: false,
          isMuted: false,
        });
        showToast('Open Mic mode active');
      }
    }
  };

  const handleToggleCamera = async () => {
    const result = await media.toggleCamera();
    if (hasJoined) {
      if (!media.isScreenSharing) {
        await call.replaceTransportTrack('video', result.track);
      }
      call.broadcastMediaState({
        isCameraOff: result.isCameraOff,
        isAudioOnly: false,
      });
    }
  };

  const handleToggleAudioOnly = async () => {
    const result = await media.toggleAudioOnly();
    if (hasJoined) {
      if (!media.isScreenSharing) {
        await call.replaceTransportTrack('video', result.track);
      }
      call.broadcastMediaState({
        isAudioOnly: result.isAudioOnly,
        isCameraOff: result.isCameraOff,
      });
      showToast(
        result.isAudioOnly
          ? 'Audio-Only mode enabled (saving bandwidth)'
          : 'Video restored',
      );
    }
  };

  const handleToggleScreenShare = async () => {
    if (media.isScreenSharing) {
      const camTrack = media.stopScreenShare();
      await call.replaceTransportTrack('video', camTrack);
      call.broadcastMediaState({ isScreenSharing: false });
    } else {
      const screenTrack = await media.startScreenShare((restoredTrack) => {
        // Triggered if user clicks browser's native "Stop sharing"
        void call.replaceTransportTrack('video', restoredTrack);
        call.broadcastMediaState({ isScreenSharing: false });
      });
      if (screenTrack) {
        await call.replaceTransportTrack('video', screenTrack);
        call.broadcastMediaState({ isScreenSharing: true });
      }
    }
  };

  const handleToggleSoundCues = () => {
    const next = !soundCuesMuted;
    setSoundCuesMuted(next);
    soundCues.setMuted(next);
  };

  const handleToggleChat = () => {
    setIsChatOpen((open) => {
      const next = !open;
      if (next) setUnreadChatCount(0);
      return next;
    });
  };

  const handleLeaveCall = () => {
    call.teardownCall();
    media.stopAllMedia();
    onGoHome();
  };

  // Stop local media cleanly if the room is at capacity
  useEffect(() => {
    if (call.connectionStatus === 'full') {
      media.stopAllMedia();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.connectionStatus]);

  // Pre-call Green Room
  if (!hasJoined) {
    return (
      <GreenRoomLobby
        roomCode={roomCode}
        displayName={displayName}
        onChangeDisplayName={handleNameChange}
        localStream={media.localStream}
        devices={media.devices}
        selectedAudioInput={media.selectedAudioInput}
        selectedVideoInput={media.selectedVideoInput}
        selectedAudioOutput={media.selectedAudioOutput}
        onSelectAudioInput={(id) => void media.switchAudioInput(id)}
        onSelectVideoInput={(id) => void media.switchVideoInput(id)}
        onSelectAudioOutput={media.setSelectedAudioOutput}
        isMuted={media.isMuted}
        isCameraOff={media.isCameraOff}
        isAudioOnly={media.isAudioOnly}
        isPttMode={isPttMode}
        mediaError={media.mediaError}
        isInitializing={media.isInitializing}
        onToggleMute={handleToggleMute}
        onToggleCamera={() => void handleToggleCamera()}
        onToggleAudioOnly={() => void handleToggleAudioOnly()}
        onTogglePttMode={handleTogglePttMode}
        onJoinCall={() => {
          if (isPttMode) {
            media.setAudioEnabled(false);
          }
          setHasJoined(true);
        }}
        onGoHome={() => {
          media.stopAllMedia();
          onGoHome();
        }}
      />
    );
  }

  // Strict 10-participant capacity screen
  if (call.connectionStatus === 'full') {
    return <ChannelFullScreen roomCode={roomCode} onGoHome={onGoHome} />;
  }

  const hasWeakConnection =
    !media.isAudioOnly &&
    !dismissedWeakBanner &&
    Object.values(call.peerStats).some((s) => s.level === 1);

  const totalParticipants = 1 + call.participants.length;
  const activeVideoStream = media.isScreenSharing
    ? media.screenStream
    : media.localStream;

  return (
    <div className="call-viewport flex flex-col bg-[#0f1115] text-slate-100">
      {/* Top Status Bar */}
      <header className="flex shrink-0 items-center justify-between px-3 sm:px-5 py-2.5 border-b border-[#2c323d]/60 bg-[#0f1115]/90">
        <div className="flex items-center gap-3">
          <BrandLogo compact />
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-2 rounded-xl border border-[#2c323d] bg-[#181b21] px-2.5 py-1.5 text-xs font-mono font-semibold text-white transition hover:border-emerald-500/40"
            title="Copy invite link"
          >
            <Radio className="h-3.5 w-3.5 text-emerald-400" />
            <span>{roomCode}</span>
            {copiedInvite ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {media.isAudioOnly && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 border border-emerald-500/30">
              <Wifi className="h-3 w-3" />
              Low-Bandwidth
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {call.connectionStatus === 'connecting' && (
            <span className="text-xs text-amber-300 animate-pulse">Connecting...</span>
          )}
          {call.connectionStatus === 'error' && (
            <span className="text-xs text-rose-400">
              {call.errorMessage || 'Connection error'}
            </span>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c323d] bg-[#181b21] px-2.5 py-1.5 text-xs font-medium text-slate-200">
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            <span>{totalParticipants} / 10</span>
          </div>
        </div>
      </header>

      {/* Main Call Area + Collapsible Ephemeral Chat Drawer */}
      <div className="flex flex-1 min-h-0 gap-3 px-2.5 sm:px-4 pt-2.5 pb-1">
        <div className="relative flex-1 min-w-0 min-h-0">
          <VideoGrid
            localName={displayName.trim() || 'Guest'}
            localStream={activeVideoStream}
            localMediaState={{
              isMuted: isPttMode ? !ptt.isTransmitting : media.isMuted,
              isCameraOff: media.isCameraOff,
              isAudioOnly: media.isAudioOnly,
              isScreenSharing: media.isScreenSharing,
              isPttMode,
              isTransmitting: ptt.isTransmitting,
              isSpeaking: call.localSpeaking,
            }}
            participants={call.participants}
            remoteStreams={call.remoteStreams}
            peerStats={call.peerStats}
            audioOutputId={media.selectedAudioOutput}
          />

          {/* Solo waiting helper banner */}
          {totalParticipants === 1 && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20">
              <div className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-[#2c323d] bg-[#181b21]/90 px-4 py-1.5 text-xs text-slate-300 shadow-xl backdrop-blur-md">
                <span>You&apos;re first in channel.</span>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Copy invite link
                </button>
              </div>
            </div>
          )}

          {/* Weak network Audio-Only quick-switch prompt */}
          {hasWeakConnection && totalParticipants > 1 && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20">
              <div className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-amber-500/40 bg-[#181b21]/95 px-4 py-1.5 text-xs text-amber-200 shadow-xl backdrop-blur-md">
                <span>Weak connection detected.</span>
                <button
                  type="button"
                  onClick={() => void handleToggleAudioOnly()}
                  className="font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Switch to Audio-Only
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedWeakBanner(true)}
                  className="text-slate-400 hover:text-white"
                  aria-label="Dismiss weak connection alert"
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>

        <EphemeralChatDrawer
          isOpen={isChatOpen}
          selfId={call.selfId}
          messages={call.messages}
          onSendMessage={call.sendChatMessage}
          onClose={() => setIsChatOpen(false)}
        />
      </div>

      {/* Bottom Floating Control Dock */}
      <div className="shrink-0 px-2 sm:px-4">
        <ControlDock
          roomCode={roomCode}
          isMuted={media.isMuted}
          isCameraOff={media.isCameraOff}
          isAudioOnly={media.isAudioOnly}
          isScreenSharing={media.isScreenSharing}
          isPttMode={isPttMode}
          isTransmitting={ptt.isTransmitting}
          soundCuesMuted={soundCuesMuted}
          isChatOpen={isChatOpen}
          unreadChatCount={unreadChatCount}
          onToggleMute={handleToggleMute}
          onTogglePttMode={handleTogglePttMode}
          onPttPressStart={ptt.startTransmit}
          onPttPressEnd={ptt.stopTransmit}
          onToggleCamera={() => void handleToggleCamera()}
          onToggleAudioOnly={() => void handleToggleAudioOnly()}
          onToggleScreenShare={() => void handleToggleScreenShare()}
          onSendReaction={call.sendReaction}
          onCopyInvite={handleCopyInvite}
          copiedInvite={copiedInvite}
          onToggleChat={handleToggleChat}
          onToggleSoundCues={handleToggleSoundCues}
          onLeave={handleLeaveCall}
        />
      </div>

      {/* Floating Ephemeral Reactions */}
      <FloatingReactions reactions={call.reactions} />

      {/* Toast Notification */}
      {toastText && (
        <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full border border-emerald-500/30 bg-[#181b21]/95 px-4 py-2 text-xs font-medium text-emerald-300 shadow-2xl backdrop-blur-md">
          {toastText}
        </div>
      )}
    </div>
  );
}
