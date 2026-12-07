import type { PeerConnectionStats } from '../types';

interface SignalBarsProps {
  stats?: PeerConnectionStats;
  isLocal?: boolean;
}

export function SignalBars({ stats, isLocal = false }: SignalBarsProps) {
  const level = isLocal ? 3 : stats?.level ?? 0;

  const barColors =
    level === 3
      ? 'bg-emerald-400'
      : level === 2
        ? 'bg-amber-400'
        : level === 1
          ? 'bg-rose-500'
          : 'bg-slate-500';

  const tooltip = isLocal
    ? 'Local stream'
    : stats
      ? `Signal: ${level === 3 ? 'Strong' : level === 2 ? 'Fair' : level === 1 ? 'Poor' : 'Connecting'}${
          stats.rttMs !== null ? ` • ${stats.rttMs}ms RTT` : ''
        }${stats.packetLossPct !== null ? ` • ${stats.packetLossPct}% loss` : ''}`
      : 'Connecting peer...';

  return (
    <div
      className="inline-flex items-end gap-[2px] h-3.5 px-1.5 py-0.5 rounded bg-black/50 backdrop-blur-sm"
      title={tooltip}
      aria-label={tooltip}
    >
      <span
        className={`w-[3px] rounded-sm transition-colors ${
          level >= 1 ? barColors : 'bg-slate-600/60'
        }`}
        style={{ height: '4px' }}
      />
      <span
        className={`w-[3px] rounded-sm transition-colors ${
          level >= 2 ? barColors : 'bg-slate-600/60'
        }`}
        style={{ height: '7px' }}
      />
      <span
        className={`w-[3px] rounded-sm transition-colors ${
          level >= 3 ? barColors : 'bg-slate-600/60'
        }`}
        style={{ height: '10px' }}
      />
    </div>
  );
}
