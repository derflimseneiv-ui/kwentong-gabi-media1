import React, { useState } from 'react';
import {
  Wallet,
  Coins,
  Sparkles,
  Copy,
  Check,
  ShieldCheck,
  Users,
  Clock,
  Banknote,
  Bell,
} from 'lucide-react';
import { UserProfile, CreditRequest, PayoutRequest, AppNotification } from '../types';
import { buildReferralUrl } from '../utils/storage';

interface WalletViewProps {
  user: UserProfile;
  creditRequests: CreditRequest[];
  payoutRequests: PayoutRequest[];
  notifications: AppNotification[];
  onOpenGCashModal: (type?: 'topup' | 'creator_pass') => void;
  onOpenPayoutModal: () => void;
  onMarkNotificationsRead: () => void;
  onUpgradeFreeCreator: () => void;
}

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  creditRequests,
  payoutRequests,
  notifications,
  onOpenGCashModal,
  onOpenPayoutModal,
  onMarkNotificationsRead,
  onUpgradeFreeCreator,
}) => {
  const [copiedRef, setCopiedRef] = useState(false);

  const userCreditRequests = creditRequests.filter((r) => r.userId === user.id);
  const userPayoutRequests = payoutRequests.filter((p) => p.userId === user.id);
  const userNotifications = notifications.filter((n) => n.userId === user.id);
  const unreadNotifs = userNotifications.filter((n) => !n.isRead);

  const referralUrl = buildReferralUrl(user.referralCode);

  const handleCopyReferral = () => {
    navigator.clipboard.writeText(referralUrl);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2500);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-32 space-y-8 animate-fade-in">
      {/* Unread Approval Notifications Banner */}
      {unreadNotifs.length > 0 && (
        <div className="p-4 bg-emerald-950/50 border border-emerald-500/40 rounded-2xl space-y-2 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <Bell className="w-4 h-4 text-emerald-400 animate-bounce" /> Bagong Notification ({unreadNotifs.length})
            </div>
            <button
              onClick={onMarkNotificationsRead}
              className="text-[11px] text-emerald-300 hover:underline font-medium"
            >
              Markahan bilang nabasa
            </button>
          </div>
          <div className="space-y-1.5">
            {unreadNotifs.slice(0, 3).map((notif) => (
              <div key={notif.id} className="p-2.5 bg-zinc-950/80 border border-emerald-500/20 rounded-xl">
                <div className="text-xs font-bold text-zinc-100">{notif.title}</div>
                <div className="text-[11px] text-zinc-300">{notif.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Wallet & Creator Earnings Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Wallet Credits Card */}
        <div className="p-6 bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl relative overflow-hidden flex flex-col justify-between gap-5">
          <div className="absolute right-0 top-0 w-48 h-48 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-2">
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-medium">
              <Wallet className="w-4 h-4 text-rose-500" /> Wallet Credits (Pang-Unlock & Tip)
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black text-zinc-100 tracking-tight">{user.credits}</span>
              <span className="text-sm font-semibold text-rose-400">Credits</span>
            </div>
            <p className="text-[11px] text-zinc-500">
              1 Credit = ₱1.00 • Papasok lamang sa wallet pagkatapos ng manual scheduled review ng merchant checkout.
            </p>
          </div>
          <button
            onClick={() => onOpenGCashModal('topup')}
            className="relative z-10 w-full py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs md:text-sm rounded-2xl shadow-xl shadow-rose-950/60 transition-all flex items-center justify-center gap-2"
          >
            <Coins className="w-4 h-4" /> Web Credit Top-Up (Checkout)
          </button>
        </div>

        {/* Creator Earnings Card */}
        <div className="p-6 bg-gradient-to-br from-zinc-900 via-zinc-900 to-emerald-950/30 border border-emerald-500/30 rounded-3xl shadow-2xl relative overflow-hidden flex flex-col justify-between gap-5">
          <div className="absolute right-0 top-0 w-48 h-48 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-2">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
              <Banknote className="w-4 h-4 text-emerald-400" /> Creator Earnings / Payout Request
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black text-emerald-400 tracking-tight">₱{user.earnings ?? 0}</span>
              <span className="text-sm font-semibold text-zinc-400">.00 PHP</span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Dito napupunta ang 70% revenue share mula sa Unlock at Tip ng mga listeners. Minimum payout: <strong>₱50 pataas</strong> (manual scheduled review).
            </p>
          </div>

          {user.isCreator || user.isAdmin ? (
            <button
              onClick={onOpenPayoutModal}
              className="relative z-10 w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs md:text-sm rounded-2xl shadow-xl shadow-emerald-950/60 transition-all flex items-center justify-center gap-2"
            >
              <Banknote className="w-4 h-4" /> Request Payout (₱50 pataas)
            </button>
          ) : (
            <button
              onClick={() => onOpenGCashModal('creator_pass')}
              className="relative z-10 w-full py-3.5 bg-zinc-800 hover:bg-zinc-700 border border-amber-500/30 text-amber-300 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2"
              title="Para sa Creators lamang ang Payout"
            >
              <Banknote className="w-4 h-4" /> Payout (Creator Only)
            </button>
          )}
        </div>
      </div>

      {/* Creator Status & Referral Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Creator Pass Status */}
        <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
              <Sparkles className="w-4 h-4 text-amber-400" /> Creator Upgrade Pass Status
            </div>
            {user.isCreator ? (
              <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-xs font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Active Creator
              </span>
            ) : (
              <span className="px-3 py-1 bg-zinc-800 text-zinc-400 rounded-full text-xs font-medium">
                Standard Listener
              </span>
            )}
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Ngayon ay <strong>LIBRE NA</strong> maging Creator! Maging active creator agad nang walang bayad para makapag-post ng mga kwento, kumita ng 70/30 revenue share sa Earnings, at mag-request ng payout (manual scheduled review, ₱50 pataas)!
          </p>

          {!user.isCreator && (
            <button
              onClick={onUpgradeFreeCreator}
              className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-zinc-950 font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Kunin ang Creator Upgrade Pass (LIBRE NA)
            </button>
          )}
        </div>

        {/* Referrals */}
        <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-100">
              <Users className="w-4 h-4 text-rose-400" /> Referral Program
            </div>
            <span className="text-xs font-mono font-bold text-rose-400">{user.referralCount}/25 Referrals</span>
          </div>

          <p className="text-xs text-zinc-400">
            Ibahagi ang iyong link sa mga kaibigan. Ang bawat 25 referrals ay awtomatikong nagbibigay ng libreng Creator Status!
          </p>

          <div className="flex items-center justify-between bg-zinc-950 px-4 py-2.5 rounded-xl border border-zinc-800">
            <span className="text-xs font-mono text-zinc-300 truncate">{referralUrl}</span>
            <button
              onClick={handleCopyReferral}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-medium flex items-center gap-1 transition-colors shrink-0 ml-2"
            >
              {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedRef ? 'Kopya!' : 'Kopyahin'}
            </button>
          </div>
        </div>
      </div>

      {/* Creator Payout Requests History */}
      {(user.isCreator || user.isAdmin) && (
        <div className="p-6 bg-zinc-900 border border-emerald-500/20 rounded-3xl space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <Banknote className="w-4 h-4 text-emerald-400" /> Kasaysayan ng Payout Requests (₱50 pataas)
            </h3>
            <span className="text-xs text-zinc-500 font-mono">{userPayoutRequests.length} payouts</span>
          </div>

          {userPayoutRequests.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500">
              Wala pang payout request. I-click ang "Request Payout (₱50 pataas)" kung nais mag-withdraw ng earnings.
            </div>
          ) : (
            <div className="space-y-3">
              {userPayoutRequests.map((payout) => (
                <div key={payout.id} className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-zinc-100">
                        Payout ₱{payout.amountPhp}.00 (Processing Fee: ₱{payout.processingFeePhp}.00)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          payout.status === 'Pending'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : payout.status === 'Approved'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {payout.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono">
                      Pangalan: {payout.gcashName} • GCash: {payout.gcashNumber} • Ref: {payout.referenceNumber}
                    </div>
                  </div>
                  <div className="text-right text-[10px] text-zinc-500 font-mono shrink-0">
                    {new Date(payout.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Request Credit & Creator Pass History */}
      <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-zinc-400" /> Kasaysayan ng Credit Top-Up & Creator Upgrade Pass
          </h3>
          <span className="text-xs text-zinc-500 font-mono">{userCreditRequests.length} requests</span>
        </div>

        {userCreditRequests.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Wala pang credit request. I-click ang "Web Credit Top-Up (Checkout)" para magsimula.
          </div>
        ) : (
          <div className="space-y-3">
            {userCreditRequests.map((req) => (
              <div key={req.id} className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-100">
                      {req.type === 'topup' ? `Web Credit Top-Up (${req.creditsRequested} Credits)` : 'Creator Upgrade Pass (₱100)'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        req.status === 'pending' || req.status === 'Waiting Approval'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : req.status === 'approved' || req.status === 'Approved'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {req.status === 'pending' || req.status === 'Waiting Approval'
                        ? 'Pending'
                        : req.status === 'approved' || req.status === 'Approved'
                        ? 'Approved'
                        : 'Rejected'}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono">
                    Pangalan: {req.senderName} • Magkano: ₱{req.amountPhp}.00 • Ref: {req.gcashRefNumber}
                  </div>
                </div>

                <div className="text-right text-[10px] text-zinc-500 font-mono shrink-0">
                  {new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
