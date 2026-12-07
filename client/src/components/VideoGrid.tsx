import { useRef, useState } from 'react';
import { Columns2, PictureInPicture2 } from 'lucide-react';
import type {
  ParticipantMediaState,
  PeerConnectionStats,
  RoomParticipant,
} from '../types';
import { VideoTile } from './VideoTile';

interface VideoGridProps {
  localName: string;
  localStream: MediaStream | null;
  localMediaState: ParticipantMediaState;
  participants: RoomParticipant[];
  remoteStreams: Record<string, MediaStream>;
  peerStats: Record<string, PeerConnectionStats>;
  audioOutputId?: string;
}

function getGridClass(total: number): string {
  if (total === 1) {
    return 'grid-cols-1 grid-rows-1 max-w-4xl mx-auto';
  }
  if (total === 2) {
    return 'grid-cols-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1';
  }
  // 3-4 participants: Ideal 2x2 edge-to-edge layout
  if (total <= 4) {
    return 'grid-cols-2 grid-rows-2';
  }
  // 5-6 participants: 3x2 on desktop, 2x3 on mobile
  if (total <= 6) {
    return 'grid-cols-2 grid-rows-3 md:grid-cols-3 md:grid-rows-2';
  }
  // 7-8 participants: 4x2 on desktop, 2x4 on mobile
  if (total <= 8) {
    return 'grid-cols-2 grid-rows-4 lg:grid-cols-4 lg:grid-rows-2';
  }
  // 9-10 participants: 5x2 on wide desktop, 2x5 on mobile
  return 'grid-cols-2 grid-rows-5 lg:grid-cols-5 lg:grid-rows-2';
}

export function VideoGrid({
  localName,
  localStream,
  localMediaState,
  participants,
  remoteStreams,
  peerStats,
  audioOutputId,
}: VideoGridProps) {
  const totalCount = 1 + participants.length;
  const [twoPersonLayout, setTwoPersonLayout] = useState<'pip' | 'split'>('pip');

  // Draggable corner self-view state (offset from bottom-right in px)
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handlePipPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const target = e.currentTarget;
    if (!container) return;

    target.setPointerCapture(e.pointerId);
    const containerRect = container.getBoundingClientRect();
    const pipRect = target.getBoundingClientRect();

    const currentX = pipPos?.x ?? pipRect.left - containerRect.left;
    const currentY = pipPos?.y ?? pipRect.top - containerRect.top;

    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: currentX,
      origY: currentY,
    };
  };

  const handlePipPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const container = containerRef.current;
    const target = e.currentTarget;
    if (!drag || !container) return;

    const maxX = Math.max(8, container.clientWidth - target.offsetWidth - 8);
    const maxY = Math.max(8, container.clientHeight - target.offsetHeight - 8);

    const nextX = Math.min(maxX, Math.max(8, drag.origX + (e.clientX - drag.startX)));
    const nextY = Math.min(maxY, Math.max(8, drag.origY + (e.clientY - drag.startY)));
    setPipPos({ x: nextX, y: nextY });
  };

  const handlePipPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
    }
  };

  // Dedicated 2-participant view with Draggable Corner Self-View + Split toggle
  if (totalCount === 2 && twoPersonLayout === 'pip') {
    const remote = participants[0];
    return (
      <div
        ref={containerRef}
        className="relative h-full w-full min-h-0 overflow-hidden"
      >
        <VideoTile
          name={remote.name}
          stream={remoteStreams[remote.socketId] ?? null}
          mediaState={remote.mediaState}
          stats={peerStats[remote.socketId]}
          audioOutputId={audioOutputId}
        />

        {/* Layout switch pill */}
        <button
          type="button"
          onClick={() => setTwoPersonLayout('split')}
          title="Switch to Split View"
          className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-lg bg-black/60 px-2.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md border border-white/10 transition hover:bg-black/80"
        >
          <Columns2 className="h-3.5 w-3.5 text-emerald-400" />
          Split View
        </button>

        {/* Draggable corner self-view */}
        <div
          onPointerDown={handlePipPointerDown}
          onPointerMove={handlePipPointerMove}
          onPointerUp={handlePipPointerUp}
          onPointerCancel={handlePipPointerUp}
          style={
            pipPos
              ? { left: `${pipPos.x}px`, top: `${pipPos.y}px` }
              : { right: '14px', bottom: '14px' }
          }
          className="absolute z-20 h-28 w-40 sm:h-36 sm:w-52 cursor-grab active:cursor-grabbing touch-none rounded-2xl shadow-2xl"
          title="Drag self-view"
        >
          <VideoTile
            name={localName}
            stream={localStream}
            mediaState={localMediaState}
            isLocal
            compact
          />
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full min-h-0">
      {totalCount === 2 && twoPersonLayout === 'split' && (
        <button
          type="button"
          onClick={() => setTwoPersonLayout('pip')}
          title="Switch to Speaker + Self-View"
          className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-lg bg-black/60 px-2.5 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md border border-white/10 transition hover:bg-black/80"
        >
          <PictureInPicture2 className="h-3.5 w-3.5 text-emerald-400" />
          Floating View
        </button>
      )}

      <div
        className={`grid h-full w-full min-h-0 gap-2.5 sm:gap-3 ${getGridClass(
          totalCount,
        )}`}
      >
        <div className="min-h-0 min-w-0 h-full w-full">
          <VideoTile
            name={localName}
            stream={localStream}
            mediaState={localMediaState}
            isLocal
            compact={totalCount >= 7}
          />
        </div>

        {participants.map((peer) => (
          <div key={peer.socketId} className="min-h-0 min-w-0 h-full w-full">
            <VideoTile
              name={peer.name}
              stream={remoteStreams[peer.socketId] ?? null}
              mediaState={peer.mediaState}
              stats={peerStats[peer.socketId]}
              audioOutputId={audioOutputId}
              compact={totalCount >= 7}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
