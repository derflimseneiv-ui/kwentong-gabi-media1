import React, { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';

interface MonetagAdBannerProps {
  zoneId?: string;
  title?: string;
}

export const MonetagAdBanner: React.FC<MonetagAdBannerProps> = ({
  title = 'Sponsored Community Spotlight',
}) => {
  const adContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Monetag / Ad network script integration safety fallback
    // If publisher script is configured in index.html, this container will host the ad slot cleanly.
    const container = adContainerRef.current;
    if (container && !container.dataset.loaded) {
      container.dataset.loaded = 'true';
      // In-page non-intrusive banner fallback or tag execution slot
    }
  }, []);

  return (
    <div className="w-full my-3 p-3 bg-gradient-to-r from-zinc-900 via-zinc-950 to-zinc-900 border border-zinc-800/80 rounded-2xl shadow-md flex items-center justify-between gap-3 overflow-hidden">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-gradient-to-br from-rose-600/20 to-amber-600/20 border border-rose-500/30 rounded-xl text-rose-400 shrink-0">
          <Sparkles className="w-4 h-4 animate-pulse" />
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-md uppercase tracking-wider">
              Ad
            </span>
            <span className="text-xs font-bold text-zinc-200">{title}</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Suportahan ang mga creator ng KwentongGabi. Pakinggan ang mga handog na kwento at handog ng ating komunidad.
          </p>
        </div>
      </div>

      <div ref={adContainerRef} id="monetag-native-ad-slot" className="shrink-0 text-right">
        <a
          href="https://kwentong-gabi-media1.onrender.com"
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-[11px] font-semibold transition-colors block"
        >
          Tuklasin
        </a>
      </div>
    </div>
  );
};
