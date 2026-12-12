import React, { useState } from 'react';
import { Coins, X } from 'lucide-react';
import { AudioStory } from '../types';
import { getPublicCreatorName } from '../utils/privacy';

interface TipModalProps {
  isOpen: boolean;
  onClose: () => void;
  story: AudioStory | null;
  onSendTip: (story: AudioStory, amount: number) => void;
}

export const TipModal: React.FC<TipModalProps> = ({
  isOpen,
  onClose,
  story,
  onSendTip,
}) => {
  const [tipAmount, setTipAmount] = useState(10);

  if (!isOpen || !story) return null;

  const publicCreatorName = getPublicCreatorName(story.creatorName, story.creatorId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-sm p-6 bg-zinc-900 border border-amber-500/30 rounded-2xl shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400">
            <Coins className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-bold text-zinc-100">Mag-abot ng Tip kay Creator</h3>
        </div>
        <p className="text-xs text-zinc-400 mb-4">
          Suportahan si <strong className="text-zinc-200">{publicCreatorName}</strong> (50/50 Creator Split).
        </p>

        <div className="grid grid-cols-3 gap-2 mb-5">
          {[10, 25, 50].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setTipAmount(amt)}
              className={`py-2.5 rounded-xl border text-sm font-bold transition-all ${
                tipAmount === amt
                  ? 'bg-amber-600 border-amber-500 text-white shadow-md shadow-amber-950/40'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              {amt} Cr
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
          >
            Kanselahin
          </button>
          <button
            type="button"
            onClick={() => {
              onSendTip(story, tipAmount);
              onClose();
            }}
            className="flex-1 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-amber-950/50 transition-all"
          >
            Mag-tip ({tipAmount} Cr)
          </button>
        </div>
      </div>
    </div>
  );
};
