import { useEffect, useRef, useState } from 'react';
import { Flame, Send, ShieldAlert, X } from 'lucide-react';
import type { EphemeralChatMessage } from '../types';

interface EphemeralChatDrawerProps {
  isOpen: boolean;
  selfId: string;
  messages: EphemeralChatMessage[];
  onSendMessage: (text: string) => void;
  onClose: () => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EphemeralChatDrawer({
  isOpen,
  selfId,
  messages,
  onSendMessage,
  onClose,
}: EphemeralChatDrawerProps) {
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendMessage(text);
    setDraft('');
  };

  return (
    <aside className="fixed inset-0 z-40 flex flex-col bg-[#181b21] sm:static sm:inset-auto sm:z-auto sm:h-full sm:w-80 lg:w-96 sm:shrink-0 sm:rounded-2xl sm:border sm:border-[#2c323d] overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#2c323d] px-4 py-3">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">Ephemeral Chat</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#21262e] hover:text-white"
          aria-label="Close chat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Zero-Persistence Privacy Notice */}
      <div className="flex items-start gap-2 border-b border-[#2c323d] bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200/90">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
        <p className="leading-relaxed">
          Chat messages on WalkieTalkie are ephemeral and permanently deleted when
          the call ends.
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500 px-6">
            <p>No messages yet.</p>
            <p className="mt-1">Drop a link or quick note — it vanishes when everyone leaves.</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.senderId === selfId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span className="font-medium text-slate-300">
                    {isSelf ? 'You' : msg.senderName}
                  </span>
                  <span>•</span>
                  <span>{formatTime(msg.timestamp)}</span>
                </div>
                <div
                  className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    isSelf
                      ? 'rounded-tr-sm bg-emerald-500 text-slate-950 font-medium'
                      : 'rounded-tl-sm bg-[#21262e] text-slate-100 border border-[#2c323d]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#2c323d] bg-[#14171c] p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder="Message channel (never saved)..."
          className="flex-1 rounded-xl border border-[#2c323d] bg-[#0f1115] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40 disabled:hover:bg-emerald-500"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
