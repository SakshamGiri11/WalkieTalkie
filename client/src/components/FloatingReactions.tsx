import type { FloatingReaction } from '../types';

interface FloatingReactionsProps {
  reactions: FloatingReaction[];
}

export function FloatingReactions({ reactions }: FloatingReactionsProps) {
  if (reactions.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      {reactions.map((item) => (
        <div
          key={item.id}
          className="absolute bottom-24 flex flex-col items-center animate-float-reaction"
          style={{ left: `${item.xPercent}%` }}
        >
          <span className="text-4xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
            {item.emoji}
          </span>
          <span className="mt-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
            {item.senderName}
          </span>
        </div>
      ))}
    </div>
  );
}
