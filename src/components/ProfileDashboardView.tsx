import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Play,
  Trash2,
  Mic,
  Wallet,
  Heart,
  Headphones,
  Coins,
  ShieldCheck,
  Sparkles,
  Flame,
  RefreshCw,
  Camera,
  Image as ImageIcon,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import { AudioStory, UserProfile } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';
import midnightRadioHero from '../assets/images/midnight_radio_hero_1797051535224.jpg';

interface ProfileDashboardViewProps {
  user: UserProfile;
  stories: AudioStory[];
  onPlayStory: (story: AudioStory) => void;
  onDeleteStory: (storyId: string) => void;
  onOpenEditor: () => void;
  onOpenWallet: () => void;
  onRefresh?: () => void;
  isSyncing?: boolean;
  onUpdateProfileMedia?: (updates: {
    avatar: string;
    backgroundUrl?: string;
  }) => Promise<boolean>;
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=240&auto=format&fit=crop&q=80',
];

const BACKGROUND_PRESETS: { label: string; url: string }[] = [
  { label: 'Default Dark', url: '' },
  { label: 'Midnight Studio', url: midnightRadioHero },
  { label: 'Night Reader', url: defaultStoryCover },
];

function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Hindi mabasa ang napiling larawan.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Hindi valid na image file.'));
      img.onload = () => {
        const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const targetW = Math.max(1, Math.round(img.width * ratio));
        const targetH = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileDashboardView: React.FC<ProfileDashboardViewProps> = ({
  user,
  stories,
  onPlayStory,
  onDeleteStory,
  onOpenEditor,
  onOpenWallet,
  onRefresh,
  isSyncing = false,
  onUpdateProfileMedia,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [draftAvatar, setDraftAvatar] = useState(user.avatar);
  const [draftBackground, setDraftBackground] = useState(user.backgroundUrl || '');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isSavingMedia, setIsSavingMedia] = useState(false);

  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isEditingProfile) {
      setDraftAvatar(user.avatar);
      setDraftBackground(user.backgroundUrl || '');
    }
  }, [user.avatar, user.backgroundUrl, isEditingProfile]);

  const handleOpenProfileEditor = () => {
    setDraftAvatar(user.avatar);
    setDraftBackground(user.backgroundUrl || '');
    setMediaError(null);
    setIsEditingProfile(true);
  };

  const handleSelectAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 400, 400, 0.86);
      setDraftAvatar(compressed);
    } catch (err: any) {
      setMediaError(err?.message || 'Hindi ma-process ang avatar image.');
    }
  };

  const handleSelectBackgroundFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMediaError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1280, 560, 0.82);
      setDraftBackground(compressed);
    } catch (err: any) {
      setMediaError(err?.message || 'Hindi ma-process ang background image.');
    }
  };

  const handleSaveProfileMedia = async () => {
    if (!onUpdateProfileMedia) {
      setIsEditingProfile(false);
      return;
    }
    if (!draftAvatar.trim()) {
      setMediaError('Maglagay ng valid na Avatar picture o link.');
      return;
    }
    setMediaError(null);
    setIsSavingMedia(true);
    try {
      const ok = await onUpdateProfileMedia({
        avatar: draftAvatar.trim(),
        backgroundUrl: draftBackground.trim() || undefined,
      });
      if (ok) {
        setIsEditingProfile(false);
      }
    } finally {
      setIsSavingMedia(false);
    }
  };

  // Strictly show ONLY original posts created by the logged-in user
  const myOriginalPosts = stories.filter(
    (s) =>
      s.creatorId === user.id ||
      s.creatorName.trim().toLowerCase() === user.name.trim().toLowerCase()
  );

  const totalPlays = myOriginalPosts.reduce((sum, s) => sum + (s.playsCount || 0), 0);
  const totalLikes = myOriginalPosts.reduce((sum, s) => sum + (s.likesCount || 0), 0);
  const totalTips = myOriginalPosts.reduce((sum, s) => sum + (s.tipsTotal || 0), 0);

  const activeBannerBg = isEditingProfile ? draftBackground.trim() : user.backgroundUrl || '';
  const activeAvatarSrc = isEditingProfile ? draftAvatar.trim() || user.avatar : user.avatar;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-32 space-y-6 animate-fade-in">
      {/* Personal Profile Banner with Editable Background & Avatar */}
      <div className="p-6 md:p-8 bg-gradient-to-br from-[#1b0b12] via-[#130a0e] to-rose-950/40 border border-rose-500/35 rounded-3xl shadow-2xl relative overflow-hidden">
        {activeBannerBg && (
          <>
            <img
              src={activeBannerBg}
              alt="Profile background"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-55 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0d070a]/95 via-[#0d070a]/80 to-[#0d070a]/55 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090b]/90 via-transparent to-[#09090b]/40 pointer-events-none" />
          </>
        )}
        <div className="absolute right-0 top-0 w-56 h-56 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Quick Edit Trigger Top-Right */}
        {onUpdateProfileMedia && (
          <div className="relative z-10 flex justify-end mb-3 sm:mb-2">
            <button
              type="button"
              onClick={() =>
                isEditingProfile ? setIsEditingProfile(false) : handleOpenProfileEditor()
              }
              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-black/65 hover:bg-black/85 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md transition-colors"
            >
              {isEditingProfile ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Isara ang Editor</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5 text-amber-400" />
                  <span>Edit Avatar &amp; Background</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0 group">
              <img
                src={activeAvatarSrc}
                alt={user.isAdmin ? 'KwentongGabi Admin' : user.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-cover border-2 border-rose-500 shadow-lg"
              />
              {onUpdateProfileMedia && (
                <button
                  type="button"
                  onClick={handleOpenProfileEditor}
                  aria-label="Palitan ang Avatar"
                  title="Palitan ang Avatar at Background"
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 border-2 border-[#12080d] flex items-center justify-center shadow-md transition-transform active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl md:text-2xl font-black text-zinc-100">
                  {user.isAdmin ? 'KwentongGabi Admin' : user.name}
                </h1>
                {user.isAdmin ? (
                  <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Owner
                  </span>
                ) : user.isCreator ? (
                  <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Creator
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 bg-zinc-800/90 text-zinc-300 rounded-full text-[11px] font-medium flex items-center gap-1">
                    <User className="w-3 h-3" /> Listener
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-300">
                Sariling Dashboard • Mga Original Post Mo Lamang ({myOriginalPosts.length})
              </p>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-rose-300">Credits: {user.credits}</span>
                <span className="text-zinc-500">•</span>
                <span className="text-emerald-400 font-bold">
                  Earnings: ₱{user.earnings ?? 0}.00
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenEditor}
              className="min-h-[40px] px-4 py-2 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5 transition-all"
            >
              <Mic className="w-4 h-4" /> Mag-post ng Bago
            </button>
            <button
              type="button"
              onClick={onOpenWallet}
              className="min-h-[40px] px-4 py-2 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <Wallet className="w-4 h-4 text-emerald-400" /> Wallet
            </button>
          </div>
        </div>
      </div>

      {/* Inline Profile Avatar & Background Editor */}
      {isEditingProfile && onUpdateProfileMedia && (
        <section
          aria-label="I-edit ang Avatar at Background"
          className="p-5 sm:p-6 bg-[#14090e] border border-amber-500/40 rounded-3xl shadow-2xl space-y-5 animate-fade-in"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#321a22] pb-3">
            <div>
              <h2 className="text-base font-extrabold text-zinc-100 flex items-center gap-2">
                <Camera className="w-4 h-4 text-amber-400" />
                <span>I-edit ang Avatar at Profile Background</span>
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Mag-upload mula sa iyong device o mag-paste ng image URL.
              </p>
            </div>
          </div>

          {mediaError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 font-medium">
              {mediaError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Avatar Editor Column */}
            <div className="p-4 rounded-2xl bg-[#0c070a] border border-[#321a22] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Profile Avatar
                </span>
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectAvatarFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarFileInputRef.current?.click()}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Mag-upload ng Photo</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={draftAvatar || user.avatar}
                  alt="Avatar preview"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-500/50 shrink-0 bg-zinc-900"
                />
                <input
                  type="url"
                  value={draftAvatar.startsWith('data:') ? '' : draftAvatar}
                  onChange={(e) => setDraftAvatar(e.target.value)}
                  placeholder={
                    draftAvatar.startsWith('data:')
                      ? 'Uploaded image ready (o mag-paste ng bagong URL)'
                      : 'https://... (Avatar URL)'
                  }
                  className="w-full min-h-[40px] px-3 py-2 bg-zinc-950 border border-[#3a1d26] focus:border-amber-400 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap pt-1">
                <span className="text-[10px] text-zinc-400 font-semibold">Presets:</span>
                {AVATAR_PRESETS.map((presetUrl, idx) => (
                  <button
                    key={presetUrl}
                    type="button"
                    onClick={() => setDraftAvatar(presetUrl)}
                    className={`w-8 h-8 rounded-xl overflow-hidden border-2 transition-transform hover:scale-105 ${
                      draftAvatar === presetUrl
                        ? 'border-amber-400 scale-105'
                        : 'border-[#3a1d26]'
                    }`}
                    title={`Avatar Preset ${idx + 1}`}
                  >
                    <img
                      src={presetUrl}
                      alt={`Preset ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Background Banner Editor Column */}
            <div className="p-4 rounded-2xl bg-[#0c070a] border border-[#321a22] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" /> Profile Background
                </span>
                <input
                  ref={bgFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectBackgroundFile}
                  className="hidden"
                />
                <div className="flex items-center gap-1.5">
                  {draftBackground && (
                    <button
                      type="button"
                      onClick={() => setDraftBackground('')}
                      className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      title="Ibalik sa Default Background"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => bgFileInputRef.current?.click()}
                    className="min-h-[34px] px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Mag-upload</span>
                  </button>
                </div>
              </div>

              <div className="relative h-16 w-full rounded-xl overflow-hidden border border-[#3a1d26] bg-gradient-to-br from-[#1b0b12] via-[#130a0e] to-rose-950/40 flex items-center justify-center">
                {draftBackground ? (
                  <img
                    src={draftBackground}
                    alt="Background preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] text-zinc-400">
                    Default Midnight Radio Gradient
                  </span>
                )}
              </div>

              <input
                type="url"
                value={draftBackground.startsWith('data:') ? '' : draftBackground}
                onChange={(e) => setDraftBackground(e.target.value)}
                placeholder={
                  draftBackground.startsWith('data:')
                    ? 'Uploaded background ready (o mag-paste ng bagong URL)'
                    : 'https://... (Background Image URL)'
                }
                className="w-full min-h-[40px] px-3 py-2 bg-zinc-950 border border-[#3a1d26] focus:border-amber-400 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-zinc-400 font-semibold">Themes:</span>
                {BACKGROUND_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDraftBackground(preset.url)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                      draftBackground === preset.url
                        ? 'bg-amber-500 text-zinc-950 border-amber-400 font-bold'
                        : 'bg-[#1a0d12] hover:bg-[#28131c] text-zinc-300 border-[#3a1d26]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setIsEditingProfile(false)}
              disabled={isSavingMedia}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveProfileMedia}
              disabled={isSavingMedia}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#9f1d35] via-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg transition-all"
            >
              <Check className="w-4 h-4" />
              <span>{isSavingMedia ? 'Sine-save...' : 'I-save ang Profile'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Personal Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-[11px] text-zinc-400">Original Posts</div>
          <div className="text-xl font-black text-zinc-100 mt-0.5">{myOriginalPosts.length}</div>
        </div>
        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Headphones className="w-3.5 h-3.5 text-rose-400" /> Total Plays
          </div>
          <div className="text-xl font-black text-zinc-100 mt-0.5">{totalPlays}</div>
        </div>
        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Heart className="w-3.5 h-3.5 text-rose-400" /> Total Likes
          </div>
          <div className="text-xl font-black text-zinc-100 mt-0.5">{totalLikes}</div>
        </div>
        <div className="p-4 bg-zinc-900 border border-emerald-500/20 rounded-2xl">
          <div className="text-[11px] text-emerald-400 flex items-center gap-1">
            <Coins className="w-3.5 h-3.5" /> Tips Received
          </div>
          <div className="text-xl font-black text-emerald-300 mt-0.5">{totalTips} Cr</div>
        </div>
      </div>

      {/* Original Posts List (ONLY user's own posts) */}
      <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Mic className="w-4 h-4 text-rose-500" /> Mga Original Post Ko
          </h2>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                className="px-2.5 py-1 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title="I-refresh ang iyong mga posts mula sa cloud"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-rose-400' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
            <span className="text-xs text-zinc-400 font-mono">{myOriginalPosts.length} posts</span>
          </div>
        </div>

        {myOriginalPosts.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-300">Wala ka pang original post.</p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              I-click ang &quot;Mag-post ng Bago&quot; o ang &quot;Mag-post&quot; button sa ibaba para gumawa ng sarili mong audio story.
            </p>
            <button
              type="button"
              onClick={onOpenEditor}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-lg transition-colors"
            >
              <Mic className="w-4 h-4" /> Gumawa ng Unang Post
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {myOriginalPosts.map((story) => (
              <div
                key={story.id}
                className="p-4 bg-zinc-950 border border-zinc-800 hover:border-rose-500/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={story.coverImageUrl || defaultStoryCover}
                    alt={story.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-zinc-800 shrink-0"
                  />

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 bg-zinc-900 text-rose-400 rounded text-[10px] font-semibold">
                        {story.category}
                      </span>
                      {story.isMature && (
                        <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded text-[10px] font-bold flex items-center gap-0.5">
                          <Flame className="w-2.5 h-2.5" /> Featured
                        </span>
                      )}
                      <span className="text-[11px] text-zinc-400 font-mono">{story.duration}</span>
                      <span className="text-[11px] text-amber-400 font-mono">
                        {story.creditPrice === 0 ? 'Free' : `${story.creditPrice} Cr`}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-zinc-100 truncate">{story.title}</h3>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-mono">
                      <span>🎧 {story.playsCount} plays</span>
                      <span>❤️ {story.likesCount} likes</span>
                      <span>💰 {story.tipsTotal} Cr tips</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onPlayStory(story)}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Pakinggan
                  </button>

                  {confirmDeleteId === story.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteStory(story.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors"
                      >
                        Sigurado? Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs transition-colors"
                      >
                        Hindi
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(story.id)}
                      className="p-2 bg-zinc-900 hover:bg-rose-600 text-zinc-400 hover:text-white rounded-xl border border-zinc-800 transition-colors"
                      title="Tanggalin ang Original Post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
