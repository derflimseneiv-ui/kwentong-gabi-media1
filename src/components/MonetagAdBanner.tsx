import React from 'react';
import { Sparkles } from 'lucide-react';

interface MonetagAdBannerProps {
  zoneId?: string;
  title?: string;
}

export const MonetagAdBanner: React.FC<MonetagAdBannerProps> = ({
  title = 'Sponsored Community Spotlight',
}) => {
  return (
    <div className="w-full my-4 p-3.5 bg-gradient-to-r from-zinc-900 via-zinc-950 to-zinc-900 border border-zinc-800/80 rounded-2xl shadow-lg flex flex-col sm:flex-row items-center justify-between gap-3 overflow-hidden">
      <div className="flex items-center gap-3 w-full sm:w-auto">
        <div className="p-2.5 bg-gradient-to-br from-rose-600/20 to-amber-600/20 border border-rose-500/30 rounded-xl text-rose-400 shrink-0">
          <Sparkles className="w-4 h-4 animate-pulse" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-md uppercase tracking-wider">
              Sponsored
            </span>
            <span className="text-xs font-bold text-zinc-200 truncate">{title}</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5 truncate sm:whitespace-normal">
            Safe in-feed placeholder slot. Walang auto-redirect o popunder script.
          </p>
        </div>
      </div>

      <div className="shrink-0 w-full sm:w-auto flex items-center justify-center min-h-[50px] rounded-xl bg-black/40 p-2 border border-zinc-800/60 text-xs text-zinc-500 font-mono">
        Ad Slot Ready
      </div>
    </div>
  );
};
