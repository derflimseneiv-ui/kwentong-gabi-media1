import { safeGetItem, safeSetItem } from './storage';

export interface StoryPlaybackProgress {
  currentTime: number;
  duration: number;
  updatedAt: number;
}

const PROGRESS_STORAGE_KEY = 'kwentong_gabi_story_progress_v1';

export function loadStoryProgressMap(): Record<string, StoryPlaybackProgress> {
  const raw = safeGetItem(PROGRESS_STORAGE_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const valid: Record<string, StoryPlaybackProgress> = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as StoryPlaybackProgress).currentTime === 'number' &&
        typeof (entry as StoryPlaybackProgress).duration === 'number'
      ) {
        valid[id] = entry as StoryPlaybackProgress;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export function getStoryProgress(storyId: string): StoryPlaybackProgress | null {
  const map = loadStoryProgressMap();
  const entry = map[storyId];
  if (!entry) return null;
  if (entry.currentTime < 5) return null;
  if (entry.duration > 0 && entry.currentTime >= entry.duration - 5) return null;
  return entry;
}

export function saveStoryProgress(
  storyId: string,
  currentTime: number,
  duration: number
): Record<string, StoryPlaybackProgress> {
  const map = loadStoryProgressMap();
  if (!Number.isFinite(currentTime) || currentTime < 5) {
    return map;
  }
  if (duration > 0 && currentTime >= duration - 5) {
    if (storyId in map) {
      delete map[storyId];
      safeSetItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
    }
    return map;
  }
  const next: Record<string, StoryPlaybackProgress> = {
    ...map,
    [storyId]: {
      currentTime: Math.floor(currentTime),
      duration: duration > 0 ? Math.floor(duration) : 0,
      updatedAt: Date.now(),
    },
  };
  safeSetItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function clearStoryProgress(
  storyId: string
): Record<string, StoryPlaybackProgress> {
  const map = loadStoryProgressMap();
  if (storyId in map) {
    delete map[storyId];
    safeSetItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  }
  return map;
}
