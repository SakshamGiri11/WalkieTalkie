import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Flame,
  Plus,
  Radio,
  ShieldCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  createChannel,
  isValidChannelCodeFormat,
  normalizeChannelCodeInput,
} from '../lib/api';

interface LandingPageProps {
  onNavigateToCall: (roomCode: string) => void;
}

function generateLocalFallbackCode(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `WT-${suffix}`;
}

export function LandingPage({ onNavigateToCall }: LandingPageProps) {
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  const handleStartCall = async () => {
    setIsCreating(true);
    setJoinError(null);
    try {
      const room = await createChannel();
      onNavigateToCall(room.code);
    } catch {
      // Fallback to generating a valid WT-XXXX code locally if API is waking up
      onNavigateToCall(generateLocalFallbackCode());
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeChannelCodeInput(joinInput);
    if (!isValidChannelCodeFormat(normalized)) {
      setJoinError('Enter a 4-character code (e.g. WT-K9M2 or K9M2) or invite link.');
      return;
    }
    setJoinError(null);
    onNavigateToCall(normalized);
  };

  return (
    <div className="min-h-screen bg-[#0f1115] text-slate-100 flex flex-col">
      {/* Header */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5">
        <BrandLogo />
        <div className="flex items-center gap-2">
          {canInstall && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-[#181b21] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs text-slate-300 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="sm:hidden">2–10 Peers</span>
            <span className="hidden sm:inline">2–10 People • Ideal for 4</span>
          </div>
        </div>
      </header>

      {/* Main Hero */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 sm:px-6 py-6 sm:py-12 lg:py-16">
        <div className="grid items-center gap-8 lg:gap-10 lg:grid-cols-12">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-amber-300 leading-normal">
              <Radio className="h-3.5 w-3.5 shrink-0" />
              <span>Zero sign-up • Ephemeral chat • Push-to-Talk</span>
            </div>

            <h1 className="text-[1.9rem] sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.16] sm:leading-[1.08]">
              Drop-in video &amp; voice,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-amber-300">
                built like a walkie-talkie.
              </span>
            </h1>

            <p className="max-w-xl text-[15px] sm:text-lg text-slate-400 leading-relaxed">
              Spin up an encrypted channel in one tap, share a short{' '}
              <code className="rounded bg-[#181b21] px-1.5 py-0.5 font-mono text-[13px] sm:text-sm text-emerald-300 border border-[#2c323d]">
                WT-XXXX
              </code>{' '}
              code, and talk effortlessly with your crew. When everyone leaves,
              the chat vanishes permanently.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch pt-1 sm:pt-2">
              <button
                type="button"
                onClick={handleStartCall}
                disabled={isCreating}
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
              >
                <Plus className="h-5 w-5" />
                {isCreating ? 'Opening Channel...' : 'Start a Call'}
              </button>

              <form
                onSubmit={handleJoinSubmit}
                className="flex flex-1 max-w-md items-center gap-1.5 rounded-xl border border-[#2c323d] bg-[#181b21] p-1.5 focus-within:border-emerald-500/70"
              >
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value);
                    if (joinError) setJoinError(null);
                  }}
                  placeholder="Code (WT-K9M2) or link"
                  className="min-w-0 flex-1 bg-transparent px-2.5 sm:px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none font-mono"
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#21262e] px-3.5 sm:px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-[#2c323d]"
                >
                  Join
                  <ArrowRight className="h-4 w-4 text-emerald-400" />
                </button>
              </form>
            </div>

            {joinError && (
              <p className="text-xs font-medium text-rose-400 leading-normal">{joinError}</p>
            )}
          </div>

          {/* Right Column: WalkieTalkie Channel Card Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#2c323d] bg-[#181b21] p-4 sm:p-6 shadow-2xl">
              <div className="flex items-center justify-between gap-2 border-b border-[#2c323d] pb-3.5 sm:pb-4 mb-4 sm:mb-5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="font-mono text-sm font-semibold text-white">
                    WT-K9M2
                  </span>
                </div>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 border border-amber-500/30 whitespace-nowrap">
                  4 / 10 Connected
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {[
                  { name: 'Maya', status: 'Speaking', accent: 'ring-emerald-400', badge: 'bg-emerald-500/20 text-emerald-300' },
                  { name: 'Devon', status: 'PTT Ready', accent: 'ring-[#2c323d]', badge: 'bg-[#21262e] text-slate-300' },
                  { name: 'Sam', status: 'Talking', accent: 'ring-amber-400', badge: 'bg-amber-500 text-slate-950 font-bold' },
                  { name: 'Alex', status: 'Audio-Only', accent: 'ring-[#2c323d]', badge: 'bg-[#21262e] text-emerald-300' },
                ].map((tile) => (
                  <div
                    key={tile.name}
                    className={`rounded-2xl bg-[#0f1115] p-3 sm:p-4 ring-1 ${tile.accent} flex flex-col justify-between h-24 sm:h-28`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-[#181b21] text-xs font-bold text-slate-200 border border-[#2c323d]">
                        {tile.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className={`truncate rounded-full px-2 py-0.5 text-[10px] ${tile.badge}`}>
                        {tile.status}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-300">
                      {tile.name}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 sm:mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs text-slate-300">
                <div className="flex items-center gap-2.5 rounded-xl bg-[#0f1115] p-3 border border-[#2c323d]/60">
                  <Radio className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>Spacebar Push-to-Talk</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-[#0f1115] p-3 border border-[#2c323d]/60">
                  <Wifi className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>1-Tap Audio-Only</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-[#0f1115] p-3 border border-[#2c323d]/60">
                  <Flame className="h-4 w-4 text-rose-400 shrink-0" />
                  <span>Zero-Trace Ephemeral Chat</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-[#0f1115] p-3 border border-[#2c323d]/60">
                  <Users className="h-4 w-4 text-sky-400 shrink-0" />
                  <span>Hard Cap: 10 Peers</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-[#2c323d]/50 px-4 sm:px-6 py-4 sm:py-5 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>Peer-to-peer WebRTC media • Ephemeral signaling</span>
        </div>
        {canInstall ? (
          <button
            type="button"
            onClick={() => void promptInstall()}
            className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            Install WalkieTalkie App
          </button>
        ) : (
          <span>{isInstalled ? 'Installed App' : 'Installable PWA'}</span>
        )}
      </footer>
    </div>
  );
}
