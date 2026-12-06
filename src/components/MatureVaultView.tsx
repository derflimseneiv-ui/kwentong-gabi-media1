import React, { useState, useMemo } from 'react';
import { ShieldAlert, Flame, CheckCircle2, Sparkles, Users, Clock, Search } from 'lucide-react';
import { AudioStory, UserProfile, FeedSortMode, UserAlgorithmProfile } from '../types';
import { StoryCard } from './StoryCard';
import { MonetagAdBanner } from './MonetagAdBanner';
import { rankStories } from '../utils/algorithm';

interface MatureVaultViewProps {
  stories: AudioStory[];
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
}

export const MatureVaultView: React.FC<MatureVaultViewProps> = ({
  stories,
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
}) => {
  const [isAgeVerified, setIsAgeVerified] = useState(false);
  const [sortMode, setSortMode] = useState<FeedSortMode>('for_you');
  const [searchTerm, setSearchTerm] = useState('');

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
      return s.title.toLowerCase().includes(q) || s.creatorName.toLowerCase().includes(q);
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
            <Flame className="w-3.5 h-3.5" /> 18+ Age-Gated Mature Vault
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-zinc-100">Bawal sa Bata • Mature Audio Vault</h2>
          <p className="text-xs md:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            Ang seksyong ito ay naglalaman ng mga sensitibong kwento, maiinit na voice confessions, at mature adult audio stories. Kinakailangan na ikaw ay labing-walong (18) taong gulang pataas.
          </p>
        </div>

        <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md mx-auto space-y-4 text-left">
          <div className="text-xs text-zinc-300 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-rose-500" /> Kumpirmahin na ikaw ay 18+ na.
          </div>
          <button
            onClick={() => setIsAgeVerified(true)}
            className="w-full py-3.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-sm rounded-xl shadow-xl shadow-rose-950/60 transition-all flex items-center justify-center gap-2"
          >
            Oo, 18+ Na Ako (Pumasok sa Vault)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-24 space-y-8 animate-fade-in">
      {/* Vault Header */}
      <div className="p-6 md:p-8 bg-gradient-to-r from-rose-950/80 via-zinc-900 to-zinc-950 border border-rose-500/30 rounded-3xl shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-rose-500/20 border border-rose-500/40 rounded-full text-rose-300 text-xs font-bold">
            <Flame className="w-3.5 h-3.5" /> 18+ Verified Vault Access
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-zinc-100">Mature Voice Confessions & Late-Night Vault</h1>
          <p className="text-xs md:text-sm text-zinc-400">
            Eksklusibong koleksyon ng mga matatapang at maiinit na kwento mula sa mga tagapakinig ng KwentongGabi.
          </p>
        </div>
      </div>

      {/* Search & Algorithm Sort Mode Selector */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-zinc-400" />
          <input
            type="text"
            placeholder="Hanapin sa 18+ Vault (pamagat o creator)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-zinc-900/90 border border-zinc-800 rounded-2xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500 shadow-inner"
          />
        </div>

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
      </div>

      {/* Mature Stories Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
            <Flame className="w-5 h-5 text-rose-500" /> Mga Kwento sa Vault
          </h2>
          <span className="text-xs text-rose-400 font-mono">{rankedMatureStories.length} mature stories</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rankedMatureStories.map((story, index) => {
            const showAdAfter = index === 1 || (index > 1 && (index - 1) % 4 === 0);
            return (
              <React.Fragment key={story.id}>
                <StoryCard
                  story={story}
                  user={user}
                  isMatureTheme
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
                      variant="native"
                      title="Sponsored • Late-Night Partner"
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
