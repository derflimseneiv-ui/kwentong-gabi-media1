import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Headphones, Radio, Sparkles } from 'lucide-react';

interface MonetagAdBannerProps {
  variant?: 'banner' | 'native';
  title?: string;
  subtitle?: string;
  ctaText?: string;
  sponsorUrl?: string;
  autoRotateMs?: number;
}

const MONETAG_SPONSOR_URL = 'https://arwf.org/4/124ee1f36de241c7343b305485326811';

const AUDIO_SPONSOR_ROTATION = [
  {
    headline: '☕ Midnight Kape, Earbuds & Listener Perks',
    sub: 'I-tap dito para makita ang special sponsor offer habang nakikinig',
    badge: 'Sponsored • KwentongGabi Partner',
  },
  {
    headline: '🎧 Upgrade Your Late-Night Audio Experience',
    sub: 'Suportahan ang mga Pinoy storytellers — libre ang Episode 1 dahil sa partners',
    badge: 'Ad • Audio Companion',
  },
  {
    headline: '🌙 Exclusive Night-Owl Deals & Promos',
    sub: 'Check out featured deals nang hindi naiistorbo ang pakikinig mo',
    badge: 'Sponsored • Listener Pick',
  },
];

export const MonetagAdBanner: React.FC<MonetagAdBannerProps> = ({
  variant = 'banner',
  title,
  subtitle,
  ctaText = 'Buksan',
  sponsorUrl = MONETAG_SPONSOR_URL,
  autoRotateMs = 35000,
}) => {
  const isNative = variant === 'native';
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [hasExternalFill, setHasExternalFill] = useState(false);
  const [rotationIndex, setRotationIndex] = useState(() => (isNative ? 1 : 0));
  const [refreshTick, setRefreshTick] = useState(0);

  // Automatically rotate & refresh ad creatives when user stays steady on the screen
  useEffect(() => {
    const timer = window.setInterval(() => {
      setRotationIndex((prev) => (prev + 1) % AUDIO_SPONSOR_ROTATION.length);
      setRefreshTick((prev) => prev + 1);
    }, autoRotateMs);
    return () => window.clearInterval(timer);
  }, [autoRotateMs]);

  const currentSpot = AUDIO_SPONSOR_ROTATION[rotationIndex];

  const displayTitle = title || currentSpot.badge;
  const displaySubtitle =
    subtitle ||
    (isNative
      ? 'Suportahan ang mga Filipino voice creators para manatiling libre ang Episode 1.'
      : 'Sulitin ang midnight listening session — i-check ang featured partner ngayon.');

  const iframeSrcDoc = useMemo(() => {
    if (isNative) {
      return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 60px;
        overflow: hidden;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    </style>
    <script>
      window.onerror = function() { return true; };
    </script>
  </head>
  <body>
    <script data-cfasync="false" src="https://bicea.org/14/705b7081522349e0d0f869fe2a2bba1e"></script>
  </body>
</html>`;
    }

    return `<!DOCTYPE html>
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
</html>`;
  }, [isNative, refreshTick]);

  const checkAdFill = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc || !doc.body) return;
      const renderedNode = doc.body.querySelector('iframe, img, ins, a[href], div > *');
      if (renderedNode) {
        const rect = renderedNode.getBoundingClientRect();
        if (rect.width >= 40 && rect.height >= 20) {
          setHasExternalFill(true);
        }
      }
    } catch {
      // Ignore cross-origin check failures
    }
  };

  useEffect(() => {
    setHasExternalFill(false);
    const t1 = window.setTimeout(checkAdFill, 900);
    const t2 = window.setTimeout(checkAdFill, 2600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [iframeSrcDoc]);

  return (
    <aside
      aria-label="Sponsored Advertisement"
      className="relative z-1 w-full my-2 p-4 bg-gradient-to-r from-zinc-900/95 via-zinc-950 to-zinc-900/95 border border-amber-500/25 rounded-2xl shadow-lg flex flex-col gap-3 overflow-hidden"
    >
      {/* YouTube / Spotify-style audio sponsor header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 via-rose-500/20 to-purple-500/20 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
            {isNative ? <Radio className="w-5 h-5" /> : <Headphones className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-amber-500 text-zinc-950 rounded uppercase tracking-wider shrink-0">
                Ad
              </span>
              <span className="text-xs sm:text-sm font-bold text-zinc-100 truncate">
                {displayTitle}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">{displaySubtitle}</p>
          </div>
        </div>

        <a
          href={sponsorUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-zinc-950 font-extrabold text-xs rounded-xl shadow-md transition-all inline-flex items-center gap-1.5 shrink-0"
        >
          <span>{ctaText}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Live Adsterra Container (auto-reveals when external creative fills; otherwise shows clickable audio-native banner) */}
      <div
        className={`relative w-full rounded-xl border border-zinc-800/80 overflow-hidden transition-all ${
          hasExternalFill
            ? isNative
              ? 'min-h-[60px] bg-black/40 flex items-center justify-center'
              : 'min-h-[52px] bg-black/40 flex items-center justify-center'
            : 'min-h-[52px] bg-gradient-to-r from-zinc-900 via-amber-950/20 to-zinc-900'
        }`}
      >
        {!hasExternalFill && (
          <a
            href={sponsorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-amber-500/10 transition-colors group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0 group-hover:scale-110 transition-transform" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-200 truncate group-hover:text-amber-300 transition-colors">
                  {currentSpot.headline}
                </div>
                <div className="text-[10px] text-zinc-400 truncate">
                  {currentSpot.sub}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-amber-400 shrink-0 flex items-center gap-1">
              Tingnan <ExternalLink className="w-3 h-3" />
            </span>
          </a>
        )}

        <iframe
          key={refreshTick}
          ref={iframeRef}
          title={isNative ? 'Adsterra Native In-Feed Ad' : 'Adsterra 320x50 Banner Ad'}
          srcDoc={iframeSrcDoc}
          onLoad={checkAdFill}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          loading="lazy"
          scrolling="no"
          className={
            hasExternalFill
              ? `border-0 max-w-full block ${isNative ? 'w-[320px] h-[60px]' : 'w-[320px] h-[50px]'}`
              : 'w-0 h-0 border-0 opacity-0 pointer-events-none absolute'
          }
        />
      </div>
    </aside>
  );
};
