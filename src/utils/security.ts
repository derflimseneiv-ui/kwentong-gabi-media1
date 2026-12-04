export async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic hash if SubtleCrypto is unavailable in non-secure context
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeMediaUrl(
  rawUrl: string | undefined,
  kind: 'image' | 'audio'
): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (kind === 'image') {
    // Allow raster data URLs only (block data:image/svg+xml and data:text/html)
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
      return trimmed;
    }
    return undefined;
  }

  if (kind === 'audio') {
    if (
      /^data:(audio|video)\/(mp3|mpeg|wav|x-wav|ogg|mp4|webm|m4a|x-m4a|aac|flac|3gpp|quicktime|x-matroska)(?:;[a-z0-9.=_+-]+)*;base64,[A-Za-z0-9+/=\s]+$/i.test(
        trimmed
      )
    ) {
      return trimmed;
    }
    return undefined;
  }

  return undefined;
}

export function normalizeGcashRef(ref: string): string {
  return ref.replace(/[\s-]/g, '').trim();
}

export function isValidGcashRef(ref: string): boolean {
  return /^\d{9,15}$/.test(normalizeGcashRef(ref));
}

export function isValidPhMobile(phone: string): boolean {
  const clean = phone.replace(/[\s-]/g, '').trim();
  return /^09\d{9}$/.test(clean);
}

export function isValidWholePhp(amount: number, minPhp: number, maxPhp = 100000): boolean {
  return Number.isFinite(amount) && Number.isInteger(amount) && amount >= minPhp && amount <= maxPhp;
}
