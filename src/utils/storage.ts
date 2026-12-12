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
  if (typeof window === 'undefined') return 'https://kwentong-gabi-media1.onrender.com';
  return window.location.origin.replace('ais-dev-', 'ais-pre-');
}

export function buildStoryShareUrl(storyId?: string): string {
  const base = getPublicShareBaseUrl();
  return storyId ? `${base}/share/${encodeURIComponent(storyId)}` : base;
}

export function buildReferralUrl(referralCode: string): string {
  const base = getPublicShareBaseUrl();
  return `${base}/?ref=${encodeURIComponent(referralCode)}`;
}

export function extractDeepLinkStoryId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const paramId = new URLSearchParams(window.location.search).get('story');
    if (paramId && paramId.trim()) return paramId.trim();

    const pathMatch = window.location.pathname.match(/^\/share\/([^/?#]+)/i);
    if (pathMatch && pathMatch[1]) {
      return decodeURIComponent(pathMatch[1]).trim() || null;
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}
