import React, { useState } from 'react';
import { X, Sparkles, Radio, ShieldCheck, Flame, MessageSquare, Wallet, CloudRain, Check, ExternalLink, Play, Copy, Share2 } from 'lucide-react';

interface PromoDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PromoDemoModal: React.FC<PromoDemoModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  const siteUrl = 'https://kwentonggabi.flimzkiecreator.com';

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(siteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-xl animate-fade-in">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-zinc-950 border border-rose-500/40 rounded-3xl shadow-2xl p-5 sm:p-8 space-y-6">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-500/10 border border-rose-500/30 rounded-full text-rose-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" /> KwentongGabi Promotional Demo & Showcase
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-rose-400 via-purple-300 to-amber-400">
            Pinoy Late-Night Audio Stories & Voice Confessions
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-lg mx-auto">
            Damhin ang takot, pag-ibig, at mga kwentong gabi mula sa Flimzkie Computer Programming Services. Live na sa opisyal na KwentongGabi subdomain!
          </p>
        </div>

        {/* Shareable Link Banner */}
        <div className="bg-gradient-to-r from-rose-950/40 via-zinc-900 to-purple-950/40 border border-rose-500/30 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-500/20 text-rose-400 rounded-xl">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-zinc-200">Official Subdomain Link:</div>
              <a
                href={siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono text-rose-400 hover:underline flex items-center gap-1"
              >
                {siteUrl} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <button
            onClick={handleCopy}
            className="w-full sm:w-auto px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-all"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Kopya na ang Link!' : 'Kopyahin ang Link'}
          </button>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-zinc-900/80 border border-zinc-800 p-4 rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <CloudRain className="w-4 h-4" /> Cloudflare R2 Audio Upload
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Direktang nag-a-upload ang mic recording at mga audio files sa Cloudflare R2 cloud storage na may hanggang 25MB limit at 5 minutong haba.
            </p>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800 p-4 rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
              <Flame className="w-4 h-4" /> Public Feed & Featured Collection
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              May malayang SFW public feed para sa lahat at curated Featured Collection para sa mga piling late-night drama at voice confessions.
            </p>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800 p-4 rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
              <Wallet className="w-4 h-4" /> Wallet & Creator Earnings
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Hiwalay ang Wallet Credits (web credit top-up via merchant checkout) at Creator Earnings / Payout Request (70/30 revenue share, manual scheduled review).
            </p>
          </div>

          <div className="bg-zinc-900/80 border border-zinc-800 p-4 rounded-2xl space-y-2">
            <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
              <MessageSquare className="w-4 h-4" /> FB Messenger Chat & Soundwaves
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Real-time 1-on-1 direct messaging system na parang Messenger at animated glowing soundwaves habang nagpe-play ang audio stories.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
          >
            Isara ang Demo
          </button>
          <a
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-rose-950/50 flex items-center gap-2 transition-all"
          >
            <span>Buksan ang Site</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
};
