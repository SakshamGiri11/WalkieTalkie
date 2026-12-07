import { Radio } from 'lucide-react';

interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#181b21] border border-emerald-500/35 shadow-inner">
        <Radio className="h-5 w-5 text-emerald-400" />
        <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-[#0f1115]" />
      </div>
      {!compact && (
        <div className="flex flex-col">
          <span className="text-base font-bold tracking-tight text-white leading-none">
            Walkie<span className="text-emerald-400">Talkie</span>
          </span>
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-400 mt-0.5">
            Instant Channels
          </span>
        </div>
      )}
    </div>
  );
}
