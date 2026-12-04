import React, { useState, useEffect } from 'react';
import { Banknote, Copy, Check, Send, X, AlertCircle, ShieldCheck, ShieldAlert } from 'lucide-react';

interface PayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEarnings: number;
  defaultName: string;
  onSubmitPayout: (data: {
    gcashName: string;
    gcashNumber: string;
    amountPhp: number;
    processingFeePhp: number;
    referenceNumber: string;
  }) => void;
}

const MIN_PAYOUT_PHP = 50;
const PROCESSING_FEE_PHP = 5;
const ADMIN_GCASH_NUMBER = '09281814822';
const ADMIN_GCASH_NAME = 'KWENTONG GABI AUDIO';

export const PayoutModal: React.FC<PayoutModalProps> = ({
  isOpen,
  onClose,
  userEarnings,
  defaultName,
  onSubmitPayout,
}) => {
  const [gcashName, setGcashName] = useState(defaultName);
  const [gcashNumber, setGcashNumber] = useState('');
  const [amountInput, setAmountInput] = useState<string>(String(Math.max(MIN_PAYOUT_PHP, Math.floor(userEarnings || MIN_PAYOUT_PHP))));
  const [referenceNumber, setReferenceNumber] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setGcashName(defaultName);
      setGcashNumber('');
      setAmountInput(String(userEarnings >= MIN_PAYOUT_PHP ? Math.floor(userEarnings) : MIN_PAYOUT_PHP));
      setReferenceNumber('');
      setErrorMsg(null);
      setSuccessMsg(false);
    }
  }, [isOpen, defaultName, userEarnings]);

  if (!isOpen) return null;

  const parsedAmount = Number(amountInput);
  const isInvalidNumber = isNaN(parsedAmount) || parsedAmount <= 0;
  const isBelowMinimum = !isInvalidNumber && parsedAmount < MIN_PAYOUT_PHP;
  const isNotEnoughBalance = !isInvalidNumber && parsedAmount > userEarnings;

  const handleCopy = () => {
    navigator.clipboard.writeText(ADMIN_GCASH_NUMBER);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = gcashName.trim();
    const cleanPhone = gcashNumber.replace(/[\s-]/g, '');
    const cleanRef = referenceNumber.replace(/[\s-]/g, '');

    if (!cleanName) {
      setErrorMsg('Ilagay ang totoong Pangalan ng iyong GCash account.');
      return;
    }

    if (!/^09\d{9}$/.test(cleanPhone)) {
      setErrorMsg('Ilagay ang totoong 11-digit GCash Number (hal. 09171234567).');
      return;
    }

    if (isInvalidNumber || parsedAmount < MIN_PAYOUT_PHP) {
      setErrorMsg(`Ang minimum payout ay ₱${MIN_PAYOUT_PHP}.00 pataas.`);
      return;
    }

    if (parsedAmount > userEarnings) {
      setErrorMsg(`Not enough balance! Ang available earnings mo ay ₱${userEarnings}.00 lamang.`);
      return;
    }

    if (!/^\d{9,15}$/.test(cleanRef)) {
      setErrorMsg('Ilagay ang totoong GCash Reference Number ng processing fee (9–15 digits).');
      return;
    }

    onSubmitPayout({
      gcashName: cleanName,
      gcashNumber: cleanPhone,
      amountPhp: Math.floor(parsedAmount),
      processingFeePhp: PROCESSING_FEE_PHP,
      referenceNumber: cleanRef,
    });

    setSuccessMsg(true);
    setTimeout(() => {
      setSuccessMsg(false);
      onClose();
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg p-6 bg-zinc-900 border border-emerald-500/30 rounded-2xl shadow-2xl shadow-emerald-950/50 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="p-3 bg-emerald-600/20 border border-emerald-500/40 rounded-full text-emerald-400">
            <Banknote className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Creator Payout Request (₱50 pataas)</h2>
            <p className="text-xs text-zinc-400">
              Available Earnings: <strong className="text-emerald-400">₱{userEarnings}.00</strong>
            </p>
          </div>
        </div>

        {successMsg ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/40 rounded-full flex items-center justify-center mx-auto text-emerald-400">
              <Check className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-zinc-100">Naipadala na ang Payout Request!</h3>
            <p className="text-xs text-zinc-400">
              Naka-status na ito bilang <strong>Pending</strong>. Makakatanggap ka ng notification kapag na-approve na ng Admin.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Account Block Warning Banner */}
            <div className="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-xl flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-rose-200 leading-relaxed">
                <strong className="text-rose-300 block mb-0.5">BABALA — PWEDENG MA-BLOCK ANG ACCOUNT:</strong>
                Siguraduhing tama ang hinihinging halaga (hindi kulang ang Earnings balance) at totoo ang iyong GCash Reference No. Ang sinumang magsumite ng pekeng reference number o manloko sa payout request ay <strong>permanenteng iba-block / iba-ban ang account</strong>.
              </div>
            </div>

            {/* Processing Fee Instruction */}
            <div className="p-4 bg-amber-950/30 border border-amber-500/30 rounded-xl space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <ShieldCheck className="w-4 h-4" /> Processing Fee: ₱{PROCESSING_FEE_PHP}.00 (Babayaran ng Creator)
              </div>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                Minimum payout ay <strong>₱{MIN_PAYOUT_PHP}.00 pataas</strong>. Ipadala muna ang <strong>₱{PROCESSING_FEE_PHP}.00 processing pay</strong> sa Admin GCash at ilagay ang totoong Reference No. sa ibaba.
              </p>
              <div className="flex items-center justify-between bg-zinc-950 px-3.5 py-2.5 rounded-xl border border-amber-500/20">
                <div>
                  <div className="text-sm font-mono font-bold text-zinc-100">{ADMIN_GCASH_NUMBER}</div>
                  <div className="text-[10px] text-zinc-400">{ADMIN_GCASH_NAME}</div>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Kopya!' : 'Kopyahin'}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-500/20 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Amount Selector (₱50 pataas) */}
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Halaga ng Payout (₱{MIN_PAYOUT_PHP} pataas)
              </label>
              <div className="grid grid-cols-4 gap-2 mb-2">
                {[50, 100, 200, 500].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className={`py-2 rounded-lg border text-xs font-bold transition-all ${
                      parsedAmount === val
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : userEarnings < val
                        ? 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:border-rose-500/40'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    ₱{val}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={MIN_PAYOUT_PHP}
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Ilagay ang halaga (₱50 pataas)"
                className={`w-full px-4 py-2 bg-zinc-950 border rounded-xl text-zinc-100 text-sm font-mono focus:outline-none ${
                  isNotEnoughBalance || isBelowMinimum
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-zinc-800 focus:border-emerald-500'
                }`}
              />

              {/* Auto Not Enough Balance Message */}
              {isNotEnoughBalance && (
                <div className="mt-2 p-2.5 bg-rose-500/20 border border-rose-500/50 rounded-xl text-xs font-bold text-rose-300 flex items-center gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    Not enough balance! Kulang ang iyong Earnings (₱{userEarnings}.00) para sa ₱{parsedAmount}.00.
                  </span>
                </div>
              )}

              {!isNotEnoughBalance && isBelowMinimum && (
                <div className="mt-2 p-2.5 bg-amber-500/15 border border-amber-500/40 rounded-xl text-xs font-medium text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Minimum payout ay ₱{MIN_PAYOUT_PHP}.00 pataas.</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Pangalan sa GCash (Account Name)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Hal. Juan Dela Cruz"
                  value={gcashName}
                  onChange={(e) => setGcashName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Totoong GCash Number (11 digits)
                </label>
                <input
                  type="tel"
                  required
                  maxLength={11}
                  placeholder="09171234567"
                  value={gcashNumber}
                  onChange={(e) => setGcashNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm font-mono tracking-wider focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Totoong GCash Reference No. (₱{PROCESSING_FEE_PHP} Processing Fee)
                </label>
                <input
                  type="text"
                  required
                  maxLength={15}
                  placeholder="Hal. 1029384756102"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value.replace(/\D/g, '').slice(0, 15))}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm font-mono tracking-wider focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isInvalidNumber || isBelowMinimum || isNotEnoughBalance}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold text-sm shadow-lg shadow-emerald-950/40 flex items-center justify-center gap-2 transition-all"
            >
              <Send className="w-4 h-4" />
              {isNotEnoughBalance
                ? 'Not enough balance'
                : isBelowMinimum || isInvalidNumber
                ? `Minimum Payout ₱${MIN_PAYOUT_PHP}.00 pataas`
                : `Isumite ang Payout Request (₱${Math.floor(parsedAmount)})`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
