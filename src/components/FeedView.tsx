import React, { useState, useMemo } from 'react';
import { Search, Headphones, Radio, Sparkles, Flame, Users, Clock, RefreshCw } from 'lucide-react';
import { AudioStory, Category, AdBanner, UserProfile, FeedSortMode, UserAlgorithmProfile } from '../types';
import { StoryCard } from './StoryCard';
import { MonetagAdBanner } from './MonetagAdBanner';
import { rankStories } from '../utils/algorithm';

interface FeedViewProps {
  stories: AudioStory[];
  usersList: UserProfile[];
  user: UserProfile;
  currentStoryId: string | null;
  isPlaying: boolean;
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
  adBanners: AdBanner[];
  onRefresh?: () => void;
  isSyncing?: boolean;
}

export const FeedView: React.FC<FeedViewProps> = ({
  stories,
  usersList,
  user,
  currentStoryId,
  isPlaying,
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
  adBanners,
  onRefresh,
  isSyncing = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const [sortMode, setSortMode] = useState<FeedSortMode>('for_you');

  const categories: Category[] = ['All', 'Confessions', 'Horror', 'Romance', 'Podcasts'];

  const sortOptions: { id: FeedSortMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'for_you', label: 'For You', icon: Sparkles },
    { id: 'trending', label: 'Trending', icon: Flame },
    { id: 'following', label: 'Following', icon: Users },
    { id: 'latest', label: 'Pinakabago', icon: Clock },
  ];

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const matchingProfiles = useMemo(() => {
    if (!normalizedSearch) return [];

    const profileMap = new Map<string, { id: string; name: string; avatar: string; isCreator: boolean; isAdmin: boolean }>();

    const addProfile = (p: { id: string; name: string; avatar: string; isCreator: boolean; isAdmin: boolean }) => {
      const key = p.name.trim().toLowerCase();
      if (!key) return;
      const existing = profileMap.get(key);
      if (!existing || p.isCreator || p.isAdmin) {
        profileMap.set(key, p);
      }
    };

    usersList.forEach((u) => {
      addProfile({
        id: u.id,
        name: u.name,
        avatar: u.avatar,
        isCreator: u.isCreator,
        isAdmin: u.isAdmin,
      });
    });

    stories.forEach((s) => {
      addProfile({
        id: s.creatorId,
        name: s.creatorName,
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
    return stories.filter(
      (s) =>
        s.isMature &&
        (s.title.toLowerCase().includes(normalizedSearch) ||
          s.creatorName.toLowerCase().includes(normalizedSearch))
    ).length;
  }, [normalizedSearch, stories]);

  const rankedStories = useMemo(() => {
    const filtered = stories.filter((story) => {
      if (story.isMature) return false;

      const matchesSearch =
        !normalizedSearch ||
        story.title.toLowerCase().includes(normalizedSearch) ||
        story.creatorName.toLowerCase().includes(normalizedSearch) ||
        story.category.toLowerCase().includes(normalizedSearch);
      const matchesCat = selectedCategory === 'All' || story.category === selectedCategory;
      return matchesSearch && matchesCat;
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
    selectedCategory,
    sortMode,
    followedCreatorIds,
    likedStoryIds,
    commentsCountByStory,
    algorithmProfile,
  ]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24 space-y-8 animate-fade-in">
      {/* Hero Header */}
      <div className="relative overflow-hidden p-6 md:p-8 bg-gradient-to-r from-rose-950/60 via-purple-950/40 to-zinc-900 border border-rose-500/20 rounded-3xl shadow-2xl">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-500/10 border border-rose-500/30 rounded-full text-rose-400 text-xs font-semibold">
            <Radio className="w-3.5 h-3.5 animate-pulse" /> Pinoy Late-Night Audio Stories & Confessions
          </div>
          <h1 className="text-2xl md:text-4xl font-black text-zinc-100 tracking-tight">
            Kwentong <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-amber-400">Gabi</span>
          </h1>
          <p className="text-xs md:text-sm text-zinc-400 max-w-lg leading-relaxed">
            Makinig sa mga nakakikilabot na kababalaghan, madamdaming confessions, at lihim na pag-ibig sa hatinggabi. Libre ang Episode 1 para sa lahat!
          </p>
        </div>
      </div>

      {/* Search Bar & Category Chips */}
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Hanapin ang pamagat, creator, o bagong profile..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-zinc-900/90 border border-zinc-800 rounded-2xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500 shadow-inner"
          />
        </div>

        {/* Categories */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-lg shadow-rose-950/50'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 border border-zinc-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Feed Algorithm Mode Selector */}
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
                    ? 'bg-zinc-100 text-zinc-950 shadow'
                    : 'bg-zinc-950 hover:bg-zinc-900 text-zinc-400 border border-zinc-800'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-rose-600' : 'text-zinc-500'}`} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ad Banner Slot */}
      {adBanners.length > 0 && (
        <div className={`p-4 sm:p-5 rounded-2xl border bg-gradient-to-r ${adBanners[0].bgColor} flex items-center justify-between gap-3 shadow-xl`}>
          <div className="space-y-1 min-w-0">
            <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">Ad • Sponsored</span>
            <h3 className="text-sm md:text-base font-bold text-zinc-100 truncate">{adBanners[0].title}</h3>
            <p className="text-xs text-zinc-400 line-clamp-2">{adBanners[0].subtitle}</p>
          </div>
          <a
            href={adBanners[0].url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs rounded-xl shadow transition-colors shrink-0"
          >
            {adBanners[0].ctaText}
          </a>
        </div>
      )}

      {/* Matching Profiles Search Results */}
      {normalizedSearch && matchingProfiles.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-rose-400" /> Mga Nahanap na Profile
            </h2>
            <span className="text-xs text-zinc-500 font-mono">{matchingProfiles.length} profiles</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {matchingProfiles.map((profile) => {
              const postCount = stories.filter(
                (s) =>
                  s.creatorId === profile.id ||
                  s.creatorName.toLowerCase() === profile.name.toLowerCase()
              ).length;
              return (
                <button
                  key={`${profile.id}_${profile.name}`}
                  onClick={() => onOpenCreatorProfile(profile.id, profile.name, profile.avatar)}
                  className="p-3 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-rose-500/40 rounded-2xl flex items-center gap-3 text-left transition-all"
                >
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    className="w-10 h-10 rounded-xl object-cover border border-rose-500/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-100 truncate">
                      {profile.name} {profile.isAdmin ? '👑' : ''}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {profile.isAdmin ? 'Owner' : profile.isCreator ? 'Creator' : 'Listener'} • {postCount} posts
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {matureMatchCount > 0 && (
        <div className="px-4 py-2.5 bg-rose-950/30 border border-rose-500/30 rounded-xl text-xs text-rose-300">
          May <strong>{matureMatchCount}</strong> tugmang kwento sa <strong>18+ Vault</strong> tab para sa "{searchTerm.trim()}".
        </div>
      )}

      {/* Stories Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
            <Headphones className="w-5 h-5 text-rose-500" />
            {sortMode === 'for_you'
              ? 'Rekomendado Para sa Iyo'
              : sortMode === 'trending'
              ? 'Trending Ngayon'
              : sortMode === 'following'
              ? 'Mga Sinusundang Creator'
              : 'Mga Pinakabagong Kwento'}
          </h2>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isSyncing}
                className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title="I-refresh ang pinakabagong posts"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-rose-400' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
            <span className="text-xs text-zinc-500 font-mono">{rankedStories.length} stories</span>
          </div>
        </div>

        {rankedStories.length === 0 ? (
          <div className="p-10 bg-zinc-900/60 border border-zinc-800 rounded-2xl text-center space-y-2">
            <p className="text-sm font-semibold text-zinc-300">
              {sortMode === 'following'
                ? 'Wala ka pang sinusundang creator.'
                : 'Walang nahanap na kwento.'}
            </p>
            <p className="text-xs text-zinc-500">
              {sortMode === 'following'
                ? 'Pindutin ang Follow sa paborito mong creator sa For You feed para makita sila dito.'
                : 'Subukan ibahin ang category o search keyword.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rankedStories.map((story, index) => {
              const showAdAfter = index === 1 || (index > 1 && (index - 1) % 4 === 0);
              const adVariant = Math.floor(index / 4) % 2 === 0 ? 'banner' : 'native';
              return (
                <React.Fragment key={story.id}>
                  <StoryCard
                    story={story}
                    user={user}
                    isPlayingThis={currentStoryId === story.id && isPlaying}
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
                  />
                  {showAdAfter && (
                    <div className="md:col-span-2">
                      <MonetagAdBanner
                        variant={adVariant}
                        title={
                          adVariant === 'banner'
                            ? 'Sponsored • KwentongGabi Partner'
                            : 'Recommended Offer • KwentongGabi'
                        }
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
