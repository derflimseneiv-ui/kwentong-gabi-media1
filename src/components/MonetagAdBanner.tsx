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
  const bannerLoadedRef = useRef<boolean>(false);

  useEffect(() => {
    if (bannerLoadedRef.current) return;
    bannerLoadedRef.current = true;

    const container = adContainerRef.current;
    if (!container) return;

    try {
      // 1. Inject Adsterra / Monetag atOptions script
      const optionsScript = document.createElement('script');
      optionsScript.innerHTML = `
        window.atOptions = {
          'key' : 'cda91a258d3f6631f38a40e8454c2c81',
          'format' : 'iframe',
          'height' : 50,
          'width' : 320,
          'params' : {}
        };
      `;
      container.appendChild(optionsScript);

      // 2. Inject Adsterra banner script
      const adScript1 = document.createElement('script');
      adScript1.type = 'text/javascript';
      adScript1.async = true;
      adScript1.src = 'https://bicea.org/22/cda91a258d3f6631f38a40e8454c2c81';
      adScript1.setAttribute('data-cfasync', 'false');
      container.appendChild(adScript1);
    } catch (err) {
      console.warn('Adsterra banner inject failed:', err);
    }
  }, []);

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
            Parang YouTube-style in-feed ad: Suportahan ang komunidad nang hindi natatakpan ang header ng app.
          </p>
        </div>
      </div>

      <div
        ref={adContainerRef}
        id="adsterra-banner-slot"
        className="shrink-0 w-full sm:w-auto flex items-center justify-center min-h-[50px] overflow-x-auto rounded-xl bg-black/40 p-1 border border-zinc-800/60"
      />
    </div>
  );
};
