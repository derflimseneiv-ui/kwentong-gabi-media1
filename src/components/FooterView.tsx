import React, { useState } from 'react';
import { PolicyModal } from './PolicyModal';

export const FooterView: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [initialPolicy, setInitialPolicy] = useState<'privacy' | 'terms' | 'monetization' | 'ads'>('privacy');

  const openPolicy = (policy: 'privacy' | 'terms' | 'monetization' | 'ads') => {
    setInitialPolicy(policy);
    setModalOpen(true);
  };

  return (
    <>
      <footer className="w-full bg-zinc-950 border-t border-zinc-900 py-6 px-4 text-center text-xs text-zinc-500 pb-24">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-rose-600 flex items-center justify-center text-white font-bold text-xs">
              K
            </div>
            <span className="font-bold text-zinc-400">KwentongGabi Audio</span>
            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              50/50 Split Ready
            </span>
          </div>

          {/* Compact Policy Links */}
          <div className="flex flex-wrap items-center justify-center gap-4 text-zinc-400">
            <button onClick={() => openPolicy('privacy')} className="hover:text-rose-400 transition-colors">
              Privacy Policy
            </button>
            <span>•</span>
            <button onClick={() => openPolicy('terms')} className="hover:text-rose-400 transition-colors">
              Terms of Service
            </button>
            <span>•</span>
            <button onClick={() => openPolicy('monetization')} className="hover:text-rose-400 transition-colors">
              50/50 Creator Split
            </button>
            <span>•</span>
            <button onClick={() => openPolicy('ads')} className="hover:text-rose-400 transition-colors">
              Ad Monetization
            </button>
          </div>

          <div className="text-[11px] text-zinc-600 font-mono">
            © 2026 KwentongGabi. All rights reserved. Owner: flimzkie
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
