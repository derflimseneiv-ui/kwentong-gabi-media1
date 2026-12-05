import React from 'react';
import { Radio, Flame, Wallet, ShieldAlert, ArrowLeft, LogIn, Bell, User, MessageSquare } from 'lucide-react';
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
  onOpenNotifications,
}) => {
  const navItems = [
    { id: 'feed', label: 'Feed', icon: Radio },
    { id: 'mature', label: '18+ Vault', icon: Flame, badge: 'Hot' },
    { id: 'messenger', label: 'Messenger', icon: MessageSquare },
    { id: 'profile', label: 'My Posts', icon: User },
    {
      id: 'wallet',
      label: 'Wallet',
      icon: Wallet,
      earningsText: user.isCreator || user.isAdmin || (user.earnings ?? 0) > 0 ? `₱${user.earnings ?? 0}` : undefined,
    },
    ...(user.isAdmin ? [{ id: 'admin', label: 'Admin', icon: ShieldAlert, alert: unreadApprovalsCount }] : []),
  ];

  return (
    <>
      {/* Top Header Bar (2-Row Responsive Layout) */}
      <header className="sticky top-0 z-40 w-full bg-[#09090b]/95 border-b border-zinc-800/80 backdrop-blur-xl px-3 sm:px-4 py-2.5 shadow-2xl print:hidden">
        <div className="max-w-6xl mx-auto flex flex-col gap-2">
          {/* Row 1: Brand Logo & Account/Notification Actions */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setCurrentTab('feed')}>
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-rose-600 via-purple-600 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-950/50 group-hover:scale-105 transition-transform shrink-0">
                <Radio className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <span className="font-black text-sm sm:text-base tracking-tight text-zinc-100">
                Kwentong<span className="text-rose-500">Gabi</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onOpenNotifications}
                className="relative p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-xl transition-all shadow-sm"
                title="Mga Notification"
              >
                <Bell className={`w-4 h-4 ${unreadNotificationsCount > 0 ? 'text-emerald-400 animate-pulse' : 'text-zinc-400'}`} />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-zinc-950 text-[9px] font-extrabold rounded-full flex items-center justify-center">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              <PWAInstallButton />

              <button
                onClick={onOpenAuthModal}
                className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5 text-rose-400" />
                <span>Account</span>
              </button>

              <button
                onClick={() => {
                  setCurrentTab('profile');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex items-center gap-2 group cursor-pointer shrink-0"
                title="Pumunta sa Sariling Dashboard (Mga Original Post Ko)"
              >
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border-2 border-rose-500/50 group-hover:scale-105 transition-transform"
                />
              </button>
            </div>
          </div>

          {/* Row 2: All Page Navigation Buttons on the Second Line */}
          <nav
            aria-label="Mga Pahina"
            className="w-full flex items-center justify-center flex-wrap gap-1.5 sm:gap-2 bg-zinc-950/90 border border-zinc-800/90 px-2 py-1.5 rounded-2xl shadow-inner"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`relative flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl transition-all text-xs font-semibold whitespace-nowrap ${
                    isActive
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-md shadow-rose-950/50'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60 border border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${isActive ? 'text-rose-400' : 'text-zinc-400'}`} />
                  <span>{item.label}</span>
                  {'earningsText' in item && item.earningsText && (
                    <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold rounded-md font-mono">
                      Earnings {item.earningsText}
                    </span>
                  )}
                  {item.badge && (
                    <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[9px] font-extrabold rounded-full">
                      {item.badge}
                    </span>
                  )}
                  {!!item.alert && item.alert > 0 && (
                    <span className="w-4 h-4 bg-amber-500 text-zinc-950 text-[9px] font-bold rounded-full flex items-center justify-center">
                      {item.alert}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Sub-view Back Bar if active */}
      {showBackBar && (
        <div className="bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-800 px-4 py-2.5 flex items-center justify-between max-w-5xl mx-auto">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-zinc-300 hover:text-white transition-colors text-xs font-medium"
          >
            <ArrowLeft className="w-4 h-4 text-rose-500" />
            <span>{backTitle || 'Bumalik sa Feed'}</span>
          </button>
          <div className="text-xs text-rose-400 font-mono tracking-wider">KwentongGabi Live</div>
        </div>
      )}
    </>
  );
};
