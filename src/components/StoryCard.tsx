import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  Coins,
  Heart,
  Share2,
  Trash2,
  MessageSquare,
  UserPlus,
  UserCheck,
  Lock,
  FileText,
  CheckCircle2,
  Film,
  RotateCcw,
  Moon,
  Music2,
  Volume2,
  VolumeX,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { AudioStory, UserProfile } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';
import {
  formatDurationSeconds,
  getPublicCreatorName,
  getStoryDialect,
  getStoryMoodLabel,
  getStoryTeaser,
  parseDurationToSeconds,
} from '../utils/privacy';
import { buildStoryShareUrl } from '../utils/storage';
import { getAmbientMoodLabel, resolveAmbientMood } from '../utils/ambientAudioEngine';
import { getStoryAdMarkers } from '../utils/adMarkers';
import { MidRollAdBreakCard } from './MidRollAdBreakCard';
import { SLEEP_TIMER_OPTIONS, SleepTimerMode } from './AudioPlayer';

interface StoryCardProps {
  story: AudioStory;
  user: UserProfile;
  isCurrentStory?: boolean;
  isHighlighted?: boolean;
  isPlayingThis: boolean;
  playbackTime?: number;
  playbackDuration?: number;
  playbackError?: string | null;
  savedProgressTime?: number;
  onSeekAudio?: (time: number) => void;
  sleepMode?: SleepTimerMode;
  sleepRemainingSec?: number | null;
  onSelectSleepMode?: (mode: SleepTimerMode) => void;
  ambienceEnabled?: boolean;
  ambienceVolume?: number;
  onToggleAmbience?: () => void;
  onChangeAmbienceVolume?: (vol: number) => void;
  isLiked: boolean;
  isFollowing: boolean;
  commentsCount?: number;
  isMatureTheme?: boolean;
  onTogglePlay: (story: AudioStory, isUnlocked: boolean) => void;
  onStopPlaying?: () => void;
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
  midRollBreak?: {
    storyId: string;
    markerIndex: number;
    totalMarkers: number;
    pausedAtSec: number;
  } | null;
  onContinueAfterAdBreak?: () => void;
}

const EQ_BAR_PATTERNS = [
  0.42, 0.78, 0.56, 0.94, 0.68, 0.85, 0.48, 0.98, 0.64,
  0.82, 0.52, 0.9, 0.72, 0.6, 0.88, 0.46, 0.74, 0.58,
];

export const StoryCard: React.FC<StoryCardProps> = ({
  story,
  user,
  isCurrentStory = false,
  isHighlighted = false,
  isPlayingThis,
  playbackTime = 0,
  playbackDuration = 0,
  playbackError = null,
  savedProgressTime = 0,
  onSeekAudio,
  sleepMode = 'off',
  sleepRemainingSec = null,
  onSelectSleepMode,
  ambienceEnabled = true,
  ambienceVolume = 0.22,
  onToggleAmbience,
  onChangeAmbienceVolume,
  isLiked,
  isFollowing,
  commentsCount = 0,
  isMatureTheme = false,
  onTogglePlay,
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
  midRollBreak = null,
  onContinueAfterAdBreak,
}) => {
  const [showScript, setShowScript] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showSleepOptions, setShowSleepOptions] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    const closeCardOverlays = () => {
      setShowScript(false);
      setConfirmingDelete(false);
      setShowSleepOptions(false);
      setShowShareMenu(false);
    };
    window.addEventListener('kwentonggabi:close-overlays', closeCardOverlays);
    return () => window.removeEventListener('kwentonggabi:close-overlays', closeCardOverlays);
  }, []);

  const notifyOverlayOpened = (opened: boolean, kind: string) => {
    if (!opened) return;
    try {
      window.dispatchEvent(new CustomEvent('kwentonggabi:push-guard', { detail: { kind } }));
    } catch {
      // Ignore event dispatch error
    }
  };

  const isUnlocked =
    user.isAdmin ||
    story.creditPrice === 0 ||
    story.isEpisodeOne ||
    user.unlockedStoryIds.includes(story.id);

  const isFreeEpisode = story.creditPrice === 0 || Boolean(story.isEpisodeOne);
  const canDelete = user.isAdmin || story.creatorId === user.id;

  const publicCreatorName = getPublicCreatorName(story.creatorName, story.creatorId);
  const moodLabel = isMatureTheme ? '18+ Vault' : getStoryMoodLabel(story);
  const dialectLabel = getStoryDialect(story);
  const teaserText = getStoryTeaser(story.script);
  const ambientProfile = resolveAmbientMood(story);
  const ambientMoodLabel = getAmbientMoodLabel(ambientProfile);

  const fallbackSeconds = parseDurationToSeconds(story.duration) || 180;
  const effectiveDuration =
    isCurrentStory && playbackDuration > 0 ? playbackDuration : fallbackSeconds;
  const effectiveTime = isCurrentStory
    ? Math.min(Math.max(0, playbackTime), effectiveDuration)
    : savedProgressTime > 5 && savedProgressTime < effectiveDuration - 5
    ? savedProgressTime
    : 0;
  const hasResumeProgress =
    !isCurrentStory && savedProgressTime > 5 && savedProgressTime < effectiveDuration - 5;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (effectiveTime / effectiveDuration) * 100) : 0;
  const adMarkers = getStoryAdMarkers(story, effectiveDuration, user.isAdmin);
  const isAdBreakHere = Boolean(
    isCurrentStory && midRollBreak && midRollBreak.storyId === story.id
  );

  const sleepBadgeText =
    sleepMode === 'end'
      ? 'End'
      : sleepRemainingSec !== null
      ? formatDurationSeconds(sleepRemainingSec)
      : 'Off';

  const shareUrl = buildStoryShareUrl(story.id);
  const fbSharerUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <article
      data-story-id={story.id}
      className={`group p-4 sm:p-5 bg-gradient-to-br from-[#1b0b12] via-[#130a0e] to-[#0a080c] border ${
        isPlayingThis
          ? 'border-amber-400/80 shadow-2xl shadow-rose-950/50'
          : isHighlighted
          ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-2xl shadow-amber-950/40'
          : isCurrentStory
          ? 'border-rose-500/65 shadow-xl shadow-rose-950/30'
          : 'border-[#3a1d26] hover:border-amber-500/45'
      } rounded-3xl transition-colors flex flex-col justify-between gap-4 relative`}
    >
      {/* Delete Action strictly for Post Owner or Admin */}
      {canDelete && (
        <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-1.5">
          {confirmingDelete ? (
            <div className="flex items-center gap-1 bg-zinc-950/95 border border-rose-500/50 rounded-xl p-1 shadow-xl">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteStory(story.id);
                  setConfirmingDelete(false);
                }}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[11px] font-bold transition-colors"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmingDelete(false);
                }}
                className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[11px] font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmingDelete(true);
              }}
              className="p-2 bg-[#14090e]/90 hover:bg-rose-600 text-zinc-300 hover:text-white rounded-xl transition-colors border border-[#3a1d26]"
              title="Tanggalin ang Post na ito"
              aria-label="Tanggalin ang Post"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400 hover:text-white" />
            </button>
          )}
        </div>
      )}

      {/* Midnight Radio Card Header */}
      <div className={`flex items-center justify-between gap-2 ${canDelete ? 'pr-10' : ''}`}>
        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-amber-400/95 truncate">
          Kwentong Gabi · Midnight Radio
        </span>
        <span className="text-[10px] font-mono tabular-nums text-zinc-400 shrink-0">
          {story.playsCount.toLocaleString()} plays
        </span>
      </div>

      {/* Main Horizontal Midnight Radio Artwork + Metadata */}
      <div className="flex items-start gap-3.5 sm:gap-4">
        {/* Left: Rounded Square Cover Thumbnail */}
        <button
          type="button"
          onClick={() => onTogglePlay(story, isUnlocked)}
          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-amber-500/30 bg-[#12080d] shrink-0 group/cover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 shadow-lg shadow-black/60"
          aria-label={
            isPlayingThis
              ? `I-pause ang ${story.title}`
              : isUnlocked
              ? `Pakinggan ang ${story.title}`
              : `I-unlock ang ${story.title}`
          }
        >
          {!coverFailed ? (
            <img
              src={story.coverImageUrl || defaultStoryCover}
              alt={story.title}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover/cover:scale-105"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-rose-950 via-[#1a0b12] to-amber-950/60 flex items-center justify-center">
              <Music2 className="w-7 h-7 text-amber-400/80" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent flex items-end justify-end p-1.5">
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center shadow-md transition-transform group-hover/cover:scale-105 ${
                isPlayingThis
                  ? 'bg-rose-600 text-white'
                  : isUnlocked
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900/90 text-amber-300 border border-amber-500/40'
              }`}
            >
              {isPlayingThis ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : isUnlocked ? (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
            </span>
          </div>
        </button>

        {/* Right: Category + Dialect Pill, Title, Narrator & Excerpt */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-950/90 border border-rose-500/40 text-rose-200 text-[10px] font-bold uppercase tracking-wider">
              {moodLabel} · {dialectLabel}
            </span>
          </div>

          <h3 className="font-display text-base sm:text-[18px] font-bold text-zinc-50 group-hover:text-amber-100 transition-colors leading-snug line-clamp-2">
            {story.title}
          </h3>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                onOpenCreatorProfile(story.creatorId, publicCreatorName, story.creatorAvatar)
              }
              className="inline-flex items-center gap-1.5 text-left group/avatar min-w-0"
            >
              <img
                src={story.creatorAvatar}
                alt={publicCreatorName}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover border border-amber-500/35 shrink-0"
              />
              <span className="text-[11px] text-amber-300/95 group-hover/avatar:text-amber-200 font-semibold truncate">
                Narrated by {publicCreatorName}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFollow(story.creatorId)}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-colors shrink-0 ${
                isFollowing
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#211017] hover:bg-[#2d1620] text-zinc-300 border border-[#3e202b]'
              }`}
            >
              {isFollowing ? <UserCheck className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
              <span>{isFollowing ? 'Following' : 'Follow'}</span>
            </button>
          </div>

          <p className="text-xs text-zinc-300/80 leading-relaxed line-clamp-2">{teaserText}</p>
        </div>
      </div>

      {/* Integrated Inline Player, Live Equalizer Bars & Progress Track (No Mini-Player) */}
      <div className="rounded-2xl border border-[#321a22] bg-[#0b070a]/95 p-3 space-y-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onTogglePlay(story, isUnlocked)}
            className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-transform active:scale-95 shrink-0 shadow-lg ${
              isPlayingThis
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/80'
                : isUnlocked
                ? 'bg-gradient-to-tr from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white shadow-rose-950/60'
                : 'bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-amber-500/40'
            }`}
            aria-label={
              isPlayingThis
                ? `I-pause ang ${story.title}`
                : isUnlocked
                ? `Pakinggan ang ${story.title}`
                : `I-unlock ang ${story.title}`
            }
          >
            {isPlayingThis ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : isUnlocked ? (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
          </button>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span
                className={`font-semibold truncate ${
                  isCurrentStory && playbackError
                    ? 'text-rose-400'
                    : isPlayingThis
                    ? 'text-amber-300'
                    : isUnlocked
                    ? 'text-zinc-200'
                    : 'text-amber-300'
                }`}
              >
                {isCurrentStory && playbackError ? (
                  playbackError
                ) : isAdBreakHere ? (
                  'Ad Break · Babalik pagkatapos ng countdown'
                ) : isPlayingThis ? (
                  `On Air · ${ambienceEnabled ? ambientMoodLabel : 'Voice Only'}`
                ) : isCurrentStory ? (
                  'Naka-pause'
                ) : hasResumeProgress && isUnlocked ? (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <RotateCcw className="w-3 h-3 shrink-0" />
                    Continue Listening · {formatDurationSeconds(savedProgressTime)}
                  </span>
                ) : isFreeEpisode ? (
                  'Libreng Episode 1'
                ) : isUnlocked ? (
                  'Handa nang pakinggan'
                ) : (
                  `Naka-lock · ${story.creditPrice} Cr (₱${story.creditPrice}.00)`
                )}
              </span>

              <span className="font-mono tabular-nums text-[10px] text-amber-200/80 shrink-0">
                {formatDurationSeconds(effectiveTime)} /{' '}
                {isCurrentStory && playbackDuration > 0
                  ? formatDurationSeconds(playbackDuration)
                  : story.duration}
              </span>
            </div>

            {/* Live Equalizer Bars + Interactive Scrubber */}
            <div className="flex items-end gap-[3px] h-5 pt-0.5" aria-hidden="true">
              {EQ_BAR_PATTERNS.map((peak, idx) => (
                <span
                  key={idx}
                  className={`flex-1 rounded-full ${
                    isPlayingThis
                      ? 'kg-eq-active bg-gradient-to-t from-rose-500 to-amber-300'
                      : 'bg-[#2c1920]'
                  }`}
                  style={{
                    height: isPlayingThis ? `${Math.round(peak * 100)}%` : `${Math.round(peak * 40)}%`,
                    animationDelay: isPlayingThis ? `${(idx % 6) * 0.11}s` : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Clean Progress Bar with YouTube-Style Ad Markers & Seek Support */}
        <div className="relative flex items-center pt-0.5">
          <div className="relative w-full h-1.5 bg-[#25151c] rounded-full overflow-hidden pointer-events-none">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-rose-400 to-amber-400 transition-[width] duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {adMarkers.map((marker) => {
            const passed = effectiveTime >= marker.timeSec;
            return (
              <span
                key={`ad_marker_${marker.index}`}
                aria-hidden="true"
                title={`Scheduled Ad Break · ${formatDurationSeconds(marker.timeSec)}`}
                style={{ left: `${marker.ratio * 100}%` }}
                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-2.5 rounded-[2px] pointer-events-none transition-colors ${
                  passed
                    ? 'bg-amber-300/45'
                    : 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.85)]'
                }`}
              />
            );
          })}
          <input
            type="range"
            aria-label={`Progress ng ${story.title}`}
            min={0}
            max={effectiveDuration}
            step={0.5}
            value={effectiveTime}
            disabled={isAdBreakHere}
            onChange={(e) => {
              if (isAdBreakHere) return;
              const nextTime = Number(e.target.value);
              if (!isCurrentStory) {
                onTogglePlay(story, isUnlocked);
                return;
              }
              onSeekAudio?.(nextTime);
            }}
            className="absolute inset-0 w-full h-5 -top-1.5 opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />
        </div>

        {/* Inline YouTube-Style Mid-Roll Ad Break Panel */}
        {isAdBreakHere && midRollBreak && onContinueAfterAdBreak && (
          <MidRollAdBreakCard
            story={story}
            markerIndex={midRollBreak.markerIndex}
            totalMarkers={midRollBreak.totalMarkers}
            pausedAtSec={midRollBreak.pausedAtSec}
            onContinueListening={onContinueAfterAdBreak}
          />
        )}

        {/* Active Card Integrated Midnight Controls (Auto-Ambience + Sleep Timer) */}
        {isCurrentStory && (
          <div className="pt-2 border-t border-[#2c1720] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => onToggleAmbience?.()}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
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

                {ambienceEnabled && onChangeAmbienceVolume && (
                  <input
                    type="range"
                    aria-label="Ambience volume"
                    min={0.05}
                    max={0.45}
                    step={0.01}
                    value={ambienceVolume}
                    onChange={(e) => onChangeAmbienceVolume(Number(e.target.value))}
                    className="w-16 sm:w-20 accent-amber-400 cursor-pointer"
                    title={`Background ambience: ${Math.round((ambienceVolume / 0.45) * 100)}%`}
                  />
                )}
              </div>

              {onSelectSleepMode && (
                <button
                  type="button"
                  onClick={() =>
                    setShowSleepOptions((prev) => {
                      const next = !prev;
                      notifyOverlayOpened(next, 'card_sleep');
                      return next;
                    })
                  }
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold inline-flex items-center gap-1 transition-colors shrink-0 ${
                    sleepMode !== 'off'
                      ? 'bg-rose-600/25 text-amber-200 border border-rose-500/45'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800'
                  }`}
                >
                  <Moon className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>Sleep: {sleepBadgeText}</span>
                </button>
              )}
            </div>

            {showSleepOptions && onSelectSleepMode && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {SLEEP_TIMER_OPTIONS.map((opt) => {
                  const active = sleepMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onSelectSleepMode(opt.id);
                        setShowSleepOptions(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-[#1a0d13] hover:bg-[#28131d] text-zinc-300 border border-[#3a1d26]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Expandable Full Script / Timestamps */}
      {showScript && (
        <div className="p-3 bg-[#0a0709] border border-[#321a22] rounded-xl text-xs text-zinc-300 font-mono leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
          {story.script || 'Walang nakalagay na script para sa kwentong ito.'}
        </div>
      )}

      {/* Bottom Action & Unlock Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-[#321a22]">
        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <button
            type="button"
            onClick={() => onToggleLike(story.id)}
            className={`min-h-[36px] flex items-center gap-1 transition-colors ${
              isLiked ? 'text-rose-400 font-bold' : 'hover:text-rose-400'
            }`}
            aria-label="I-like"
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current text-rose-500' : ''}`} />
            <span className="tabular-nums">{story.likesCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(story)}
            className="min-h-[36px] flex items-center gap-1 hover:text-zinc-200 transition-colors"
            title="Comments"
            aria-label="Comments"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="tabular-nums">{commentsCount}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setShowShareMenu((prev) => {
                  const next = !prev;
                  notifyOverlayOpened(next, 'card_share');
                  return next;
                })
              }
              className={`min-h-[36px] flex items-center gap-1 transition-colors ${
                showShareMenu ? 'text-amber-300 font-semibold' : 'hover:text-rose-400'
              }`}
              title="I-share ang kwento"
              aria-label="Share"
              aria-expanded={showShareMenu}
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {showShareMenu && (
              <div
                role="menu"
                className="absolute bottom-full left-0 mb-2 z-30 w-56 p-2 bg-[#14090e] border border-amber-500/40 rounded-2xl shadow-2xl shadow-black/90 space-y-1"
              >
                <a
                  href={fbSharerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowShareMenu(false)}
                  className="w-full px-3 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/40 text-blue-200 text-xs font-bold flex items-center justify-between gap-2 transition-colors"
                >
                  <span>Share to Facebook Page</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="w-full px-3 py-2 rounded-xl bg-[#1f0f16] hover:bg-[#2d1620] text-zinc-200 text-xs font-semibold flex items-center justify-between gap-2 transition-colors"
                >
                  <span>{copiedLink ? 'Link Copied!' : 'Copy Link'}</span>
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowShareMenu(false);
                    onOpenShare(story);
                  }}
                  className="w-full px-3 py-1.5 rounded-xl hover:bg-[#1f0f16] text-zinc-400 hover:text-zinc-200 text-[11px] font-medium text-left transition-colors"
                >
                  Iba pang Share Options...
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setShowScript((prev) => {
                const next = !prev;
                notifyOverlayOpened(next, 'card_script');
                return next;
              })
            }
            className={`min-h-[36px] flex items-center gap-1 transition-colors ${
              showScript ? 'text-amber-400 font-semibold' : 'hover:text-zinc-200'
            }`}
            title="Basahin ang Script"
            aria-label="Basahin ang Script"
          >
            <FileText className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.isAdmin && onDownloadVideo && (
            <button
              type="button"
              onClick={() => onDownloadVideo(story)}
              disabled={exportingStoryId !== null}
              className="min-h-[36px] px-2.5 py-1.5 bg-[#201017] hover:bg-[#2c1620] disabled:opacity-50 border border-amber-500/35 text-amber-200 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
              title="I-download bilang YouTube-ready video (Admin Only)"
            >
              <Film className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {exportingStoryId === story.id ? 'Exporting...' : 'Download Video'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenTip(story)}
            className="min-h-[36px] px-3 py-1.5 bg-amber-500/15 border border-amber-500/35 hover:bg-amber-500/25 text-amber-300 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Tip</span>
          </button>

          {!isUnlocked ? (
            <button
              type="button"
              onClick={() => onUnlockStory(story)}
              className="min-h-[36px] px-3 py-1.5 bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md"
              title="1 Credit = ₱1.00"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">
                {story.creditPrice} Cr (₱{story.creditPrice}.00)
              </span>
            </button>
          ) : (
            <span className="min-h-[36px] px-2.5 py-1.5 text-emerald-400 text-xs font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isFreeEpisode ? 'Free' : 'Unlocked'}</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
