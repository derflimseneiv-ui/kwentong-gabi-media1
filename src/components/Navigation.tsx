import React from 'react';
import {
  Radio,
  Search,
  Mic,
  Wallet,
  User,
  Flame,
  ShieldAlert,
  ArrowLeft,
  LogIn,
  Bell,
  MessageSquare,
  MessageCircle,
} from 'lucide-react';
import { UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  showBackBar?: boolean;
  onBack?: () => void;
  backTitle?: string;
  unreadApprovalsCount?: number;
  unreadNotificationsCount?: number;
  user: UserProfile;
  onOpenAuthModal: () => void;
  onOpenAdminChat?: () => void;
  onOpenNotifications: () => void;
  onFocusSearch?: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentTab,
  setCurrentTab,
  showBackBar,
  onBack,
  backTitle,
  unreadApprovalsCount = 0,
  unreadNotificationsCount = 0,
  user,
  onOpenAuthModal,
  onOpenAdminChat,
  onOpenNotifications,
  onFocusSearch,
}) => {
  const goToTab = (tab: string) => {
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasEarningsBadge =
    user.isCreator || user.isAdmin || (user.earnings ?? 0) > 0;

  return (
    <>
      {/* Top Header Bar: Compact Single-Row Midnight Radio Utility Bar */}
      <header className="sticky top-0 z-40 w-full bg-[#0d070a]/95 border-b border-[#3a1d26] backdrop-blur-xl px-3 sm:px-4 py-2.5 shadow-2xl print:hidden">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => goToTab('feed')}
            className="flex items-center gap-2 cursor-pointer group shrink-0 text-left"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-[#9f1d35] via-rose-600 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-950/60 group-hover:scale-105 transition-transform shrink-0">
              <Radio className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="leading-tight">
              <span className="font-black text-sm sm:text-base tracking-tight text-zinc-100 block">
                Kwentong<span className="text-rose-500">Gabi</span>
              </span>
              <span className="hidden sm:block text-[9px] font-bold uppercase tracking-[0.18em] text-amber-400/80">
                Midnight Radio
              </span>
            </div>
          </button>

          {/* Secondary Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => goToTab('mature')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all shrink-0 border ${
                currentTab === 'mature'
                  ? 'bg-rose-600/25 text-rose-200 border-rose-500/50'
                  : 'bg-[#1a0d12] hover:bg-[#261219] text-zinc-300 border-[#3a1d26]'
              }`}
              title="18+ Mature Vault"
            >
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="hidden sm:inline">18+ Vault</span>
              <span className="sm:hidden">18+</span>
            </button>

            <button
              type="button"
              onClick={() => goToTab('messenger')}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all shrink-0 border ${
                currentTab === 'messenger'
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                  : 'bg-[#1a0d12] hover:bg-[#261219] text-zinc-300 border-[#3a1d26]'
              }`}
              title="Direct Messenger"
            >
              <MessageSquare className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="hidden md:inline">Messenger</span>
            </button>

            {onOpenAdminChat && (
              <button
                type="button"
                onClick={onOpenAdminChat}
                className="min-h-[36px] px-2.5 py-1.5 bg-[#1a0d12] hover:bg-[#261219] border border-[#3a1d26] text-amber-300 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 transition-all shrink-0"
                title="Direct Chat sa Admin (Inquiries)"
              >
                <MessageCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden md:inline">Inquiries</span>
              </button>
            )}

            {user.isAdmin && (
              <button
                type="button"
                onClick={() => goToTab('admin')}
                className={`relative min-h-[36px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all shrink-0 border ${
                  currentTab === 'admin'
                    ? 'bg-amber-500/25 text-amber-200 border-amber-500/60'
                    : 'bg-[#1a0d12] hover:bg-[#261219] text-amber-300 border-[#3a1d26]'
                }`}
                title="Admin Dashboard"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Admin</span>
                {unreadApprovalsCount > 0 && (
                  <span className="px-1.5 py-0.5 bg-amber-500 text-zinc-950 text-[9px] font-extrabold rounded-full leading-none">
                    {unreadApprovalsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative min-h-[36px] min-w-[36px] p-2 bg-[#1a0d12] hover:bg-[#261219] border border-[#3a1d26] text-zinc-300 rounded-xl transition-all flex items-center justify-center shrink-0"
              title="Mga Notification"
              aria-label="Mga Notification"
            >
              <Bell
                className={`w-4 h-4 ${
                  unreadNotificationsCount > 0 ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-zinc-950 text-[9px] font-extrabold rounded-full flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[36px] px-2.5 sm:px-3 py-1.5 bg-[#1a0d12] hover:bg-[#261219] border border-[#3a1d26] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0"
              title="Account / Sign In"
            >
              <LogIn className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="hidden sm:inline">
                {user.id === 'guest_listener' ? 'Sign In' : 'Account'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Sub-view Back Bar if active */}
      {showBackBar && (
        <div className="bg-[#0d070a]/90 backdrop-blur-md border-b border-[#3a1d26] px-4 py-2.5 flex items-center justify-between max-w-5xl mx-auto">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 text-zinc-300 hover:text-white transition-colors text-xs font-medium"
          >
            <ArrowLeft className="w-4 h-4 text-rose-500" />
            <span>{backTitle || 'Bumalik sa Feed'}</span>
          </button>
          <div className="text-xs text-rose-400 font-mono tracking-wider">
            KwentongGabi Live
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation & Primary Action Bar (Strict Navigation Only — No Mini-Player) */}
      <nav
        aria-label="Pangunahing Nabigasyon"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#12080d]/95 backdrop-blur-xl border-t border-[#3a1d26] shadow-[0_-12px_32px_rgba(0,0,0,0.85)] print:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-5 items-center h-16 px-1.5 sm:px-4 gap-1">
          {/* 1. Feed / Home */}
          <button
            type="button"
            onClick={() => goToTab('feed')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all ${
              currentTab === 'feed'
                ? 'text-amber-300 bg-[#261219] border border-[#5e2838]'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#1a0d12]/70 border border-transparent'
            }`}
          >
            <Radio
              className={`w-4 h-4 sm:w-5 sm:h-5 ${
                currentTab === 'feed' ? 'text-rose-400' : 'text-zinc-400'
              }`}
            />
            <span className="text-[10px] sm:text-[11px] font-bold leading-none">
              Feed
            </span>
          </button>

          {/* 2. Search Focus */}
          <button
            type="button"
            onClick={() => {
              if (onFocusSearch) {
                onFocusSearch();
              } else {
                goToTab('feed');
              }
            }}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-zinc-400 hover:text-amber-300 hover:bg-[#1a0d12]/70 border border-transparent transition-all"
            title="Maghanap ng Kwento o Creator"
          >
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="text-[10px] sm:text-[11px] font-bold leading-none">
              Search
            </span>
          </button>

          {/* 3. Record / Upload Story (Primary Center Action) */}
          <button
            type="button"
            onClick={() => goToTab('post')}
            className="min-h-[46px] flex flex-col items-center justify-center gap-0.5 px-1"
            title="Mag-record o Mag-upload ng Kwento"
          >
            <div
              className={`w-full max-w-[116px] min-h-[44px] px-2.5 py-1.5 rounded-2xl bg-gradient-to-r from-[#9f1d35] via-rose-600 to-amber-500 hover:from-rose-600 hover:to-amber-400 text-white shadow-lg shadow-rose-950/70 flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                currentTab === 'post' ? 'ring-2 ring-amber-300/80' : ''
              }`}
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span className="text-[11px] sm:text-xs font-extrabold tracking-tight truncate">
                Mag-post
              </span>
            </div>
          </button>

          {/* 4. Credits / Wallet */}
          <button
            type="button"
            onClick={() => goToTab('wallet')}
            className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all ${
              currentTab === 'wallet'
                ? 'text-amber-300 bg-[#261219] border border-[#5e2838]'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#1a0d12]/70 border border-transparent'
            }`}
          >
            <div className="relative flex items-center justify-center">
              <Wallet
                className={`w-4 h-4 sm:w-5 sm:h-5 ${
                  currentTab === 'wallet' ? 'text-amber-400' : 'text-zinc-400'
                }`}
              />
              {hasEarningsBadge && (
                <span className="ml-1 px-1 py-0.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-bold rounded font-mono tabular-nums leading-none hidden sm:inline">
                  ₱{user.earnings ?? 0}
                </span>
              )}
            </div>
            <span className="text-[10px] sm:text-[11px] font-bold leading-none">
              Wallet
            </span>
          </button>

          {/* 5. Profile / My Posts */}
          <button
            type="button"
            onClick={() => goToTab('profile')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-all ${
              currentTab === 'profile'
                ? 'text-amber-300 bg-[#261219] border border-[#5e2838]'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#1a0d12]/70 border border-transparent'
            }`}
            title="Profile at Mga Post Ko"
          >
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.isAdmin ? 'Admin' : user.name}
                referrerPolicy="no-referrer"
                className={`w-5 h-5 rounded-full object-cover border ${
                  currentTab === 'profile'
                    ? 'border-amber-400'
                    : 'border-rose-500/50'
                }`}
              />
            ) : (
              <User
                className={`w-4 h-4 sm:w-5 sm:h-5 ${
                  currentTab === 'profile' ? 'text-rose-400' : 'text-zinc-400'
                }`}
              />
            )}
            <span className="text-[10px] sm:text-[11px] font-bold leading-none">
              Profile
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
