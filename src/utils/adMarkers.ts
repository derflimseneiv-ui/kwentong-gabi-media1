import { AudioStory } from '../types';
import { parseDurationToSeconds } from './privacy';

export const MIDROLL_MIN_DURATION_SEC = 300; // 5 minutes
export const MIDROLL_GLOBAL_COOLDOWN_MS = 90_000; // 90s cooldown across stories/sessions
export const MIDROLL_COUNTDOWN_SECONDS = 5;

export interface MidRollMarker {
  index: number;
  ratio: number; // 0..1 position along timeline
  timeSec: number;
}

/**
 * Mid-roll ad breaks apply strictly to free public stories >= 5 minutes (300s)
 * for non-admin listeners, never on 18+ mature or paid episodes.
 */
export function isEligibleForMidRoll(
  story: AudioStory | null | undefined,
  isAdmin: boolean
): boolean {
  if (!story || isAdmin) return false;
  if (story.isMature || story.category === 'Mature') return false;
  const isFreePublic = story.creditPrice === 0 || Boolean(story.isEpisodeOne);
  return isFreePublic;
}

/**
 * Returns deterministic YouTube-style mid-roll marker positions along the story timeline.
 * - 5m to <12m: 1 marker at 50%
 * - 12m+: 2 markers at 35% and 70%
 */
export function getStoryAdMarkers(
  story: AudioStory | null | undefined,
  durationSecOverride: number,
  isAdmin: boolean
): MidRollMarker[] {
  if (!isEligibleForMidRoll(story, isAdmin)) return [];

  const durationSec =
    durationSecOverride > 0
      ? durationSecOverride
      : parseDurationToSeconds(story?.duration || '0');

  if (!Number.isFinite(durationSec) || durationSec < MIDROLL_MIN_DURATION_SEC) {
    return [];
  }

  const ratios = durationSec >= 720 ? [0.35, 0.7] : [0.5];
  return ratios.map((ratio, index) => ({
    index,
    ratio,
    timeSec: Math.round(durationSec * ratio),
  }));
}
