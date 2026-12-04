const memoryFallback: Record<string, string> = {};

export function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return Object.prototype.hasOwnProperty.call(memoryFallback, key) ? memoryFallback[key] : null;
  }
}

export function safeSetItem(key: string, value: string): void {
  memoryFallback[key] = value;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore SecurityError / QuotaExceededError in restricted in-app browsers (e.g. Messenger)
  }
}

export function safeRemoveItem(key: string): void {
  delete memoryFallback[key];
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore in restricted WebViews
  }
}

export function getPublicShareBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin.replace('ais-dev-', 'ais-pre-');
  const path = window.location.pathname === '/' ? '' : window.location.pathname;
  return `${origin}${path}`;
}

export function buildStoryShareUrl(storyId?: string): string {
  const base = getPublicShareBaseUrl();
  return storyId ? `${base}?story=${encodeURIComponent(storyId)}` : base;
}

export function buildReferralUrl(referralCode: string): string {
  const base = getPublicShareBaseUrl();
  return `${base}?ref=${encodeURIComponent(referralCode)}`;
}
