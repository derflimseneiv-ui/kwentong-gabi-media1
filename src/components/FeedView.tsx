import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Headphones,
  Play,
  Pause,
  Upload,
  LogIn,
  Sparkles,
  Flame,
  Users,
  Clock,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  Moon,
  X,
} from 'lucide-react';
import { AudioStory, UserProfile, FeedSortMode, UserAlgorithmProfile } from '../types';
import { StoryCard } from './StoryCard';
import { MonetagAdBanner } from './MonetagAdBanner';
import { rankStories } from '../utils/algorithm';
import midnightRadioHero from '../assets/images/midnight_radio_hero_1797051535224.jpg';
import {
  formatDurationSeconds,
  getPublicCreatorName,
  getStoryDialect,
  getStoryMoodLabel,
  getStoryTeaser,
  isAdminIdentity,
} from '../utils/privacy';
import { StoryPlaybackProgress } from '../utils/playbackProgress';
import { SLEEP_TIMER_OPTIONS, SleepTimerMode } from './AudioPlayer';

export type FeedFilterOption =
  | 'Lahat'
  | 'Katatakutan'
  | 'Confessions'
  | 'Pag-ibig'
  | 'Tagalog'
  | 'Bisaya/Cebuano'
  | 'Ilocano'
  | '18+ Vault';

interface FeedViewProps {
  stories: AudioStory[];
  usersList: UserProfile[];
  user: UserProfile;
  currentStoryId: string | null;
  highlightedStoryId?: string | null;
  isPlaying: boolean;
  playbackTime: number;
  playbackDuration: number;
  playbackError?: string | null;
  storyProgressMap: Record<string, StoryPlaybackProgress>;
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
  onOpenPost: () => void;
  onOpenAuth: () => void;
  onOpenMatureVault: () => void;
  onRefresh?: () => void;
  isSyncing?: boolean;
  searchFocusSignal?: number;
  midRollBreak?: {
    storyId: string;
    markerIndex: number;
    totalMarkers: number;
    pausedAtSec: number;
  } | null;
  onContinueAfterAdBreak?: () => void;
}

const FILTER_PILLS: FeedFilterOption[] = [
  'Lahat',
  'Katatakutan',
  'Confessions',
  'Pag-ibig',
  'Tagalog',
  'Bisaya/Cebuano',
  'Ilocano',
  '18+ Vault',
];

export const FeedView: React.FC<FeedViewProps> = ({
  stories,
  usersList,
  user,
  currentStoryId,
  highlightedStoryId = null,
  isPlaying,
  playbackTime,
  playbackDuration,
  playbackError = null,
  storyProgressMap,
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
  onOpenPost,
  onOpenAuth,
  onOpenMatureVault,
  onRefresh,
  isSyncing = false,
  searchFocusSignal = 0,
  midRollBreak = null,
  onContinueAfterAdBreak,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<FeedFilterOption>('Lahat');
  const [sortMode, setSortMode] = useState<FeedSortMode>('for_you');
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const wasFilteredRef = React.useRef(false);

  useEffect(() => {
    const isNowFiltered =
      selectedFilter !== 'Lahat' || sortMode !== 'for_you' || searchTerm.trim().length > 0;

    if (isNowFiltered && !wasFilteredRef.current) {
      try {
        window.dispatchEvent(
          new CustomEvent('kwentonggabi:push-guard', { detail: { kind: 'feed_filter' } })
        );
      } catch {
        // Ignore event dispatch error
      }
    }
    wasFilteredRef.current = isNowFiltered;
    try {
      window.dispatchEvent(
        new CustomEvent('kwentonggabi:feed-filter-state', {
          detail: { active: isNowFiltered },
        })
      );
    } catch {
      // Ignore event dispatch error
    }
  }, [selectedFilter, sortMode, searchTerm]);

  useEffect(() => {
    const handleResetFilters = () => {
      setSearchTerm('');
      setSelectedFilter('Lahat');
      setSortMode('for_you');
    };
    window.addEventListener('kwentonggabi:reset-feed-filters', handleResetFilters);
    return () => window.removeEventListener('kwentonggabi:reset-feed-filters', handleResetFilters);
  }, []);

  useEffect(() => {
    if (!searchFocusSignal) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInputRef.current?.focus();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [searchFocusSignal]);

  useEffect(() => {
    if (!highlightedStoryId) return;
    const existsPublic = stories.some(
      (s) => s.id === highlightedStoryId && !s.isMature && s.category !== 'Mature'
    );
    if (existsPublic) {
      setSelectedFilter('Lahat');
      setSearchTerm('');
    }
  }, [highlightedStoryId, stories]);

  const sortOptions: { id: FeedSortMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'for_you', label: 'For You', icon: Sparkles },
    { id: 'trending', label: 'Trending', icon: Flame },
    { id: 'following', label: 'Following', icon: Users },
    { id: 'latest', label: 'Pinakabago', icon: Clock },
  ];

  // Continue Listening unfinished stories sorted by most recently listened
  const continueListeningItems = useMemo(() => {
    return stories
      .map((story) => {
        const entry = storyProgressMap[story.id];
        if (!entry || entry.currentTime < 5) return null;
        if (entry.duration > 0 && entry.currentTime >= entry.duration - 5) return null;
        const unlocked =
          user.isAdmin ||
          story.creditPrice === 0 ||
          Boolean(story.isEpisodeOne) ||
          user.unlockedStoryIds.includes(story.id);
        if (!unlocked || story.isMature || story.category === 'Mature') return null;
        return { story, progress: entry };
      })
      .filter((x): x is { story: AudioStory; progress: StoryPlaybackProgress } => Boolean(x))
      .sort((a, b) => b.progress.updatedAt - a.progress.updatedAt)
      .slice(0, 5);
  }, [stories, storyProgressMap, user.isAdmin, user.unlockedStoryIds]);

  // Featured/popular free public stories for "Pinapakinggan Ngayong Gabi" & instant guest playback
  const featuredFreeStories = useMemo(() => {
    return stories
      .filter(
        (s) =>
          !s.isMature &&
          s.category !== 'Mature' &&
          (s.creditPrice === 0 || s.isEpisodeOne)
      )
      .sort((a, b) => b.playsCount - a.playsCount)
      .slice(0, 6);
  }, [stories]);

  const topHeroStory = useMemo(() => {
    const withAudio = featuredFreeStories.find((s) => Boolean(s.audioUrl));
    if (withAudio) return withAudio;
    return (
      stories.find(
        (s) => !s.isMature && s.category !== 'Mature' && Boolean(s.audioUrl)
      ) || null
    );
  }, [featuredFreeStories, stories]);

  const isTopHeroPlaying = Boolean(
    topHeroStory && currentStoryId === topHeroStory.id && isPlaying
  );

  const normalizedSearch = searchTerm.trim().toLowerCase();

  // Exclude admin/owner identities from public profile search results
  const matchingProfiles = useMemo(() => {
    if (!normalizedSearch) return [];

    const profileMap = new Map<
      string,
      { id: string; name: string; avatar: string; isCreator: boolean }
    >();

    const addProfile = (p: {
      id: string;
      name: string;
      avatar: string;
      isCreator: boolean;
      isAdmin: boolean;
      email?: string;
    }) => {
      if (
        p.isAdmin ||
        isAdminIdentity(p.id) ||
        isAdminIdentity(p.name) ||
        isAdminIdentity(p.email)
      ) {
        return;
      }
      const cleanName = p.name.trim();
      const key = cleanName.toLowerCase();
      if (!key) return;
      const existing = profileMap.get(key);
      if (!existing || p.isCreator) {
        profileMap.set(key, {
          id: p.id,
          name: cleanName,
          avatar: p.avatar,
          isCreator: p.isCreator,
        });
      }
    };

    usersList.forEach((u) => {
      addProfile({
        id: u.id,
        name: u.name,
        email: u.email,
        avatar: u.avatar,
        isCreator: u.isCreator,
        isAdmin: u.isAdmin,
      });
    });

    stories.forEach((s) => {
      const safeName = getPublicCreatorName(s.creatorName, s.creatorId);
      if (isAdminIdentity(s.creatorId) || isAdminIdentity(s.creatorName)) return;
      addProfile({
        id: s.creatorId,
        name: safeName,
        avatar: s.creatorAvatar,
        isCreator: true,
        isAdmin: false,
      });
    });

    return Array.from(profileMap.values()).filter((p) =>
      p.name.toLowerCase().includes(normalizedSearch)
    );
  }, [normalizedSearch, usersList, stories]);

  const matureMatchCount = useMemo(() => {
    if (!normalizedSearch) return 0;
    return stories.filter((s) => {
      if (!s.isMature && s.category !== 'Mature') return false;
      const safeName = getPublicCreatorName(s.creatorName, s.creatorId).toLowerCase();
      return s.title.toLowerCase().includes(normalizedSearch) || safeName.includes(normalizedSearch);
    }).length;
  }, [normalizedSearch, stories]);

  const rankedStories = useMemo(() => {
    const filtered = stories.filter((story) => {
      if (story.isMature || story.category === 'Mature') return false;

      const safeCreator = getPublicCreatorName(story.creatorName, story.creatorId).toLowerCase();
      const dialect = getStoryDialect(story);
      const mood = getStoryMoodLabel(story);
      const teaser = getStoryTeaser(story.script).toLowerCase();
      const rawScript = (story.script || '').toLowerCase();

      const matchesSearch =
        !normalizedSearch ||
        story.title.toLowerCase().includes(normalizedSearch) ||
        safeCreator.includes(normalizedSearch) ||
        teaser.includes(normalizedSearch) ||
        rawScript.includes(normalizedSearch) ||
        story.category.toLowerCase().includes(normalizedSearch) ||
        dialect.toLowerCase().includes(normalizedSearch) ||
        mood.toLowerCase().includes(normalizedSearch);

      let matchesFilter = true;
      if (selectedFilter === 'Katatakutan') {
        matchesFilter = story.category === 'Horror';
      } else if (selectedFilter === 'Confessions') {
        matchesFilter = story.category === 'Confessions';
      } else if (selectedFilter === 'Pag-ibig') {
        matchesFilter = story.category === 'Romance';
      } else if (
        selectedFilter === 'Tagalog' ||
        selectedFilter === 'Bisaya/Cebuano' ||
        selectedFilter === 'Ilocano'
      ) {
        matchesFilter = dialect === selectedFilter;
      }

      return matchesSearch && matchesFilter;
    });

    return rankStories({
      stories: filtered,
      mode: sortMode,
      followedCreatorIds,
      likedStoryIds,
      commentsCountByStory,
      algorithmProfile,
    });
  }, [
    stories,
    normalizedSearch,
    selectedFilter,
    sortMode,
    followedCreatorIds,
    likedStoryIds,
    commentsCountByStory,
    algorithmProfile,
  ]);

  const isGuest = user.id === 'guest_listener';

  return (
    <div className="max-w-5xl mx-auto px-4 py-5 pb-28 space-y-6 animate-fade-in">
      {/* 1. Compact High-Contrast Midnight Hero Banner & Instant Guest Play */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800/90 bg-[#0c0c10] shadow-2xl">
        <img
          src={midnightRadioHero}
          alt="KwentongGabi Midnight Radio Studio"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090b]/95 via-[#09090b]/85 to-[#09090b]/55 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-[#09090b]/35 pointer-events-none" />

        <div className="relative z-10 p-5 sm:p-7 md:p-8 space-y-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-amber-300/95">
              Midnight Radio · Libre ang Preview
            </p>
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-zinc-50 leading-tight text-balance">
              KwentongGabi — Mga Kwento, Katatakutan, at Kumpisalang Pang-Gabi
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-xl leading-relaxed">
              Makinig agad sa mga libreng Episode 1 audio stories kahit walang login — Tagalog, Bisaya, at Ilocano mula sa mga Pinoy voice storytellers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (!topHeroStory) return;
                const unlocked =
                  user.isAdmin ||
                  topHeroStory.creditPrice === 0 ||
                  Boolean(topHeroStory.isEpisodeOne) ||
                  user.unlockedStoryIds.includes(topHeroStory.id);
                onTogglePlay(topHeroStory, unlocked);
              }}
              disabled={!topHeroStory}
              className="min-h-[44px] px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-lg shadow-rose-950/60 flex items-center gap-2 transition-transform active:scale-95"
            >
              {isTopHeroPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current shrink-0" />
                  <span>I-pause ang Preview</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>▶ Pakinggan Ngayon</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPost}
              className="min-h-[44px] px-4 py-2.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-100 font-semibold text-xs sm:text-sm rounded-2xl flex items-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Mag-upload ng Kwento</span>
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[44px] px-4 py-2.5 bg-zinc-950/80 hover:bg-zinc-900 border border-zinc-800 text-zinc-200 font-semibold text-xs sm:text-sm rounded-2xl flex items-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{isGuest ? 'Sign In' : 'Account'}</span>
            </button>
          </div>

          {topHeroStory && (
            <div className="pt-1 text-[11px] text-zinc-400 flex flex-wrap items-center gap-2">
              <span className="text-rose-300 font-semibold">Featured Free Episode:</span>
              <span className="text-zinc-200 font-medium truncate max-w-[260px] sm:max-w-md">
                {topHeroStory.title}
              </span>
              <span className="font-mono tabular-nums text-zinc-400">
                · {topHeroStory.duration}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Continue Listening Resume Strip */}
      {continueListeningItems.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] text-amber-300 flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> Continue Listening
            </h2>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {continueListeningItems.map(({ story, progress }) => {
              const active = currentStoryId === story.id && isPlaying;
              return (
                <button
                  key={`resume_${story.id}`}
                  type="button"
                  onClick={() => onTogglePlay(story, true)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-2xl border flex items-center gap-2.5 shrink-0 transition-colors ${
                    active
                      ? 'bg-rose-950/50 border-rose-500 text-rose-200'
                      : 'bg-zinc-900/95 hover:bg-zinc-800 border-amber-500/35 text-zinc-100'
                  }`}
                >
                  {active ? (
                    <Pause className="w-3.5 h-3.5 text-rose-400 fill-current shrink-0" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-amber-400 fill-current shrink-0" />
                  )}
                  <span className="text-xs font-bold truncate max-w-[170px] sm:max-w-[220px]">
                    {story.title}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
                    {formatDurationSeconds(progress.currentTime)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. "Pinapakinggan Ngayong Gabi" Horizontal Highlight Strip */}
      {featuredFreeStories.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-100">
              Pinapakinggan Ngayong Gabi
            </h2>
            <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
              Libreng Preview
            </span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-none">
            {featuredFreeStories.map((story) => {
              const active = currentStoryId === story.id && isPlaying;
              const mood = getStoryMoodLabel(story);
              const dialect = getStoryDialect(story);
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onTogglePlay(story, true)}
                  className={`w-[260px] sm:w-[276px] shrink-0 snap-start p-4 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-3 ${
                    active
                      ? 'bg-rose-950/40 border-rose-500/80 shadow-lg shadow-rose-950/40'
                      : 'bg-zinc-900/90 hover:bg-zinc-900 border-zinc-800 hover:border-rose-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-[11px] font-semibold text-amber-300 truncate">
                      {mood} <span className="text-zinc-600">·</span> {dialect}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                      {story.duration}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-zinc-100 leading-snug line-clamp-2">
                    {story.title}
                  </div>

                  <div className="flex items-center justify-between gap-2 w-full pt-1 border-t border-zinc-800/80">
                    <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                      {story.playsCount.toLocaleString()} plays
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold ${
                        active ? 'text-rose-300' : 'text-amber-400'
                      }`}
                    >
                      {active ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          <span>Playing</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play</span>
                        </>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Mood / Dialect Filter Pills */}
      <section className="space-y-3.5">
        <div className="relative flex items-center">
          <Search className="absolute left-4 w-4 h-4 text-amber-400/80 pointer-events-none" />
          <input
            ref={searchInputRef}
            id="feed-search-input"
            type="text"
            placeholder="Hanapin ang pamagat ng post, creator, caption, o wika..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-11 py-3 bg-[#150a0f] border border-[#3a1d26] rounded-2xl text-zinc-100 placeholder:text-zinc-500 text-sm focus:outline-none focus:border-amber-400 shadow-inner transition-colors"
          />
          {searchTerm.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                searchInputRef.current?.focus();
              }}
              className="absolute right-2 min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-[#26121b] transition-colors"
              aria-label="I-clear ang search"
              title="I-clear ang search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mood & Dialect Filter Pills + Age-Gated 18+ Vault */}
        <div
          role="tablist"
          aria-label="I-filter ayon sa mood o wika"
          className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
        >
          {FILTER_PILLS.map((pill) => {
            const isVault = pill === '18+ Vault';
            const isActive = selectedFilter === pill;
            return (
              <button
                key={pill}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (isVault) {
                    onOpenMatureVault();
                    return;
                  }
                  setSelectedFilter(pill);
                }}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                  isVault
                    ? 'bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-500/40'
                    : isActive
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-md shadow-rose-950/40'
                    : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                }`}
              >
                {pill}
              </button>
            );
          })}
        </div>

        {/* Feed Sort Mode Selector & Copyright-Free Auto-Ambience Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {sortOptions.map((opt) => {
              const Icon = opt.icon;
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortMode(opt.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors shrink-0 ${
                    active
                      ? 'bg-zinc-100 text-zinc-950 shadow'
                      : 'bg-zinc-950 hover:bg-zinc-900 text-zinc-400 border border-zinc-800'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-rose-600' : 'text-zinc-500'}`} />
                  <span>{opt.label}</span>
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
              title="Automatic copyright-free ambient mood soundscape"
            >
              {ambienceEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              )}
              <span>Auto-Ambience: {ambienceEnabled ? 'On' : 'Off'}</span>
            </button>

            {ambienceEnabled && (
              <div className="flex items-center gap-1.5">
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
                <span className="text-[10px] font-mono tabular-nums text-amber-200/80 w-8">
                  {Math.round((ambienceVolume / 0.45) * 100)}%
                </span>
              </div>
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
      </section>

      {/* Matching Public Profiles Search Results (Admin Real Name Strictly Hidden) */}
      {normalizedSearch && matchingProfiles.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-rose-400" /> Mga Nahanap na Profile
            </h2>
            <span className="text-xs text-zinc-500 font-mono tabular-nums">
              {matchingProfiles.length} profiles
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {matchingProfiles.map((profile) => {
              const postCount = stories.filter(
                (s) =>
                  s.creatorId === profile.id ||
                  getPublicCreatorName(s.creatorName, s.creatorId).toLowerCase() ===
                    profile.name.toLowerCase()
              ).length;
              return (
                <button
                  key={`${profile.id}_${profile.name}`}
                  type="button"
                  onClick={() => onOpenCreatorProfile(profile.id, profile.name, profile.avatar)}
                  className="p-3 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-rose-500/40 rounded-2xl flex items-center gap-3 text-left transition-colors"
                >
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover border border-rose-500/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-100 truncate">{profile.name}</div>
                    <div className="text-[11px] text-zinc-400">
                      {profile.isCreator ? 'Creator' : 'Listener'} · {postCount} posts
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {matureMatchCount > 0 && (
        <div className="px-4 py-2.5 bg-rose-950/30 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center justify-between gap-2">
          <span>
            May <strong>{matureMatchCount}</strong> tugmang kwento sa{' '}
            <strong>18+ Vault</strong> para sa "{searchTerm.trim()}".
          </span>
          <button
            type="button"
            onClick={onOpenMatureVault}
            className="text-xs font-bold text-rose-200 underline shrink-0"
          >
            Buksan
          </button>
        </div>
      )}

      {/* 3. Audio Story Feed Cards & Clean Ad Placement After Every 4th Story */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Headphones className="w-5 h-5 text-rose-500 shrink-0" />
            <span>
              {selectedFilter !== 'Lahat'
                ? `${selectedFilter} Stories`
                : sortMode === 'for_you'
                ? 'Rekomendado Para sa Iyo'
                : sortMode === 'trending'
                ? 'Trending Ngayon'
                : sortMode === 'following'
                ? 'Mga Sinusundang Creator'
                : 'Mga Pinakabagong Kwento'}
            </span>
          </h2>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isSyncing}
                className="px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title="I-refresh ang pinakabagong posts"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-rose-400' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
            <span className="text-xs text-zinc-500 font-mono tabular-nums">
              {rankedStories.length} stories
            </span>
          </div>
        </div>

        {rankedStories.length === 0 ? (
          <div className="p-8 sm:p-10 bg-[#150a0f]/80 border border-[#3a1d26] rounded-3xl text-center space-y-3">
            <p className="text-sm sm:text-base font-bold text-zinc-100">
              {normalizedSearch
                ? `Walang tugmang kwento o creator para sa "${searchTerm.trim()}".`
                : sortMode === 'following'
                ? 'Wala ka pang sinusundang creator.'
                : `Walang nahanap na kwento sa "${selectedFilter}".`}
            </p>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              {normalizedSearch
                ? 'Subukan ang ibang pamagat, creator name, caption, o i-clear ang search filter.'
                : sortMode === 'following'
                ? 'Pindutin ang Follow sa paborito mong creator para makita sila dito.'
                : 'Subukan ang ibang mood, dialect, o i-reset ang filter.'}
            </p>
            {(normalizedSearch || selectedFilter !== 'Lahat') && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {normalizedSearch && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="min-h-[40px] px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold rounded-xl transition-colors"
                  >
                    I-clear ang Search
                  </button>
                )}
                {selectedFilter !== 'Lahat' && (
                  <button
                    type="button"
                    onClick={() => setSelectedFilter('Lahat')}
                    className="min-h-[40px] px-4 py-2 bg-[#25121a] hover:bg-[#331824] border border-[#4a2331] text-zinc-200 text-xs font-semibold rounded-xl transition-colors"
                  >
                    Ipakita Lahat
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rankedStories.map((story, index) => {
              // Strictly place native-style labeled ad slots ONLY after every 4th story card, and never for admin sessions
              const showAdAfter = !user.isAdmin && (index + 1) % 4 === 0;
              const adVariant = Math.floor((index + 1) / 4) % 2 === 1 ? 'native' : 'banner';
              return (
                <React.Fragment key={story.id}>
                  <StoryCard
                    story={story}
                    user={user}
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
                    midRollBreak={midRollBreak}
                    onContinueAfterAdBreak={onContinueAfterAdBreak}
                  />
                  {showAdAfter && (
                    <div className="md:col-span-2">
                      <MonetagAdBanner
                        variant={adVariant}
                        title={
                          adVariant === 'native'
                            ? 'Sponsored · KwentongGabi Partner'
                            : 'Partner Offer · KwentongGabi'
                        }
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
