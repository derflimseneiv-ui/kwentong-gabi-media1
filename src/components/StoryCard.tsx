import React, { useRef, useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Coins,
  Headphones,
  Heart,
  Share2,
  Trash2,
  MessageSquare,
  UserPlus,
  UserCheck,
  Lock,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { AudioStory, UserProfile } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';

interface StoryCardProps {
  story: AudioStory;
  user: UserProfile;
  isPlayingThis: boolean;
  isLiked: boolean;
  isFollowing: boolean;
  commentsCount?: number;
  isMatureTheme?: boolean;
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

export const StoryCard: React.FC<StoryCardProps> = ({
  story,
  user,
  isPlayingThis,
  isLiked,
  isFollowing,
  commentsCount = 0,
  isMatureTheme = false,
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
  const cardRef = useRef<HTMLDivElement | null>(null);
  const wasVisibleRef = useRef<boolean>(false);
  const [showScript, setShowScript] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Auto Off on Scroll: Only pause if this playing card was visible and then scrolled out of view
  // (Prevents Auto Next from being immediately stopped when the next story is off-screen)
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          wasVisibleRef.current = true;
        } else if (wasVisibleRef.current && isPlayingThis) {
          wasVisibleRef.current = false;
          onStopPlaying();
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isPlayingThis, onStopPlaying]);

  const isUnlocked =
    user.isAdmin ||
    story.creditPrice === 0 ||
    story.isEpisodeOne ||
    user.unlockedStoryIds.includes(story.id);

  // Only the post owner (exact creatorId match) or Admin can delete
  const canDelete = user.isAdmin || story.creatorId === user.id;

  return (
    <div
      ref={cardRef}
      className={`group p-5 bg-zinc-900/90 border ${
        isPlayingThis
          ? 'border-rose-500 shadow-2xl shadow-rose-950/40'
          : isMatureTheme
          ? 'border-rose-950 hover:border-rose-500/50'
          : 'border-zinc-800 hover:border-rose-500/40'
      } rounded-2xl transition-all shadow-lg flex flex-col justify-between relative`}
    >
      {/* Delete Button strictly for Post Owner or Admin */}
      {canDelete && (
        <div className="absolute top-4 right-4 z-20 flex items-center gap-1.5">
          {confirmingDelete ? (
            <div className="flex items-center gap-1 bg-zinc-950/95 border border-rose-500/50 rounded-xl p-1 shadow-xl">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteStory(story.id);
                  setConfirmingDelete(false);
                }}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[10px] font-bold transition-colors"
              >
                Delete
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(false);
                }}
                className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[10px] font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setConfirmingDelete(true);
              }}
              className="p-2 bg-zinc-950/90 hover:bg-rose-600 text-zinc-300 hover:text-white rounded-xl transition-colors shadow-lg border border-zinc-800"
              title="Tanggalin ang Post na ito"
            >
              <Trash2 className="w-4 h-4 text-rose-400 hover:text-white" />
            </button>
          )}
        </div>
      )}

      {/* Top Info */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pr-10">
          <span
            className={`px-2.5 py-1 border rounded-full text-[10px] font-semibold tracking-wide ${
              isMatureTheme
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-bold'
                : 'bg-zinc-950 border-zinc-800 text-rose-400'
            }`}
          >
            {isMatureTheme ? '18+ Mature' : story.category}
          </span>
          <span className="text-xs text-zinc-400 font-mono flex items-center gap-2">
            <span>{story.playsCount} plays</span>
            <span className="flex items-center gap-1">
              <Headphones className="w-3.5 h-3.5 text-zinc-500" /> {story.duration}
            </span>
          </span>
        </div>

        <h3 className="text-base font-bold text-zinc-100 group-hover:text-rose-300 transition-colors line-clamp-2">
          {story.title}
        </h3>

        {/* Creator Info & Follow */}
        <div className="flex items-center justify-between pt-1">
          <div
            onClick={() => onOpenCreatorProfile(story.creatorId, story.creatorName, story.creatorAvatar)}
            className="flex items-center gap-2.5 cursor-pointer group/avatar w-fit"
          >
            <img
              src={story.creatorAvatar}
              alt={story.creatorName}
              className="w-7 h-7 rounded-full object-cover border border-rose-500/30 group-hover/avatar:scale-110 transition-transform"
            />
            <span className="text-xs text-zinc-400 group-hover/avatar:text-rose-300 font-medium">
              {story.creatorName}
            </span>
          </div>

          <button
            onClick={() => onToggleFollow(story.creatorId)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
              isFollowing
                ? 'bg-rose-600 text-white'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700'
            }`}
          >
            {isFollowing ? <UserCheck className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
            {isFollowing ? 'Following' : 'Follow'}
          </button>
        </div>
      </div>

      {/* CENTER PLAY BUTTON IN THE MIDDLE OF THE POST */}
      <div className="my-5 py-6 px-4 bg-zinc-950/90 border border-zinc-800/90 rounded-2xl flex flex-col items-center justify-center gap-2.5 relative overflow-hidden min-h-[170px]">
        <img
          src={story.coverImageUrl || defaultStoryCover}
          alt={story.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/70 pointer-events-none" />

        {isPlayingThis && (
          <div className="absolute inset-0 bg-gradient-to-r from-rose-600/15 via-amber-500/15 to-rose-600/15 animate-pulse pointer-events-none" />
        )}

        <button
          onClick={() => onTogglePlay(story, isUnlocked)}
          className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center transition-all shadow-xl ${
            isPlayingThis
              ? 'bg-rose-600 hover:bg-rose-500 text-white scale-105 shadow-rose-900/60'
              : isUnlocked
              ? 'bg-gradient-to-tr from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white hover:scale-105 shadow-rose-950/60'
              : 'bg-zinc-800/90 hover:bg-zinc-700 text-amber-400 border border-amber-500/40'
          }`}
          title={isPlayingThis ? 'I-pause' : isUnlocked ? 'I-play ang Kwento' : 'I-unlock para mapakinggan'}
        >
          {isPlayingThis ? (
            <Pause className="w-6 h-6 fill-current" />
          ) : isUnlocked ? (
            <Play className="w-6 h-6 fill-current ml-0.5" />
          ) : (
            <Lock className="w-5 h-5" />
          )}
        </button>

        <div className="relative z-10 text-[11px] font-medium text-zinc-200 drop-shadow">
          {isPlayingThis ? (
            <span className="text-rose-300 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              Nagpe-play...
            </span>
          ) : isUnlocked ? (
            <span>Pindutin upang pakinggan</span>
          ) : (
            <span className="text-amber-300">Naka-lock • {story.creditPrice} Credits</span>
          )}
        </div>
      </div>

      {/* Expandable Script / Teaser */}
      {showScript && (
        <div className="mb-4 p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-300 font-mono leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
          {story.script || 'Walang nakalagay na script para sa kwentong ito.'}
        </div>
      )}

      {/* Bottom Action Row: Like, Comments, Share, Script + Tip & Unlock side by side */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-800/80">
        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <button
            onClick={() => onToggleLike(story.id)}
            className={`flex items-center gap-1 transition-colors ${
              isLiked ? 'text-rose-500 font-bold' : 'hover:text-rose-400'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current text-rose-500' : ''}`} />
            <span>{story.likesCount}</span>
          </button>

          <button
            onClick={() => onOpenComments(story)}
            className="flex items-center gap-1 hover:text-zinc-200 transition-colors"
            title="Comments"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{commentsCount}</span>
          </button>

          <button
            onClick={() => onOpenShare(story)}
            className="flex items-center gap-1 hover:text-rose-400 transition-colors"
            title="Share Story"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowScript(!showScript)}
            className={`flex items-center gap-1 transition-colors ${
              showScript ? 'text-amber-400 font-semibold' : 'hover:text-zinc-200'
            }`}
            title="Basahin ang Script"
          >
            <FileText className="w-4 h-4" />
          </button>
        </div>

        {/* Tip button right next to Unlock button */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenTip(story)}
            className="px-3 py-2 bg-amber-500/20 border border-amber-500/40 hover:bg-amber-500/30 text-amber-300 rounded-xl text-xs font-semibold flex items-center gap-1 shadow-sm transition-all"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Tip</span>
          </button>

          {!isUnlocked ? (
            <button
              onClick={() => onUnlockStory(story)}
              className="px-3.5 py-2 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md"
            >
              <Lock className="w-3.5 h-3.5" /> Unlock ({story.creditPrice} Cr)
            </button>
          ) : (
            <span className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-xs font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {story.creditPrice === 0 || story.isEpisodeOne ? 'Free' : 'Unlocked'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
