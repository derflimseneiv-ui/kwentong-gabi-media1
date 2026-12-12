import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Play, Sparkles, Clock } from 'lucide-react';
import { AudioStory } from '../types';
import { MIDROLL_COUNTDOWN_SECONDS } from '../utils/adMarkers';

interface MidRollAdBreakCardProps {
  story: AudioStory;
  markerIndex: number;
  totalMarkers: number;
  pausedAtSec: number;
  onContinueListening: () => void;
}

const MONETAG_SPONSOR_URL = 'https://arwf.org/4/124ee1f36de241c7343b305485326811';

export const MidRollAdBreakCard: React.FC<MidRollAdBreakCardProps> = ({
  story,
  markerIndex,
  totalMarkers,
  pausedAtSec,
  onContinueListening,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [hasExternalFill, setHasExternalFill] = useState(false);
  const [countdown, setCountdown] = useState<number>(MIDROLL_COUNTDOWN_SECONDS);

  useEffect(() => {
    setCountdown(MIDROLL_COUNTDOWN_SECONDS);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [story.id, markerIndex]);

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
    [story.id, markerIndex]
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
    setHasExternalFill(false);
    const t1 = window.setTimeout(checkFill, 900);
    const t2 = window.setTimeout(checkFill, 2400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [iframeSrcDoc]);

  const mins = Math.floor(pausedAtSec / 60);
  const secs = Math.floor(pausedAtSec % 60);
  const pausedTimestamp = `${mins}:${secs.toString().padStart(2, '0')}`;
  const canSkip = countdown <= 0;

  return (
    <div
      role="region"
      aria-label="YouTube-Style Ad Break"
      className="rounded-2xl border border-amber-500/55 bg-gradient-to-br from-[#1b0e12] via-[#12090d] to-[#0a080b] p-3.5 space-y-3 shadow-xl animate-fade-in"
    >
      {/* Clear YouTube-Style Ad Break Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 bg-amber-400 text-zinc-950 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0">
            Ad Break {markerIndex + 1}/{Math.max(1, totalMarkers)}
          </span>
          <span className="text-[11px] font-bold text-zinc-100 truncate">
            Sponsored · KwentongGabi Partner
          </span>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-mono tabular-nums text-amber-300 shrink-0">
          <Clock className="w-3 h-3" />
          {canSkip ? 'Ready' : `${countdown}s`}
        </span>
      </div>

      <p className="text-[11px] text-zinc-300 leading-snug">
        Sandaling break sa <span className="font-mono text-amber-300">{pausedTimestamp}</span> ng{' '}
        <span className="font-semibold text-zinc-100">"{story.title}"</span>. Libre ang kwentong ito dahil sa ating sponsors.
      </p>

      {/* Bounded Non-Intrusive Sponsor Banner Slot */}
      <div className="relative w-full min-h-[54px] rounded-xl border border-[#3a2229] bg-[#0e080b] overflow-hidden flex items-center justify-center">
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

      {/* Countdown -> Clear Skip / Continue Story Action */}
      <button
        type="button"
        disabled={!canSkip}
        onClick={onContinueListening}
        className={`w-full min-h-[44px] py-2.5 px-4 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all ${
          canSkip
            ? 'bg-gradient-to-r from-[#9f1d35] via-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white shadow-lg active:scale-95 cursor-pointer'
            : 'bg-zinc-900 border border-zinc-700 text-zinc-400 cursor-not-allowed'
        }`}
      >
        <Play className="w-4 h-4 fill-current shrink-0" />
        <span>
          {canSkip
            ? 'Skip / Continue Story'
            : `Skip / Continue Story (${countdown}s)`}
        </span>
      </button>
    </div>
  );
};
