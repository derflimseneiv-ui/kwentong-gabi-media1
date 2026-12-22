import React, { useState, useEffect } from 'react';
import { PolicyModal } from './PolicyModal';
import { ExternalLink, Copy, Check, Sparkles } from 'lucide-react';

interface FooterViewProps {
  onOpenPromoDemo?: () => void;
}

export const FooterView: React.FC<FooterViewProps> = ({ onOpenPromoDemo }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [initialPolicy, setInitialPolicy] = useState<'privacy' | 'terms' | 'monetization' | 'ads'>('privacy');
  const [copied, setCopied] = useState(false);
  const siteUrl = 'https://kwentonggabi.flimzkiecreator.com';

  useEffect(() => {
    const closeOverlays = () => setModalOpen(false);
    window.addEventListener('kwentonggabi:close-overlays', closeOverlays);
    return () => window.removeEventListener('kwentonggabi:close-overlays', closeOverlays);
  }, []);

  const openPolicy = (policy: 'privacy' | 'terms' | 'monetization' | 'ads') => {
    setInitialPolicy(policy);
    setModalOpen(true);
    try {
      window.dispatchEvent(
        new CustomEvent('kwentonggabi:push-guard', { detail: { kind: 'policy_modal' } })
      );
    } catch {
      // Ignore event dispatch error
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(siteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <>
      <footer className="w-full bg-zinc-950 border-t border-zinc-900 py-8 px-4 text-center text-xs text-zinc-500 pb-32 space-y-4">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-rose-600 flex items-center justify-center text-white font-bold text-xs">
              K
            </div>
            <span className="font-bold text-zinc-300">KwentongGabi Audio</span>
            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              Official Live Site
            </span>
          </div>

          {/* Official Subdomain Shareable Link Box */}
          <div className="flex items-center gap-2 bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-800">
            <span className="text-[11px] font-mono text-rose-400 truncate max-w-[200px] sm:max-w-[260px]">{siteUrl}</span>
            <button
              onClick={handleCopy}
              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0"
              title="Kopyahin ang Official Link"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors shrink-0"
              title="Buksan ang Official Site"
            >
              <ExternalLink className="w-3.5 h-3.5 text-rose-400" />
            </a>
          </div>

          {/* Promo Demo Button */}
          {onOpenPromoDemo && (
            <button
              onClick={onOpenPromoDemo}
              className="px-4 py-2 bg-gradient-to-r from-rose-600/20 to-amber-600/20 hover:from-rose-600/30 hover:to-amber-600/30 border border-rose-500/40 text-rose-300 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow transition-all"
            >
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>Promotional Demo</span>
            </button>
          )}
        </div>

        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-zinc-900">
          {/* Compact Policy Links */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-zinc-400 text-xs">
            <button onClick={() => openPolicy('privacy')} className="hover:text-rose-400 transition-colors">
              Privacy Policy
            </button>
            <span>•</span>
            <button onClick={() => openPolicy('terms')} className="hover:text-rose-400 transition-colors">
              Terms of Service
            </button>
            <span>•</span>
            <button onClick={() => openPolicy('monetization')} className="hover:text-rose-400 transition-colors">
              70/30 Revenue Share
            </button>
            <span>•</span>
            <button onClick={() => openPolicy('ads')} className="hover:text-rose-400 transition-colors">
              Ad Monetization
            </button>
          </div>

          <div className="text-[11px] text-zinc-600 font-mono">
            © 2026 Flimzkie Computer Programming Services · KwentongGabi. All rights reserved.
          </div>
        </div>
      </footer>

      <PolicyModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialPolicy={initialPolicy}
      />
    </>
  );
};

