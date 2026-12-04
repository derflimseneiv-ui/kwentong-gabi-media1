import React from 'react';
import { AlertCircle, Coins, X } from 'lucide-react';

interface NoCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGCashModal: () => void;
  requiredCredits: number;
  currentCredits: number;
}

export const NoCreditsModal: React.FC<NoCreditsModalProps> = ({
  isOpen,
  onClose,
  onOpenGCashModal,
  requiredCredits,
  currentCredits,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md p-6 bg-zinc-900 border border-rose-500/30 rounded-2xl shadow-2xl shadow-rose-950/40">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-full text-rose-400">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-zinc-100">Kulang ang iyong Credits</h3>
            <p className="text-xs text-zinc-400">Kailangan mo pa ng sapat na balanse para sa kwentong ito.</p>
          </div>
        </div>

        <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-4 mb-6 space-y-2 text-sm">
          <div className="flex justify-between text-zinc-300">
            <span>Kasalukuyang Balanse:</span>
            <span className="font-semibold text-rose-400 flex items-center gap-1">
              <Coins className="w-4 h-4" /> {currentCredits} Credits (₱{currentCredits}.00)
            </span>
          </div>
          <div className="flex justify-between text-zinc-300">
            <span>Kailangang Halaga:</span>
            <span className="font-semibold text-amber-400 flex items-center gap-1">
              <Coins className="w-4 h-4" /> {requiredCredits} Credits (₱{requiredCredits}.00)
            </span>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-medium text-sm transition-colors"
          >
            No, Cancel
          </button>
          <button
            onClick={() => {
              onClose();
              onOpenGCashModal();
            }}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-xl font-semibold text-sm shadow-lg shadow-rose-900/30 transition-all flex items-center justify-center gap-2"
          >
            <Coins className="w-4 h-4" /> Yes, Buy Credits
          </button>
        </div>
      </div>
    </div>
  );
};
