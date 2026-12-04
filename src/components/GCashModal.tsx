import React, { useState, useEffect } from 'react';
import { ShieldCheck, Copy, Check, Send, X, Coins, Sparkles, AlertCircle, Upload } from 'lucide-react';

interface GCashModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitRequest: (
    type: 'topup' | 'creator_pass',
    amount: number,
    senderName: string,
    refNumber: string,
    receiptUrl?: string
  ) => Promise<{ success: boolean; error?: string }>;
  initialType?: 'topup' | 'creator_pass';
}

export const GCashModal: React.FC<GCashModalProps> = ({
  isOpen,
  onClose,
  onSubmitRequest,
  initialType = 'topup',
}) => {
  const [requestType, setRequestType] = useState<'topup' | 'creator_pass'>(initialType);
  const [amount, setAmount] = useState<number>(initialType === 'creator_pass' ? 100 : 50);
  const [senderName, setSenderName] = useState('');
  const [refNumber, setRefNumber] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [isProcessingReceipt, setIsProcessingReceipt] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRequestType(initialType);
      setAmount(initialType === 'creator_pass' ? 100 : 50);
      setErrorMsg(null);
      setSuccessMsg(false);
    }
  }, [isOpen, initialType]);

  if (!isOpen) return null;

  const GCASH_NUMBER = '09281814822';
  const GCASH_NAME = 'KWENTONG GABI AUDIO';

  const handleCopy = () => {
    navigator.clipboard.writeText(GCASH_NUMBER);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsProcessingReceipt(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxWidth = 720;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setReceiptUrl(canvas.toDataURL('image/jpeg', 0.78));
          }
        } catch {
          setErrorMsg('Hindi ma-process ang receipt screenshot.');
        } finally {
          setIsProcessingReceipt(false);
        }
      };
      img.onerror = () => {
        setErrorMsg('Hindi mabasa ang napiling receipt image.');
        setIsProcessingReceipt(false);
      };
      img.src = reader.result as string;
    };
    reader.onerror = () => {
      setErrorMsg('Hindi mabasa ang napiling file.');
      setIsProcessingReceipt(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isProcessingReceipt) {
      setErrorMsg('Sandali lang, pino-process pa ang receipt screenshot...');
      return;
    }

    const cleanSender = senderName.trim();
    const cleanRef = refNumber.replace(/[\s-]/g, '');

    if (!cleanSender) {
      setErrorMsg('Paki-lagay ang iyong totoong Pangalan sa GCash.');
      return;
    }

    if (!/^\d{9,15}$/.test(cleanRef)) {
      setErrorMsg('Ilagay ang totoong GCash Reference Number (9–15 digits).');
      return;
    }

    const finalAmount = requestType === 'creator_pass' ? 100 : amount;
    setIsSubmitting(true);
    try {
      const res = await onSubmitRequest(
        requestType,
        finalAmount,
        cleanSender,
        cleanRef,
        receiptUrl.trim() || undefined
      );
      if (!res.success) {
        setErrorMsg(res.error || 'Hindi na-save sa Supabase ang request.');
        return;
      }
      setSenderName('');
      setRefNumber('');
      setReceiptUrl('');
      setSuccessMsg(true);
      setTimeout(() => {
        setSuccessMsg(false);
        onClose();
      }, 1800);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg p-6 bg-zinc-900 border border-blue-500/30 rounded-2xl shadow-2xl shadow-blue-950/50 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-blue-600/20 border border-blue-500/40 rounded-full text-blue-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-zinc-100">GCash Secure Payment</h2>
            <p className="text-xs text-zinc-400">1 Credit = ₱1.00 • Mapupunta sa wallet kapag na-approve ng Admin</p>
          </div>
        </div>

        {successMsg ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/40 rounded-full flex items-center justify-center mx-auto text-emerald-400">
              <Check className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-zinc-100">Naipadala na ang kahilingan!</h3>
            <p className="text-xs text-zinc-400">
              Naka-tag na ito bilang "Waiting Approval". Makakatanggap ka ng notification at papasok ang credits kapag na-approve ng Admin.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMsg && (
              <div className="p-3 bg-rose-500/20 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Type selector */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRequestType('topup');
                  setAmount(50);
                }}
                className={`py-3 px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                  requestType === 'topup'
                    ? 'bg-rose-600/20 border-rose-500 text-rose-300 shadow-lg shadow-rose-950/50'
                    : 'bg-zinc-800/60 border-zinc-700 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <Coins className="w-4 h-4" /> Request Credit
              </button>
              <button
                type="button"
                onClick={() => {
                  setRequestType('creator_pass');
                  setAmount(100);
                }}
                className={`py-3 px-4 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                  requestType === 'creator_pass'
                    ? 'bg-amber-600/20 border-amber-500 text-amber-300 shadow-lg shadow-amber-950/50'
                    : 'bg-zinc-800/60 border-zinc-700 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <Sparkles className="w-4 h-4" /> ₱100 Creator Pass
              </button>
            </div>

            {/* GCash Transfer Box */}
            <div className="p-4 bg-blue-950/30 border border-blue-500/30 rounded-xl space-y-3">
              <div className="text-xs font-medium text-blue-300 uppercase tracking-wider">Magpadala sa GCash Number na ito:</div>
              <div className="flex items-center justify-between bg-zinc-950 px-4 py-3 rounded-xl border border-blue-500/20">
                <div>
                  <div className="text-lg font-mono font-bold text-zinc-100 tracking-wider">{GCASH_NUMBER}</div>
                  <div className="text-xs text-zinc-400">{GCASH_NAME}</div>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Kopya na!' : 'Kopyahin'}
                </button>
              </div>
            </div>

            {/* Amount picker (if topup) */}
            {requestType === 'topup' && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Piliin ang Halaga (₱1.00 = 1 Credit)</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[50, 100, 250, 500].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmount(val)}
                      className={`py-2 rounded-lg border text-sm font-bold transition-all ${
                        amount === val
                          ? 'bg-rose-600 border-rose-500 text-white'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
                      }`}
                    >
                      ₱{val}
                    </button>
                  ))}
                </div>
                <div className="text-xs text-zinc-400">
                  Makakatanggap ka ng <strong className="text-rose-400">{amount} Credits</strong> sa iyong wallet kapag na-approve ng Admin.
                </div>
              </div>
            )}

            {requestType === 'creator_pass' && (
              <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded-xl text-xs text-amber-300">
                ✨ Ang Creator Pass (₱100) ay nagbibigay-daan sa iyo na mag-upload ng iyong sariling audio stories at kumita mula sa 50/50 Creator Revenue Split! (Maaari ring mag-unlock sa pamamagitan ng 25 referrals).
              </div>
            )}

            {/* Form Inputs */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Pangalan sa GCash (Sender Name)</label>
                <input
                  type="text"
                  required
                  placeholder="Hal. Juan Dela Cruz"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Totoong GCash Reference Number (9–15 digits)</label>
                <input
                  type="text"
                  required
                  maxLength={15}
                  placeholder="Hal. 1029384756102"
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value.replace(/\D/g, '').slice(0, 15))}
                  className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm font-mono tracking-wider focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  GCash Receipt Screenshot (Opsyonal)
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 py-2.5 px-3 bg-zinc-950 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-blue-500/50 rounded-xl text-zinc-300 text-xs font-medium cursor-pointer flex items-center justify-center gap-2 transition-colors">
                    <Upload className="w-3.5 h-3.5 text-blue-400" />
                    <span>
                      {isProcessingReceipt
                        ? 'Pino-process ang receipt...'
                        : receiptUrl
                        ? 'Receipt Ready ✓ (Palitan)'
                        : 'Mag-upload ng Receipt Screenshot'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReceiptUpload}
                      className="hidden"
                    />
                  </label>
                  {receiptUrl && (
                    <button
                      type="button"
                      onClick={() => setReceiptUrl('')}
                      className="px-3 py-2.5 bg-zinc-800 hover:bg-rose-600 text-zinc-300 hover:text-white rounded-xl text-xs transition-colors"
                    >
                      Alisin
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isProcessingReceipt}
              className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-xl font-semibold text-sm shadow-lg shadow-blue-900/40 flex items-center justify-center gap-2 transition-all"
            >
              <Send className="w-4 h-4" />{' '}
              {isSubmitting
                ? 'Ipinapadala sa Supabase...'
                : `Isumite para sa Admin Approval (₱${requestType === 'creator_pass' ? 100 : amount})`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
