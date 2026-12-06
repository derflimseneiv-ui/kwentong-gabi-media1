import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Headphones, Sparkles, X } from 'lucide-react';

interface TimedAudioAdToastProps {
  isPlaying: boolean;
  hasActiveAudio: boolean;
  currentTab: string;
  triggerSignal?: number;
}

const MONETAG_SPONSOR_URL = 'https://arwf.org/4/124ee1f36de241c7343b305485326811';

const DWELL_SPONSORS = [
  {
    title: 'Habang Nakikinig • Partner Deal',
    headline: '☕ Midnight Kape & Audio Treats',
    subtitle: 'Suportahan ang libre at tuloy-tuloy na kwento sa KwentongGabi.',
  },
  {
    title: 'Sponsored • Listener Spotlight',
    headline: '🎧 Featured Partner Offer Ngayong Gabi',
    subtitle: 'I-tap lang kung gusto mong tingnan — tuloy ang audio mo!',
  },
  {
    title: 'Ad • KwentongGabi Community',
    headline: '🌙 Night-Owl Perks & Exclusive Promos',
    subtitle: 'Libre ang Episode 1 dahil sa mga sumusuportang sponsors.',
  },
];

export const TimedAudioAdToast: React.FC<TimedAudioAdToastProps> = ({
  isPlaying,
  hasActiveAudio,
  currentTab,
  triggerSignal = 0,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [spotIndex, setSpotIndex] = useState(0);
  const [adTick, setAdTick] = useState(0);
  const [hasExternalFill, setHasExternalFill] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hideTimeoutRef = useRef<number | null>(null);

  const isSuppressedTab = currentTab === 'post' || currentTab === 'admin';

  const showToastAd = () => {
    if (isSuppressedTab) return;
    setSpotIndex((prev) => (prev + 1) % DWELL_SPONSORS.length);
    setAdTick((prev) => prev + 1);
    setIsVisible(true);

    if (hideTimeoutRef.current) {
      window.clearTimeout(hideTimeoutRef.current);
    }
    // Keep visible for 22 seconds so idle/listening users notice it, then auto-hide cleanly
    hideTimeoutRef.current = window.setTimeout(() => {
      setIsVisible(false);
    }, 22000);
  };

  // Dwell / steady-on-screen timer (first pop-in at 15s, then every 50s while staying or listening)
  useEffect(() => {
    if (isSuppressedTab) {
      setIsVisible(false);
      return;
    }

    const initialDelay = isPlaying ? 12000 : 18000;
    const initialTimer = window.setTimeout(() => {
      showToastAd();
    }, initialDelay);

    const repeatInterval = window.setInterval(() => {
      showToastAd();
    }, 52000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(repeatInterval);
    };
  }, [isPlaying, isSuppressedTab]);

  // Also trigger cleanly when a story finishes playing (e.g., YouTube/Spotify post-episode ad card)
  useEffect(() => {
    if (triggerSignal > 0 && !isSuppressedTab) {
      showToastAd();
    }
  }, [triggerSignal]);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) window.clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  const iframeSrcDoc = useMemo(
    () => `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 320px;
        height: 50px;
        overflow: hidden;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    </style>
    <script>
      window.onerror = function() { return true; };
      atOptions = {
        'key': 'cda91a258d3f6631f38a40e8454c2c81',
        'format': 'iframe',
        'height': 50,
        'width': 320,
        'params': {}
      };
    </script>
  </head>
  <body>
    <script data-cfasync="false" src="https://bicea.org/22/cda91a258d3f6631f38a40e8454c2c81"></script>
  </body>
</html>`,
    [adTick]
  );

  const checkFill = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc || !doc.body) return;
      const node = doc.body.querySelector('iframe, img, ins, a[href], div > *');
      if (node) {
        const rect = node.getBoundingClientRect();
        if (rect.width >= 40 && rect.height >= 20) {
          setHasExternalFill(true);
        }
      }
    } catch {
      // Ignore cross-origin checks
    }
  };

  useEffect(() => {
    if (!isVisible) return;
    setHasExternalFill(false);
    const t1 = window.setTimeout(checkFill, 900);
    const t2 = window.setTimeout(checkFill, 2400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isVisible, iframeSrcDoc]);

  if (!isVisible || isSuppressedTab) return null;

  const spot = DWELL_SPONSORS[spotIndex];

  return (
    <aside
      aria-label="Timed Audio Sponsor Card"
      className={`fixed z-30 inset-x-3 sm:inset-x-auto sm:left-5 sm:w-[340px] transition-all duration-300 animate-fade-in ${
        hasActiveAudio ? 'bottom-[16.5rem] sm:bottom-20' : 'bottom-20'
      }`}
    >
      <div className="bg-zinc-950/95 backdrop-blur-xl border border-amber-500/40 rounded-2xl shadow-2xl shadow-black/90 p-3 space-y-2.5 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.5 bg-amber-500 text-zinc-950 rounded text-[9px] font-extrabold uppercase tracking-wider shrink-0">
              Ad
            </span>
            <span className="text-[11px] font-bold text-zinc-200 truncate flex items-center gap-1">
              <Headphones className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {spot.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsVisible(false)}
            aria-label="Isara ang ad"
            title="Isara ang ad"
            className="p-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-100 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Live Adsterra or Guaranteed Audio Sponsor Banner */}
        <div className="relative w-full min-h-[52px] rounded-xl border border-zinc-800/80 bg-gradient-to-r from-zinc-900 via-amber-950/20 to-zinc-900 overflow-hidden flex items-center justify-center">
          {!hasExternalFill && (
            <a
              href={MONETAG_SPONSOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full px-3 py-2 flex items-center justify-between gap-2.5 hover:bg-amber-500/10 transition-colors group"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-zinc-100 truncate group-hover:text-amber-300">
                    {spot.headline}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">{spot.subtitle}</div>
                </div>
              </div>
              <span className="px-2.5 py-1 bg-amber-500 text-zinc-950 rounded-lg text-[10px] font-extrabold shrink-0 inline-flex items-center gap-1">
                Buksan <ExternalLink className="w-2.5 h-2.5" />
              </span>
            </a>
          )}

          <iframe
            key={adTick}
            ref={iframeRef}
            title="Timed Audio Companion Ad"
            srcDoc={iframeSrcDoc}
            onLoad={checkFill}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            scrolling="no"
            className={
              hasExternalFill
                ? 'w-[320px] h-[50px] border-0 max-w-full block'
                : 'w-0 h-0 border-0 opacity-0 pointer-events-none absolute'
            }
          />
        </div>
      </div>
    </aside>
  );
};
