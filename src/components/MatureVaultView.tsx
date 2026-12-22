import React, { useState, useMemo } from 'react';
import { ShieldAlert, Flame, CheckCircle2, Sparkles, Users, Clock, Search, Volume2, VolumeX, Moon, X } from 'lucide-react';
import { AudioStory, UserProfile, FeedSortMode, UserAlgorithmProfile } from '../types';
import { StoryCard } from './StoryCard';
import { MonetagAdBanner } from './MonetagAdBanner';
import { rankStories } from '../utils/algorithm';
import { formatDurationSeconds, getPublicCreatorName, getStoryTeaser } from '../utils/privacy';
import { StoryPlaybackProgress } from '../utils/playbackProgress';
import { SLEEP_TIMER_OPTIONS, SleepTimerMode } from './AudioPlayer';

interface MatureVaultViewProps {
  stories: AudioStory[];
  user: UserProfile;
  currentStoryId: string | null;
  highlightedStoryId?: string | null;
  isPlaying: boolean;
  playbackTime: number;
  playbackDuration: number;
  playbackError?: string | null;
  storyProgressMap?: Record<string, StoryPlaybackProgress>;
  onSeekAudio: (time: number) => void;
  sleepMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  onSelectSleepMode: (mode: SleepTimerMode) => void;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  onToggleAmbience: () => void;
  onChangeAmbienceVolume: (vol: number) => void;
  likedStoryIds: string[];
  followedCreatorIds: string[];
  commentsCountByStory: Record<string, number>;
  algorithmProfile: UserAlgorithmProfile;
  onTogglePlay: (story: AudioStory, isUnlocked: boolean) => void;
  onStopPlaying: () => void;
  onUnlockStory: (story: AudioStory) => void;
  onOpenTip: (story: AudioStory) => void;
  onDeleteStory: (storyId: string) => void;
  onToggleLike: (storyId: string) => void;
  onToggleFollow: (creatorId: string) => void;
  onOpenCreatorProfile: (creatorId: string, creatorName: string, creatorAvatar: string) => void;
  onOpenComments: (story: AudioStory) => void;
  onOpenShare: (story: AudioStory) => void;
  onDownloadVideo?: (story: AudioStory) => void;
  exportingStoryId?: string | null;
}

export const MatureVaultView: React.FC<MatureVaultViewProps> = ({
  stories,
  user,
  currentStoryId,
  highlightedStoryId = null,
  isPlaying,
  playbackTime,
  playbackDuration,
  playbackError = null,
  storyProgressMap = {},
  onSeekAudio,
  sleepMode,
  sleepRemainingSec,
  onSelectSleepMode,
  ambienceEnabled,
  ambienceVolume,
  onToggleAmbience,
  onChangeAmbienceVolume,
  likedStoryIds,
  followedCreatorIds,
  commentsCountByStory,
  algorithmProfile,
  onTogglePlay,
  onStopPlaying,
  onUnlockStory,
  onOpenTip,
  onDeleteStory,
  onToggleLike,
  onToggleFollow,
  onOpenCreatorProfile,
  onOpenComments,
  onOpenShare,
  onDownloadVideo,
  exportingStoryId = null,
}) => {
  const [isAgeVerified, setIsAgeVerified] = useState(false);
  const [sortMode, setSortMode] = useState<FeedSortMode>('for_you');
  const [searchTerm, setSearchTerm] = useState('');

  React.useEffect(() => {
    const resetVault = () => {
      setSearchTerm('');
      setSortMode('for_you');
      setIsAgeVerified(false);
    };
    window.addEventListener('kwentonggabi:reset-feed-filters', resetVault);
    return () => window.removeEventListener('kwentonggabi:reset-feed-filters', resetVault);
  }, []);

  const sortOptions: { id: FeedSortMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'for_you', label: 'For You', icon: Sparkles },
    { id: 'trending', label: 'Trending', icon: Flame },
    { id: 'following', label: 'Following', icon: Users },
    { id: 'latest', label: 'Pinakabago', icon: Clock },
  ];

  const rankedMatureStories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const matureStories = stories.filter((s) => {
      if (!s.isMature && s.category !== 'Mature') return false;
      if (!q) return true;
      const safeCreator = getPublicCreatorName(s.creatorName, s.creatorId).toLowerCase();
      const teaser = getStoryTeaser(s.script).toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        safeCreator.includes(q) ||
        teaser.includes(q)
      );
    });
    return rankStories({
      stories: matureStories,
      mode: sortMode,
      followedCreatorIds,
      likedStoryIds,
      commentsCountByStory,
      algorithmProfile,
    });
  }, [stories, searchTerm, sortMode, followedCreatorIds, likedStoryIds, commentsCountByStory, algorithmProfile]);

  if (!isAgeVerified) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6 animate-fade-in">
        <div className="w-20 h-20 bg-rose-600/20 border border-rose-500/40 rounded-full flex items-center justify-center mx-auto text-rose-500 shadow-2xl shadow-rose-950/80">
          <ShieldAlert className="w-10 h-10" />
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-500/10 border border-rose-500/30 rounded-full text-rose-400 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5" /> Featured Audio Collection
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-zinc-100">Mga Espesyal na Kwento • Late-Night Picks</h2>
          <p className="text-xs md:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            Ang seksyong ito ay naglalaman ng mga piling late-night drama, voice confessions, at espesyal na audio stories para sa mga tagapakinig ng KwentongGabi.
          </p>
        </div>

        <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md mx-auto space-y-4 text-left">
          <div className="text-xs text-zinc-300 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-rose-500" /> Handa ka na bang makinig sa Featured Collection?
          </div>
          <button
            onClick={() => {
              setIsAgeVerified(true);
              try {
                window.dispatchEvent(
                  new CustomEvent('kwentonggabi:push-guard', { detail: { kind: 'vault_verified' } })
                );
              } catch {
                // Ignore event error
              }
            }}
            className="w-full py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-sm rounded-xl shadow-xl shadow-rose-950/60 transition-all flex items-center justify-center gap-2"
          >
            Buksan ang Featured Collection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24 space-y-8 animate-fade-in">
      {/* Featured Collection Header */}
      <div className="p-6 md:p-8 bg-gradient-to-r from-rose-950/80 via-zinc-900 to-zinc-950 border border-rose-500/30 rounded-3xl shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-500/20 border border-rose-500/40 rounded-full text-rose-300 text-xs font-bold">
            <Flame className="w-3.5 h-3.5" /> Featured Collection
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-zinc-100">Featured Voice Confessions & Late-Night Picks</h1>
          <p className="text-xs md:text-sm text-zinc-400">
            Eksklusibong koleksyon ng mga piling drama at voice confessions mula sa mga tagapakinig ng KwentongGabi.
          </p>
        </div>
      </div>

      {/* Search & Algorithm Sort Mode Selector */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="absolute left-4 w-4 h-4 text-amber-400/80 pointer-events-none" />
          <input
            type="text"
            placeholder="Hanapin sa Featured (pamagat, creator, o caption)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-11 py-3 bg-[#150a0f] border border-[#3a1d26] rounded-2xl text-zinc-100 placeholder:text-zinc-500 text-sm focus:outline-none focus:border-amber-400 shadow-inner"
          />
          {searchTerm.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2 min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#26121b] transition-colors"
              aria-label="I-clear ang search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {sortOptions.map((opt) => {
              const Icon = opt.icon;
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setSortMode(opt.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                    active
                      ? 'bg-rose-600 text-white shadow'
                      : 'bg-zinc-950 hover:bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 bg-[#150a0f] border border-[#3a1d26] rounded-2xl px-3 py-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAmbience}
              className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                ambienceEnabled
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
              }`}
            >
              {ambienceEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              )}
              <span>Auto-Ambience: {ambienceEnabled ? 'On' : 'Off'}</span>
            </button>

            {ambienceEnabled && (
              <input
                type="range"
                aria-label="Background ambience volume"
                min={0.05}
                max={0.45}
                step={0.01}
                value={ambienceVolume}
                onChange={(e) => onChangeAmbienceVolume(Number(e.target.value))}
                className="w-16 accent-amber-400 cursor-pointer"
              />
            )}

            <div className="flex items-center gap-1 border-l border-[#3a1d26] pl-2.5">
              <Moon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <select
                aria-label="Sleep timer"
                value={sleepMode}
                onChange={(e) => onSelectSleepMode(e.target.value as SleepTimerMode)}
                className="bg-transparent text-[11px] font-mono font-semibold text-zinc-200 focus:outline-none cursor-pointer"
              >
                {SLEEP_TIMER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-zinc-950 text-zinc-100">
                    {opt.id === 'off'
                      ? 'Sleep: Off'
                      : opt.id === sleepMode && sleepRemainingSec !== null
                      ? `Sleep: ${formatDurationSeconds(sleepRemainingSec)}`
                      : `Sleep: ${opt.label}`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Featured Stories Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
            <Flame className="w-5 h-5 text-rose-500" /> Mga Featured na Kwento
          </h2>
          <span className="text-xs text-rose-400 font-mono">{rankedMatureStories.length} featured stories</span>
        </div>

        {rankedMatureStories.length === 0 ? (
          <div className="p-8 bg-[#150a0f]/80 border border-[#3a1d26] rounded-3xl text-center space-y-3">
            <p className="text-sm font-bold text-zinc-200">
              {searchTerm.trim()
                ? `Walang nahanap sa Featured Collection para sa "${searchTerm.trim()}".`
                : 'Wala pang kwento sa kategoryang ito.'}
            </p>
            {searchTerm.trim() && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="min-h-[40px] px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold rounded-xl transition-colors"
              >
                I-clear ang Search
              </button>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rankedMatureStories.map((story, index) => {
            const showAdAfter = !user.isAdmin && (index + 1) % 4 === 0;
            return (
              <React.Fragment key={story.id}>
                <StoryCard
                  story={story}
                  user={user}
                  isMatureTheme
                  isCurrentStory={currentStoryId === story.id}
                  isHighlighted={highlightedStoryId === story.id}
                  isPlayingThis={currentStoryId === story.id && isPlaying}
                  playbackTime={currentStoryId === story.id ? playbackTime : 0}
                  playbackDuration={currentStoryId === story.id ? playbackDuration : 0}
                  playbackError={currentStoryId === story.id ? playbackError : null}
                  savedProgressTime={storyProgressMap[story.id]?.currentTime || 0}
                  onSeekAudio={onSeekAudio}
                  sleepMode={sleepMode}
                  sleepRemainingSec={sleepRemainingSec}
                  onSelectSleepMode={onSelectSleepMode}
                  ambienceEnabled={ambienceEnabled}
                  ambienceVolume={ambienceVolume}
                  onToggleAmbience={onToggleAmbience}
                  onChangeAmbienceVolume={onChangeAmbienceVolume}
                  isLiked={likedStoryIds.includes(story.id)}
                  isFollowing={followedCreatorIds.includes(story.creatorId)}
                  commentsCount={commentsCountByStory[story.id] || 0}
                  onTogglePlay={onTogglePlay}
                  onStopPlaying={onStopPlaying}
                  onUnlockStory={onUnlockStory}
                  onOpenTip={onOpenTip}
                  onDeleteStory={onDeleteStory}
                  onToggleLike={onToggleLike}
                  onToggleFollow={onToggleFollow}
                  onOpenCreatorProfile={onOpenCreatorProfile}
                  onOpenComments={onOpenComments}
                  onOpenShare={onOpenShare}
                  onDownloadVideo={user.isAdmin ? onDownloadVideo : undefined}
                  exportingStoryId={exportingStoryId}
                />
                {showAdAfter && (
                  <div className="md:col-span-2">
                    <MonetagAdBanner
                      variant="native"
                      title="Sponsored • Late-Night Partner"
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
        )}
      </div>
    </div>
  );
};
