import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Play, Sparkles } from 'lucide-react';
import { AudioStory } from '../types';

interface MidRollAdBreakCardProps {
  story: AudioStory | null;
  isVisible: boolean;
  onContinueListening: () => void;
}

const MONETAG_SPONSOR_URL = 'https://arwf.org/4/124ee1f36de241c7343b305485326811';

export const MidRollAdBreakCard: React.FC<MidRollAdBreakCardProps> = ({
  story,
  isVisible,
  onContinueListening,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [hasExternalFill, setHasExternalFill] = useState(false);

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
    []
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
      // Ignore cross-origin check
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
  }, [isVisible]);

  if (!isVisible || !story) return null;

  return (
    <aside
      aria-label="Mid-Story Ad Break"
      className="fixed z-40 bottom-20 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-20 sm:w-[400px] animate-fade-in"
    >
      <div className="bg-zinc-950/95 backdrop-blur-xl border border-amber-500/45 rounded-2xl shadow-2xl shadow-black/90 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-amber-500 text-zinc-950 rounded text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                Ad Break
              </span>
              <span className="text-xs font-bold text-zinc-100 truncate">
                Sponsored · KwentongGabi Partner
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 truncate mt-0.5">
              Sandaling break sa kalagitnaan ng "{story.title}"
            </p>
          </div>
        </div>

        <div className="relative w-full min-h-[52px] rounded-xl border border-zinc-800 bg-gradient-to-r from-zinc-900 via-amber-950/20 to-zinc-900 overflow-hidden flex items-center justify-center">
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
                    Suportado ng KwentongGabi Sponsors
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    Libre ang mga mahahabang Episode 1 dahil sa partners
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-amber-400 shrink-0 inline-flex items-center gap-1">
                Visit <ExternalLink className="w-3 h-3" />
              </span>
            </a>
          )}

          <iframe
            ref={iframeRef}
            title="Mid-Story Sponsor Banner"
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

        <button
          type="button"
          onClick={onContinueListening}
          className="w-full min-h-[42px] py-2 px-4 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white font-bold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Continue Listening</span>
        </button>
      </div>
    </aside>
  );
};
