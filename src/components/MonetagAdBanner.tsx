import React, { useMemo } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';

interface MonetagAdBannerProps {
  variant?: 'banner' | 'native';
  title?: string;
  subtitle?: string;
  ctaText?: string;
  sponsorUrl?: string;
}

const MONETAG_SPONSOR_URL = 'https://arwf.org/4/124ee1f36de241c7343b305485326811';

export const MonetagAdBanner: React.FC<MonetagAdBannerProps> = ({
  variant = 'banner',
  title = 'Sponsored Partner Spotlight',
  subtitle = 'Suportahan ang mga libreng kwento sa pamamagitan ng aming partners.',
  ctaText = 'Visit Sponsor',
  sponsorUrl = MONETAG_SPONSOR_URL,
}) => {
  const isNative = variant === 'native';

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
  }, [isNative]);

  return (
    <aside
      aria-label="Sponsored Advertisement"
      className="relative z-1 w-full my-2 p-4 bg-gradient-to-r from-zinc-900 via-zinc-950 to-zinc-900 border border-zinc-800/90 rounded-2xl shadow-lg flex flex-col gap-3 overflow-hidden"
    >
      {/* YouTube-style in-feed sponsored header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-gradient-to-br from-amber-500/20 to-rose-500/20 border border-amber-500/30 rounded-xl text-amber-400 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded uppercase tracking-wider shrink-0">
                Ad
              </span>
              <span className="text-xs font-bold text-zinc-100 truncate">{title}</span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5 truncate">{subtitle}</p>
          </div>
        </div>

        <a
          href={sponsorUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-[11px] rounded-xl shadow transition-colors inline-flex items-center gap-1 shrink-0"
        >
          <span>{ctaText}</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Sandboxed in-feed ad frame (cannot overlap header or hijack scroll/taps) */}
      <div
        className={`w-full flex items-center justify-center rounded-xl bg-black/50 border border-zinc-800/70 overflow-hidden ${
          isNative ? 'min-h-[60px]' : 'min-h-[54px]'
        }`}
      >
        <iframe
          title={isNative ? 'Adsterra Native In-Feed Ad' : 'Adsterra 320x50 Banner Ad'}
          srcDoc={iframeSrcDoc}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          loading="lazy"
          scrolling="no"
          className={`border-0 max-w-full block ${
            isNative ? 'w-[320px] h-[60px]' : 'w-[320px] h-[50px]'
          }`}
        />
      </div>
    </aside>
  );
};
