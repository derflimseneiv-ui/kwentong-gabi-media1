import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    if (!showInstallGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowInstallGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInstallGuide]);

  // Hide cleanly once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowInstallGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="min-h-[36px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-[#9f1d35] via-rose-600 to-amber-500 hover:from-rose-600 hover:to-amber-400 border border-amber-400/30 text-white rounded-xl text-[11px] font-bold shadow-md shadow-rose-950/60 transition-all active:scale-95 shrink-0"
        title="Install KwentongGabi App"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>

      {showInstallGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install KwentongGabi App"
          onClick={() => setShowInstallGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl bg-[#14090e] border border-amber-500/40 p-6 shadow-2xl space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              aria-label="Isara"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pr-6">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#9f1d35] via-rose-600 to-amber-500 flex items-center justify-center text-white shadow-lg shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-zinc-100">
                  Install KwentongGabi
                </h3>
                <p className="text-xs text-amber-300/90">
                  Midnight Radio sa Home Screen mo
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="bg-[#0c070a] border border-[#3a1d26] p-4 rounded-2xl space-y-2.5 text-xs text-zinc-200 leading-relaxed">
                <p className="font-bold text-amber-300">
                  Tap Share then &apos;Add to Home Screen&apos; to install KwentongGabi
                </p>
                <div className="flex items-center gap-2 text-zinc-300">
                  <Share className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    1. I-tap ang <strong>Share</strong> icon sa ibaba/itaas ng Safari.
                  </span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300">
                  <PlusSquare className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    2. Piliin ang <strong>Add to Home Screen</strong> at i-tap ang <strong>Add</strong>.
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-[#0c070a] border border-[#3a1d26] p-4 rounded-2xl space-y-2 text-xs text-zinc-300 leading-relaxed">
                <p className="font-bold text-amber-300">
                  I-install ang KwentongGabi sa Browser Menu:
                </p>
                <p>
                  1. I-tap ang <strong>⋮ Menu</strong> (o Share icon) sa browser mo.
                </p>
                <p>
                  2. Piliin ang <strong>Install app</strong> o <strong>Add to Home screen</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full min-h-[42px] py-2.5 bg-gradient-to-r from-[#9f1d35] via-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white rounded-xl text-xs font-extrabold transition-all"
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
