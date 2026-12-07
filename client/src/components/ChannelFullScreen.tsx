import { ArrowLeft, Radio, Users } from 'lucide-react';

interface ChannelFullScreenProps {
  roomCode: string;
  onGoHome: () => void;
}

export function ChannelFullScreen({ roomCode, onGoHome }: ChannelFullScreenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f1115] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#2c323d] bg-[#181b21] p-8 text-center shadow-2xl">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30">
          <Users className="h-7 w-7 text-amber-400" />
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#21262e] px-3 py-1 text-xs font-mono text-slate-300 mb-3">
          <Radio className="h-3.5 w-3.5 text-amber-400" />
          {roomCode}
        </div>
        <h1 className="text-2xl font-bold text-white">Channel Full (Max 10)</h1>
        <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
          This WalkieTalkie channel has reached its 10-participant capacity limit for
          optimal call quality. Ask someone to drop off or start a fresh channel.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to WalkieTalkie Home
        </button>
      </div>
    </div>
  );
}
