import { AudioStory } from '../types';

export const PUBLIC_ADMIN_DISPLAY_NAME = 'KwentongGabi Official';
export const ADMIN_OWNER_ID = '00000000-0000-4000-a000-000000000001';

const HIDDEN_ADMIN_ALIASES = new Set([
  'derfflim',
  'derflim',
  'flimzkie',
  'derflimsenein@gmaill.com',
  'derflimsenein@gmail.com',
  'derflimseneiv@gmail.com',
  'derflimseneiv@gmaill.com',
]);

export function isAdminIdentity(value?: string | null): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === ADMIN_OWNER_ID) return true;
  if (HIDDEN_ADMIN_ALIASES.has(normalized)) return true;
  return (
    normalized.includes('derfflim') ||
    normalized.includes('derflim') ||
    normalized.includes('flimzkie')
  );
}

export function getPublicCreatorName(
  creatorName?: string | null,
  creatorId?: string | null,
  isAdmin?: boolean
): string {
  if (isAdmin || isAdminIdentity(creatorId) || isAdminIdentity(creatorName)) {
    return PUBLIC_ADMIN_DISPLAY_NAME;
  }
  return creatorName?.trim() || 'KwentongGabi Creator';
}

export function getStoryDialect(
  story: AudioStory
): 'Tagalog' | 'Bisaya/Cebuano' | 'Ilocano' {
  if (story.dialect === 'Bisaya' || story.dialect === 'Bisaya/Cebuano') {
    return 'Bisaya/Cebuano';
  }
  if (story.dialect === 'Ilocano') return 'Ilocano';
  if (story.dialect === 'Tagalog') return 'Tagalog';

  const haystack = `${story.title} ${story.script}`.toLowerCase();
  if (/\b(bisaya|cebuano|sugbo|cebu|davao|cdo|inday|dong|gihapon)\b/i.test(haystack)) {
    return 'Bisaya/Cebuano';
  }
  if (/\b(ilocano|ilokano|ilocos|vigan|laoag|baguio|ading|manong)\b/i.test(haystack)) {
    return 'Ilocano';
  }
  return 'Tagalog';
}

export function getStoryMoodLabel(story: AudioStory): string {
  if (story.mood) return story.mood;
  if (story.isMature || story.category === 'Mature') return '18+ Vault';
  if (story.category === 'Horror') return 'Katatakutan';
  if (story.category === 'Romance') return 'Pag-ibig';
  return story.category;
}

export function getStoryTeaser(script?: string | null): string {
  if (!script || !script.trim()) {
    return 'Makinig sa midnight audio narration mula sa mga pinakapinagkakatiwalaang storyteller ng KwentongGabi.';
  }
  const cleaned = script
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Makinig sa buong midnight audio story sa KwentongGabi.';
}

export function formatDurationSeconds(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function parseDurationToSeconds(duration?: string): number {
  if (!duration) return 0;
  const parts = duration.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}
