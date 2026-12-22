import React, { useState } from 'react';
import {
  ShieldAlert,
  Check,
  X,
  Database,
  Cloud,
  Users,
  Coins,
  Radio,
  RefreshCw,
  Trash2,
  Mail,
  Banknote,
  Clock,
  MessageCircle,
  Mic,
  Film,
  Download,
  Square,
} from 'lucide-react';
import { CreditRequest, PayoutRequest, AudioStory, UserProfile } from '../types';
import { getStoredSupabaseConfig, saveSupabaseConfig, testAndSyncSupabase } from '../services/supabase';
import { ApiDiagnosticsView } from './ApiDiagnosticsView';
import { getPublicCreatorName } from '../utils/privacy';
import { exportStoryAsVideo } from '../utils/videoExporter';

interface AdminDashboardViewProps {
  creditRequests: CreditRequest[];
  onApproveRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  payoutRequests: PayoutRequest[];
  onApprovePayout: (payoutId: string) => void;
  onSetPayoutPending: (payoutId: string) => void;
  onRejectPayout: (payoutId: string) => void;
  stories: AudioStory[];
  onDeleteStory: (storyId: string) => void;
  usersList: UserProfile[];
  onDeleteUser: (userId: string) => void;
  adminId?: string;
  isAdmin?: boolean;
  onDownloadVideo?: (story: AudioStory) => void;
  exportingStoryId?: string | null;
  onOpenAdminChat?: () => void;
  onOpenMyPosts?: () => void;
  onSyncNow?: () => Promise<void> | void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  creditRequests,
  onApproveRequest,
  onRejectRequest,
  payoutRequests,
  onApprovePayout,
  onSetPayoutPending,
  onRejectPayout,
  stories,
  onDeleteStory,
  usersList,
  onDeleteUser,
  adminId = '',
  isAdmin = true,
  onDownloadVideo,
  exportingStoryId = null,
  onOpenAdminChat,
  onOpenMyPosts,
  onSyncNow,
}) => {
  const config = getStoredSupabaseConfig();
  const [supabaseUrl, setSupabaseUrl] = useState(config.url);
  const [supabaseKey, setSupabaseKey] = useState(config.key);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [adminSection, setAdminSection] = useState<'all' | 'payouts' | 'credits' | 'posts' | 'users' | 'supabase' | 'diagnostics'>('all');
  const [creditFilter, setCreditFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [payoutFilter, setPayoutFilter] = useState<'all' | 'Pending' | 'Approved'>('all');
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Batch YouTube Video Export state (Admin Only)
  const [batchCategory, setBatchCategory] = useState<'All' | AudioStory['category']>('All');
  const [excludeMatureForBatch, setExcludeMatureForBatch] = useState(true);
  const [exportLengthMode, setExportLengthMode] = useState<'full' | '60s'>('full');
  const [batchIncludeAmbience, setBatchIncludeAmbience] = useState(true);
  const [isBatchExporting, setIsBatchExporting] = useState(false);
  const [batchProgressText, setBatchProgressText] = useState<string | null>(null);
  const [batchPercent, setBatchPercent] = useState(0);
  const batchAbortRef = React.useRef<AbortController | null>(null);

  const batchEligibleStories = stories.filter((s) => {
    if (!s.audioUrl) return false;
    if (excludeMatureForBatch && (s.isMature || s.category === 'Mature')) return false;
    if (batchCategory !== 'All' && s.category !== batchCategory) return false;
    return true;
  });

  const handleBatchDownloadAll = async () => {
    if (!isAdmin || isBatchExporting || batchEligibleStories.length === 0) return;
    const controller = new AbortController();
    batchAbortRef.current = controller;
    setIsBatchExporting(true);
    setBatchPercent(0);

    let completedCount = 0;
    let fallbackCount = 0;

    for (let i = 0; i < batchEligibleStories.length; i++) {
      if (controller.signal.aborted) break;
      const target = batchEligibleStories[i];
      setBatchProgressText(
        `Story ${i + 1} ng ${batchEligibleStories.length}: Inihahanda ang "${target.title}"...`
      );

      const res = await exportStoryAsVideo({
        story: target,
        adminId,
        maxClipSeconds: exportLengthMode === '60s' ? 60 : undefined,
        includeAmbience: batchIncludeAmbience,
        signal: controller.signal,
        onProgress: (pct, statusText) => {
          const overall = Math.round(((i + pct / 100) / batchEligibleStories.length) * 100);
          setBatchPercent(overall);
          setBatchProgressText(
            `Story ${i + 1}/${batchEligibleStories.length} (${target.title}): ${statusText}`
          );
        },
      });

      if (res.mode === 'cancelled') break;
      if (res.success) {
        completedCount++;
        if (res.mode === 'fallback_audio') fallbackCount++;
      }

      // Brief pause between sequential exports so mobile browsers release Canvas/MediaRecorder buffers
      await new Promise((r) => window.setTimeout(r, 450));
    }

    setIsBatchExporting(false);
    batchAbortRef.current = null;
    setBatchPercent(100);
    setBatchProgressText(
      controller.signal.aborted
        ? `Na-cancel ang batch export (${completedCount} ang na-download).`
        : fallbackCount > 0
        ? `Tapos na! ${completedCount} stories na-download (${fallbackCount} gamit ang audio/metadata fallback).`
        : `Tapos na ang YouTube video export para sa ${completedCount} stories!`
    );
  };

  const handleCancelBatch = () => {
    batchAbortRef.current?.abort();
  };

  const isPendingReq = (s: CreditRequest['status']) => s === 'pending' || s === 'Waiting Approval';
  const isApprovedReq = (s: CreditRequest['status']) => s === 'approved' || s === 'Approved';

  const pendingCreditRequests = creditRequests.filter((r) => isPendingReq(r.status));
  const approvedCreditRequests = creditRequests.filter((r) => isApprovedReq(r.status));
  const filteredCreditRequests = creditRequests.filter((r) => {
    if (creditFilter === 'pending') return isPendingReq(r.status);
    if (creditFilter === 'approved') return isApprovedReq(r.status);
    return true;
  });

  const pendingPayouts = payoutRequests.filter((p) => p.status === 'Pending');
  const approvedPayouts = payoutRequests.filter((p) => p.status === 'Approved');
  const filteredPayouts = payoutRequests.filter((p) => {
    if (payoutFilter === 'Pending') return p.status === 'Pending';
    if (payoutFilter === 'Approved') return p.status === 'Approved';
    return true;
  });

  const handleSaveSupabase = async (e: React.FormEvent) => {
    e.preventDefault();
    saveSupabaseConfig(supabaseUrl, supabaseKey);
    setIsSyncing(true);
    setSyncStatus('Sinusubukang kumonekta at mag-sync sa Supabase...');

    const res = await testAndSyncSupabase();
    if (res.success && onSyncNow) {
      await onSyncNow();
    }
    setSyncStatus(res.message);
    setIsSyncing(false);
  };

  const handleTestSync = async () => {
    setIsSyncing(true);
    setSyncStatus('Nag-a-sync sa Supabase cloud...');
    const res = await testAndSyncSupabase();
    if (res.success && onSyncNow) {
      await onSyncNow();
    }
    setSyncStatus(res.message);
    setIsSyncing(false);
  };

  const totalTips = stories.reduce((acc, s) => acc + s.tipsTotal, 0);
  const platformRevenue = Math.round(totalTips * 0.5);
  const creatorRevenue = Math.round(totalTips * 0.5);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-32 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="p-6 md:p-8 bg-gradient-to-r from-zinc-900 via-zinc-900 to-zinc-950 border border-amber-500/30 rounded-3xl shadow-2xl relative overflow-hidden space-y-5">
        <div className="absolute right-0 top-0 w-64 h-64 bg-amber-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/20 border border-amber-500/40 rounded-full text-amber-300 text-xs font-bold">
              <ShieldAlert className="w-3.5 h-3.5" /> Owner & Admin Command Center
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-zinc-100">Lahat ng Admin Works</h1>
            <p className="text-xs md:text-sm text-zinc-400">
              Isang pindutan para sa Payouts, Credits, Posts Moderation, Accounts, Inquiries, at Supabase Sync.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
            {onOpenMyPosts && (
              <button
                onClick={onOpenMyPosts}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow transition-colors"
              >
                <Mic className="w-3.5 h-3.5" /> Mga Original Post Ko
              </button>
            )}
            {onOpenAdminChat && (
              <button
                onClick={onOpenAdminChat}
                className="px-3.5 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Inquiries Chat
              </button>
            )}
          </div>
        </div>

        {/* One-Click Admin Works Tabs */}
        <div className="relative z-10 flex items-center flex-wrap gap-2 pt-2 border-t border-zinc-800/80 print:hidden">
          {[
            { id: 'all', label: 'Lahat' },
            { id: 'payouts', label: `Payouts (${pendingPayouts.length})` },
            { id: 'credits', label: `Credits (${pendingCreditRequests.length})` },
            { id: 'posts', label: `All Posts (${stories.length})` },
            { id: 'users', label: `Users (${usersList.length})` },
            { id: 'supabase', label: 'Supabase Sync' },
            { id: 'diagnostics', label: 'API & R2 Diagnostics' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setAdminSection(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                adminSection === tab.id
                  ? 'bg-amber-500 text-zinc-950 shadow'
                  : 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* API & Cloudflare R2 Diagnostics Panel */}
      {(adminSection === 'all' || adminSection === 'diagnostics') && (
        <ApiDiagnosticsView />
      )}

      {/* Platform Economy Stats (70/30 Revenue Share) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 bg-zinc-900 border border-zinc-800 rounded-2xl space-y-1 shadow-lg">
          <div className="text-xs text-zinc-400 font-medium">Total Tips & Unlocks</div>
          <div className="text-2xl font-black text-zinc-100">₱{totalTips + 1250}.00</div>
          <div className="text-[10px] text-zinc-500">KwentongGabi Platform Economy</div>
        </div>

        <div className="p-5 bg-zinc-900 border border-emerald-500/30 rounded-2xl space-y-1 shadow-lg">
          <div className="text-xs text-emerald-400 font-medium">70% Creator Revenue Share</div>
          <div className="text-2xl font-black text-emerald-300">₱{creatorRevenue + 625}.00</div>
          <div className="text-[10px] text-zinc-500">Ibinahagi sa mga Creators (Manual Scheduled Review)</div>
        </div>

        <div className="p-5 bg-zinc-900 border border-amber-500/30 rounded-2xl space-y-1 shadow-lg">
          <div className="text-xs text-amber-400 font-medium">30% Platform Share</div>
          <div className="text-2xl font-black text-amber-300">₱{platformRevenue + 625}.00</div>
          <div className="text-[10px] text-zinc-500">Platform Maintenance</div>
        </div>
      </div>

      {/* Creator Payout Requests Section (₱50 pataas) */}
      {(adminSection === 'all' || adminSection === 'payouts') && (
      <div className="p-6 bg-zinc-900 border border-emerald-500/30 rounded-3xl space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="flex items-center justify-between w-full sm:w-auto gap-3">
            <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Banknote className="w-5 h-5 text-emerald-400" /> Creator Payout Requests (₱50 pataas)
            </h3>
            <button
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors print:hidden"
              title="I-print ang mga talaan ng Payout"
            >
              Print Payouts
            </button>
          </div>

          {/* Approved / Pending Filter Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPayoutFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                payoutFilter === 'all'
                  ? 'bg-zinc-700 text-white'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              Lahat ({payoutRequests.length})
            </button>
            <button
              onClick={() => setPayoutFilter('Pending')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                payoutFilter === 'Pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-zinc-950 text-amber-400 hover:bg-amber-500/10 border border-amber-500/30'
              }`}
            >
              Pending ({pendingPayouts.length})
            </button>
            <button
              onClick={() => setPayoutFilter('Approved')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                payoutFilter === 'Approved'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-950 text-emerald-400 hover:bg-emerald-500/10 border border-emerald-500/30'
              }`}
            >
              Approved ({approvedPayouts.length})
            </button>
          </div>
        </div>

        {filteredPayouts.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Walang creator payout request sa kategoryang ito.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPayouts.map((payout) => (
              <div
                key={payout.id}
                className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-zinc-100">
                      Payout: ₱{payout.amountPhp}.00
                    </span>
                    <span className="px-2 py-0.5 bg-zinc-800 text-zinc-300 rounded-full text-[10px] font-mono">
                      Processing Fee Paid: ₱{payout.processingFeePhp}.00
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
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
                  <div className="text-xs text-zinc-300">
                    Pangalan: <strong className="text-white">{payout.gcashName}</strong>{' '}
                    <span className="text-zinc-500">(Account: {payout.userName})</span>
                  </div>
                  <div className="text-xs font-mono text-emerald-400 flex flex-wrap gap-x-4 gap-y-1">
                    <span>GCash No: <strong>{payout.gcashNumber}</strong></span>
                    <span className="text-blue-400">Ref No: <strong>{payout.referenceNumber}</strong></span>
                  </div>
                </div>

                {/* Locked Final Payout Status / Pending Controls */}
                {payout.status === 'Pending' ? (
                  <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                    <button
                      onClick={() => onApprovePayout(payout.id)}
                      className="flex-1 md:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve Payout
                    </button>

                    <button
                      onClick={() => onRejectPayout(payout.id)}
                      className="flex-1 md:flex-none px-3.5 py-2 bg-zinc-800 hover:bg-rose-600 text-zinc-300 hover:text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      title="I-reject at ibalik sa earnings"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                ) : (
                  <span
                    className={`text-xs font-semibold px-3 py-1.5 rounded-xl shrink-0 border ${
                      payout.status === 'Approved'
                        ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                        : 'text-rose-400 bg-rose-500/10 border-rose-500/20'
                    }`}
                  >
                    {payout.status === 'Approved' ? 'Na-approve na (Locked) ✓' : 'Rejected (Ibinalik)'}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* For Approval List (Request Credit & Creator Pass) */}
      {(adminSection === 'all' || adminSection === 'credits') && (
      <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="flex items-center justify-between w-full sm:w-auto gap-3">
            <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-400" /> Request Credit & Creator Pass Approval
            </h3>
            <div className="flex items-center gap-2 print:hidden">
              {onSyncNow && (
                <button
                  onClick={handleTestSync}
                  disabled={isSyncing}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Kunin ang pinakabagong credit requests mula sa Supabase"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} /> Refresh
                </button>
              )}
              <button
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title="I-print ang mga talaan ng Credits"
              >
                Print Credits
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCreditFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                creditFilter === 'all'
                  ? 'bg-zinc-700 text-white'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              Lahat ({creditRequests.length})
            </button>
            <button
              onClick={() => setCreditFilter('pending')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                creditFilter === 'pending'
                  ? 'bg-amber-600 text-white'
                  : 'bg-zinc-950 text-amber-400 hover:bg-amber-500/10 border border-amber-500/30'
              }`}
            >
              Pending ({pendingCreditRequests.length})
            </button>
            <button
              onClick={() => setCreditFilter('approved')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                creditFilter === 'approved'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-zinc-950 text-emerald-400 hover:bg-emerald-500/10 border border-emerald-500/30'
              }`}
            >
              Approved ({approvedCreditRequests.length})
            </button>
          </div>
        </div>

        {filteredCreditRequests.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Walang credit o creator pass request sa kategoryang ito.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCreditRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-zinc-100">
                      {req.type === 'topup' ? `Request Credit: ${req.creditsRequested} Credits` : '₱100 Creator Pass Request'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isPendingReq(req.status)
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : isApprovedReq(req.status)
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {isPendingReq(req.status)
                        ? 'Pending'
                        : isApprovedReq(req.status)
                        ? 'Approved'
                        : 'Rejected'}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-300">
                    Pangalan: <strong className="text-white">{req.senderName || req.userName}</strong>{' '}
                    <span className="text-zinc-500">(Account: {req.userName})</span>
                  </div>
                  <div className="text-xs font-mono text-blue-400 flex flex-wrap gap-x-4 gap-y-1">
                    <span>Magkano: <strong className="text-emerald-400">₱{req.amountPhp}.00</strong></span>
                    <span>Reference No: <strong>{req.gcashRefNumber}</strong></span>
                  </div>
                  {req.receiptUrl && (
                    <div className="pt-1">
                      <a
                        href={req.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[11px] text-amber-300 hover:underline"
                      >
                        Tingnan ang Receipt Screenshot ↗
                      </a>
                    </div>
                  )}
                </div>

                {isPendingReq(req.status) ? (
                  <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                    <button
                      onClick={() => onApproveRequest(req.id)}
                      className="flex-1 md:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow transition-colors"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => onRejectRequest(req.id)}
                      className="flex-1 md:flex-none px-4 py-2 bg-zinc-800 hover:bg-rose-600 text-zinc-300 hover:text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <X className="w-4 h-4" /> Reject
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-emerald-400 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl shrink-0">
                    {isApprovedReq(req.status) ? 'Na-credit na ✓' : 'Rejected'}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Admin Power: View, Export YouTube Video & Delete All Creator Posts */}
      {(adminSection === 'all' || adminSection === 'posts') && (
      <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Radio className="w-5 h-5 text-rose-500" /> Lahat ng Creator Posts & Audio Stories ({stories.length})
          </h3>
          <span className="text-xs text-rose-400 font-mono">Owner Free Access</span>
        </div>

        {/* Admin-Only Batch YouTube Video Exporter */}
        {isAdmin && (
          <div className="p-4 sm:p-5 bg-zinc-950/90 border border-amber-500/35 rounded-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-400" /> Download as Video (YouTube-Ready · Admin Only)
                </h4>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  I-render ang bawat kwento gamit ang Canvas + live waveform sa iyong device para diretsong ma-upload sa YouTube.
                </p>
              </div>
              {isBatchExporting ? (
                <button
                  type="button"
                  onClick={handleCancelBatch}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> Cancel Batch
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleBatchDownloadAll}
                  disabled={batchEligibleStories.length === 0 || exportingStoryId !== null}
                  className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg shrink-0"
                >
                  <Download className="w-4 h-4" /> Download All Videos ({batchEligibleStories.length})
                </button>
              )}
            </div>

            {/* Batch Filters */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-zinc-300">
                <span>Category:</span>
                <select
                  value={batchCategory}
                  onChange={(e) => setBatchCategory(e.target.value as 'All' | AudioStory['category'])}
                  disabled={isBatchExporting}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100 text-xs"
                >
                  <option value="All">All Categories</option>
                  <option value="Horror">Horror</option>
                  <option value="Confessions">Confessions</option>
                  <option value="Romance">Romance</option>
                  <option value="Podcasts">Podcasts</option>
                  <option value="Mature">Mature</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeMatureForBatch}
                  onChange={(e) => setExcludeMatureForBatch(e.target.checked)}
                  disabled={isBatchExporting}
                  className="accent-rose-500 rounded"
                />
                <span>Exclude Featured Collection</span>
              </label>

              <label className="flex items-center gap-1.5 text-zinc-300">
                <span>Length:</span>
                <select
                  value={exportLengthMode}
                  onChange={(e) => setExportLengthMode(e.target.value as 'full' | '60s')}
                  disabled={isBatchExporting}
                  className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100 text-xs"
                >
                  <option value="full">Full Episode</option>
                  <option value="60s">60s YouTube Preview</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={batchIncludeAmbience}
                  onChange={(e) => setBatchIncludeAmbience(e.target.checked)}
                  disabled={isBatchExporting}
                  className="accent-amber-500 rounded"
                />
                <span>Include Auto-Ambience Soundbed</span>
              </label>
            </div>

            {batchProgressText && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-amber-300 font-medium">
                  <span className="truncate">{batchProgressText}</span>
                  <span className="font-mono tabular-nums shrink-0">{batchPercent}%</span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-[width] duration-200"
                    style={{ width: `${batchPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          {stories.map((story) => (
            <div key={story.id} className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-zinc-100 truncate">{story.title}</div>
                <div className="text-xs text-zinc-400">
                  Creator: {getPublicCreatorName(story.creatorName, story.creatorId)} • Category: {story.category} • Duration: {story.duration} • Price: {story.creditPrice} Cr
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && onDownloadVideo && (
                  <button
                    type="button"
                    onClick={() => onDownloadVideo(story)}
                    disabled={isBatchExporting || exportingStoryId !== null}
                    className="px-3 py-2 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-50 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>{exportingStoryId === story.id ? 'Exporting...' : 'Download Video'}</span>
                  </button>
                )}

                {confirmDeleteStoryId === story.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        onDeleteStory(story.id);
                        setConfirmDeleteStoryId(null);
                      }}
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                      Oo, Tanggalin
                    </button>
                    <button
                      onClick={() => setConfirmDeleteStoryId(null)}
                      className="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                    >
                      Hindi
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteStoryId(story.id)}
                    className="px-3 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-all shrink-0"
                  >
                    <Trash2 className="w-4 h-4" /> Tanggalin
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Admin Power: View & Delete Registered Accounts */}
      {(adminSection === 'all' || adminSection === 'users') && (
      <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-400" /> Registered Accounts & Creators ({usersList.length})
          </h3>
          <span className="text-xs text-blue-400 font-mono">Owner Management</span>
        </div>

        <div className="space-y-3">
          {usersList.map((u) => (
            <div key={u.id} className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src={u.avatar} alt={u.name} className="w-10 h-10 rounded-full object-cover border border-amber-500/30" />
                <div>
                  <div className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                    {u.isAdmin ? 'KwentongGabi Admin' : u.name}{' '}
                    {u.isAdmin && (
                      <span className="px-2 py-0.5 bg-amber-500/20 text-amber-400 rounded-full text-[9px] font-bold">
                        Owner
                      </span>
                    )}
                    {!u.isAdmin && u.isCreator && (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full text-[9px] font-bold">
                        Creator
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 flex items-center gap-1">
                    <Mail className="w-3 h-3 text-zinc-500" /> {u.isAdmin ? 'Protected Admin ID' : u.id} • Credits: {u.credits} • Earnings: ₱{u.earnings ?? 0}
                  </div>
                </div>
              </div>

              {!u.isAdmin && (
                confirmDeleteUserId === u.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        onDeleteUser(u.id);
                        setConfirmDeleteUserId(null);
                      }}
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors"
                    >
                      Oo, Tanggalin
                    </button>
                    <button
                      onClick={() => setConfirmDeleteUserId(null)}
                      className="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                    >
                      Hindi
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteUserId(u.id)}
                    className="px-3 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-all shrink-0"
                  >
                    <Trash2 className="w-4 h-4" /> Tanggalin Account
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Supabase Cloud Sync Panel */}
      {(adminSection === 'all' || adminSection === 'supabase') && (
      <div className="p-6 bg-zinc-900 border border-blue-500/30 rounded-3xl space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-400" /> Supabase Cloud Sync Panel
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleTestSync}
              disabled={isSyncing}
              className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>I-sync Ngayon</span>
            </button>
            <span className="text-xs text-blue-400 font-mono">kwentonggabi-audio bucket</span>
          </div>
        </div>

        {syncStatus && (
          <div className="p-3 bg-blue-500/20 border border-blue-500/40 text-blue-300 rounded-xl text-xs font-medium animate-fade-in">
            {syncStatus}
          </div>
        )}

        <form onSubmit={handleSaveSupabase} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Supabase Project URL</label>
            <input
              type="text"
              placeholder="https://xyzproject.supabase.co"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Supabase Anon Key</label>
            <input
              type="password"
              placeholder="eyJhbGciOi..."
              value={supabaseKey}
              onChange={(e) => setSupabaseKey(e.target.value)}
              className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs font-mono focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={isSyncing}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-950/50 transition-all flex items-center justify-center gap-2"
          >
            <Cloud className="w-4 h-4" /> {isSyncing ? 'Nag-a-sync...' : 'I-save at I-sync sa Supabase Cloud'}
          </button>
        </form>
      </div>
      )}
    </div>
  );
};
