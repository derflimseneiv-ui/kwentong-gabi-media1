export const MAX_AUDIO_SIZE_BYTES = 26214400; // 25 MB (25 * 1024 * 1024)
export const MAX_AUDIO_SIZE_ALERT =
  'Hanggang 25 MB lang ang audio file. I-compress muna bago i-upload.';

const SUPPORTED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
]);

const EXT_TO_AUDIO_MIME: Record<string, string> = {
  webm: 'audio/webm',
  mp3: 'audio/mpeg',
  mpeg: 'audio/mpeg',
  mp4: 'audio/mp4',
  m4a: 'audio/m4a',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
};

export function resolveAudioContentType(file: Blob | File, fileName?: string): string | null {
  const rawType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (rawType && SUPPORTED_AUDIO_MIME_TYPES.has(rawType)) {
    return rawType;
  }

  const name = fileName || (file instanceof File ? file.name : '');
  const extMatch = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (extMatch && EXT_TO_AUDIO_MIME[extMatch[1]]) {
    return EXT_TO_AUDIO_MIME[extMatch[1]];
  }

  return null;
}

export function validateAudioMedia(
  file: Blob | File,
  fileName?: string
): { valid: true; contentType: string; fileSize: number } | { valid: false; error: string } {
  if (!file || file.size <= 0) {
    return { valid: false, error: 'Walang laman ang audio file. Subukan ulit.' };
  }

  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return { valid: false, error: MAX_AUDIO_SIZE_ALERT };
  }

  const contentType = resolveAudioContentType(file, fileName);
  if (!contentType || !contentType.startsWith('audio/')) {
    return {
      valid: false,
      error:
        'Suportadong format lamang: .webm, .mp3, .m4a, .mp4, .ogg, o .wav (audio/*).',
    };
  }

  return { valid: true, contentType, fileSize: file.size };
}

export interface R2UploadResult {
  success: boolean;
  publicUrl?: string;
  key?: string;
  error?: string;
}

export async function uploadAudioToR2(params: {
  blob: Blob;
  fileName: string;
  contentType: string;
  creatorId: string;
  onProgress?: (percent: number) => void;
}): Promise<R2UploadResult> {
  const { blob, fileName, contentType, creatorId, onProgress } = params;

  if (blob.size > MAX_AUDIO_SIZE_BYTES) {
    return { success: false, error: MAX_AUDIO_SIZE_ALERT };
  }

  const cleanContentType = contentType.split(';')[0].trim().toLowerCase();
  if (!cleanContentType.startsWith('audio/')) {
    return { success: false, error: 'Invalid audio contentType.' };
  }

  onProgress?.(2);

  let presignRes: Response;
  try {
    presignRes = await fetch('/api/r2/presigned-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName,
        contentType: cleanContentType,
        fileSize: blob.size,
        creatorId,
      }),
    });
  } catch (err: any) {
    return {
      success: false,
      error: `Hindi makakonekta sa upload server: ${err?.message || 'Network error'}`,
    };
  }

  let presignData: any = {};
  try {
    presignData = await presignRes.json();
  } catch {
    return { success: false, error: 'Hindi mabasa ang sagot mula sa R2 presign server.' };
  }

  if (!presignRes.ok || !presignData?.uploadUrl || !presignData?.publicUrl) {
    return {
      success: false,
      error: presignData?.error || `R2 presign error (HTTP ${presignRes.status})`,
    };
  }

  const { uploadUrl, publicUrl, key } = presignData as {
    uploadUrl: string;
    publicUrl: string;
    key: string;
  };

  return await new Promise<R2UploadResult>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', cleanContentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.max(5, Math.round((event.loaded / event.total) * 100)));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve({ success: true, publicUrl, key });
      } else {
        resolve({
          success: false,
          error: `Cloudflare R2 upload failed (HTTP ${xhr.status}). Pakisuri ang R2 bucket CORS policy.`,
        });
      }
    };

    xhr.onerror = () => {
      resolve({
        success: false,
        error:
          'Nabigo ang direct upload sa Cloudflare R2. Siguraduhing naka-enable ang CORS PUT sa kwentong-gabi-media bucket.',
      });
    };

    xhr.onabort = () => {
      resolve({ success: false, error: 'Na-cancel ang pag-upload sa Cloudflare R2.' });
    };

    xhr.send(blob);
  });
}
