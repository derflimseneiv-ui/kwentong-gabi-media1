import { AudioStory } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';
import midnightRadioHero from '../assets/images/midnight_radio_hero_1797051535224.jpg';
import {
  formatDurationSeconds,
  getPublicCreatorName,
  getStoryDialect,
  getStoryMoodLabel,
  getStoryTeaser,
} from './privacy';
import {
  attachAmbientSoundscapeNodes,
  AmbientGraphHandle,
  getAmbientMoodLabel,
  resolveAmbientMood,
} from './ambientAudioEngine';

export interface VideoExportOptions {
  story: AudioStory;
  adminId: string;
  maxClipSeconds?: number; // undefined = full story; e.g. 60 = 60s YouTube teaser
  includeAmbience?: boolean; // default true: mix procedural copyright-free mood soundbed
  ambienceVolume?: number; // 0.05..0.45
  signal?: AbortSignal;
  onProgress?: (percent: number, statusText: string) => void;
}

export interface VideoExportResult {
  success: boolean;
  mode: 'video' | 'fallback_audio' | 'cancelled' | 'error';
  fileName?: string;
  message: string;
}

const MIME_CANDIDATES = [
  { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
];

export function detectVideoExportCapability(): {
  supported: boolean;
  mimeType: string;
  extension: string;
} {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof MediaRecorder === 'undefined'
  ) {
    return { supported: false, mimeType: '', extension: '' };
  }

  const testCanvas = document.createElement('canvas');
  if (typeof testCanvas.captureStream !== 'function') {
    return { supported: false, mimeType: '', extension: '' };
  }

  for (const candidate of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate.mime)) {
        return { supported: true, mimeType: candidate.mime, extension: candidate.ext };
      }
    } catch {
      // Ignore probe error
    }
  }

  return { supported: false, mimeType: '', extension: '' };
}

function slugifyFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'kwentong_gabi_story';
}

function triggerBrowserDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

async function fetchMediaBlob(url: string, adminId: string): Promise<Blob> {
  try {
    const directRes = await fetch(url, { mode: 'cors' });
    if (directRes.ok) {
      return await directRes.blob();
    }
  } catch {
    // Fallback to admin proxy when remote host lacks CORS headers
  }

  const proxyRes = await fetch('/api/admin/media-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminId, url }),
  });

  if (!proxyRes.ok) {
    const errJson = await proxyRes.json().catch(() => ({}));
    throw new Error(errJson.error || `Hindi makuha ang media (HTTP ${proxyRes.status})`);
  }

  return await proxyRes.blob();
}

async function loadSafeImageElement(
  coverUrl: string | undefined,
  adminId: string
): Promise<HTMLImageElement | null> {
  const candidates = [coverUrl, defaultStoryCover, midnightRadioHero].filter(Boolean) as string[];

  for (const src of candidates) {
    let objectUrl: string | null = null;
    try {
      let loadSrc = src;
      if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
        const blob = await fetchMediaBlob(src, adminId);
        objectUrl = URL.createObjectURL(blob);
        loadSrc = objectUrl;
      }

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = loadSrc;
      });
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      return img;
    } catch {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }

  return null;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(`${last}...`).width <= maxWidth && lines.join(' ').length < text.length) {
      lines[maxLines - 1] = `${last.replace(/[.,;!?]+$/, '')}...`;
    }
  }

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadRawAudioFallback(
  story: AudioStory,
  adminId: string
): Promise<VideoExportResult> {
  const slug = slugifyFilename(story.title);
  const publicCreator = getPublicCreatorName(story.creatorName, story.creatorId);
  const mood = getStoryMoodLabel(story);
  const dialect = getStoryDialect(story);

  // Download YouTube-ready metadata & script text (no admin real name)
  const metadataText = [
    `Title: ${story.title}`,
    `Channel: KwentongGabi`,
    `Narrator: ${publicCreator}`,
    `Category / Mood: ${mood}`,
    `Dialect: ${dialect}`,
    `Duration: ${story.duration}`,
    '',
    '--- Story Script / Description ---',
    story.script || getStoryTeaser(story.script),
  ].join('\n');

  triggerBrowserDownload(
    new Blob([metadataText], { type: 'text/plain;charset=utf-8' }),
    `${slug}_youtube_info.txt`
  );

  if (story.audioUrl) {
    try {
      const audioBlob = await fetchMediaBlob(story.audioUrl, adminId);
      const extMatch = story.audioUrl.toLowerCase().match(/\.(mp3|webm|m4a|ogg|wav|mp4)(?:[?#]|$)/);
      const ext = extMatch ? extMatch[1] : 'mp3';
      triggerBrowserDownload(audioBlob, `${slug}.${ext}`);
      return {
        success: true,
        mode: 'fallback_audio',
        fileName: `${slug}.${ext}`,
        message: 'Hindi suportado ang video recorder sa browser na ito; na-download na ang raw audio at YouTube metadata (.txt).',
      };
    } catch {
      // Fallback link open if fetch failed
    }
  }

  return {
    success: true,
    mode: 'fallback_audio',
    fileName: `${slug}_youtube_info.txt`,
    message: 'Na-download na ang YouTube metadata (.txt).',
  };
}

export async function exportStoryAsVideo({
  story,
  adminId,
  maxClipSeconds,
  includeAmbience = true,
  ambienceVolume = 0.2,
  signal,
  onProgress,
}: VideoExportOptions): Promise<VideoExportResult> {
  if (!story.audioUrl) {
    return {
      success: false,
      mode: 'error',
      message: 'Walang audio file ang kwentong ito.',
    };
  }

  const capability = detectVideoExportCapability();
  if (!capability.supported) {
    onProgress?.(50, 'Hindi suportado ang video codec; dina-download ang raw audio...');
    return await downloadRawAudioFallback(story, adminId);
  }

  let audioObjectUrl: string | null = null;
  let audioEl: HTMLAudioElement | null = null;
  let audioCtx: AudioContext | null = null;
  let ambientHandle: AmbientGraphHandle | null = null;
  let recorder: MediaRecorder | null = null;
  let combinedStream: MediaStream | null = null;
  let rafId: number | null = null;
  let canvas: HTMLCanvasElement | null = null;

  try {
    if (signal?.aborted) {
      return { success: false, mode: 'cancelled', message: 'Na-cancel ang export.' };
    }

    onProgress?.(5, 'Kinukuha ang audio at artwork...');
    const [audioBlob, coverImg] = await Promise.all([
      fetchMediaBlob(story.audioUrl, adminId),
      loadSafeImageElement(story.coverImageUrl, adminId),
    ]);

    if (signal?.aborted) {
      return { success: false, mode: 'cancelled', message: 'Na-cancel ang export.' };
    }

    audioObjectUrl = URL.createObjectURL(audioBlob);
    audioEl = new Audio();
    audioEl.src = audioObjectUrl;
    audioEl.preload = 'auto';

    await new Promise<void>((resolve, reject) => {
      if (!audioEl) return reject(new Error('Audio init failed'));
      audioEl.onloadedmetadata = () => resolve();
      audioEl.onerror = () => reject(new Error('Hindi mabasa ang audio file para sa video export.'));
    });

    const rawDuration = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 30;
    const targetDuration =
      typeof maxClipSeconds === 'number' && maxClipSeconds > 0
        ? Math.min(rawDuration, maxClipSeconds)
        : rawDuration;

    const AudioCtxClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtxClass();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    const sourceNode = audioCtx.createMediaElementSource(audioEl);
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.value = 1;

    const masterMixGain = audioCtx.createGain();
    masterMixGain.gain.value = 1;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    const mediaDest = audioCtx.createMediaStreamDestination();

    // Mix voice + optional copyright-free procedural Web Audio mood soundbed into silent mediaDest
    sourceNode.connect(voiceGain);
    voiceGain.connect(masterMixGain);

    const ambientProfile = resolveAmbientMood(story);
    const ambientMoodTitle = getAmbientMoodLabel(ambientProfile);
    if (includeAmbience) {
      const safeVol = Math.min(0.4, Math.max(0.05, ambienceVolume));
      ambientHandle = attachAmbientSoundscapeNodes(audioCtx, masterMixGain, ambientProfile, safeVol);
    }

    masterMixGain.connect(analyser);
    analyser.connect(mediaDest);

    canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    canvas.style.position = 'fixed';
    canvas.style.left = '-9999px';
    canvas.style.top = '-9999px';
    canvas.style.width = '1280px';
    canvas.style.height = '720px';
    canvas.style.pointerEvents = 'none';
    canvas.style.opacity = '0.01';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      throw new Error('Hindi ma-initialize ang Canvas 2D context.');
    }

    const canvasStream = canvas.captureStream(30);
    const videoTracks = canvasStream.getVideoTracks();
    const audioTracks = mediaDest.stream.getAudioTracks();

    if (videoTracks.length === 0) {
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      throw new Error('Nabigong makuha ang video stream tracks mula sa canvas.');
    }

    combinedStream = new MediaStream([...videoTracks, ...audioTracks]);

    const chunks: BlobPart[] = [];
    recorder = new MediaRecorder(combinedStream, {
      mimeType: capability.mimeType,
      videoBitsPerSecond: 2_500_000,
      audioBitsPerSecond: 128_000,
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const publicCreator = getPublicCreatorName(story.creatorName, story.creatorId);
    const moodLabel = getStoryMoodLabel(story);
    const dialectLabel = getStoryDialect(story);
    const teaser = getStoryTeaser(story.script);
    const freqData = new Uint8Array(analyser.frequencyBinCount);

    const drawFrame = () => {
      if (!ctx || !canvas || !audioEl) return;

      const W = canvas.width;
      const H = canvas.height;
      const current = audioEl.currentTime || 0;
      const progress = Math.min(1, Math.max(0, current / targetDuration));

      // Warm dark burgundy / charcoal backdrop matching Midnight Radio feed card aesthetic
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#0f060a');
      bgGrad.addColorStop(0.5, '#1d0a12');
      bgGrad.addColorStop(1, '#09070b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft dimmed backdrop image
      if (coverImg) {
        ctx.save();
        ctx.globalAlpha = 0.14;
        const imgAspect = coverImg.width / Math.max(1, coverImg.height);
        const canvasAspect = W / H;
        let dw = W;
        let dh = H;
        let dx = 0;
        let dy = 0;
        if (imgAspect > canvasAspect) {
          dw = H * imgAspect;
          dx = (W - dw) / 2;
        } else {
          dh = W / imgAspect;
          dy = (H - dh) / 2;
        }
        ctx.drawImage(coverImg, dx, dy, dw, dh);
        ctx.restore();
      }

      // Warm burgundy & amber ambient vignette glows
      const glowLeft = ctx.createRadialGradient(260, 320, 20, 260, 320, 380);
      glowLeft.addColorStop(0, 'rgba(190, 18, 60, 0.24)');
      glowLeft.addColorStop(1, 'rgba(9, 7, 11, 0)');
      ctx.fillStyle = glowLeft;
      ctx.fillRect(0, 0, W, H);

      const glowRight = ctx.createRadialGradient(980, 180, 20, 980, 180, 380);
      glowRight.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
      glowRight.addColorStop(1, 'rgba(9, 7, 11, 0)');
      ctx.fillStyle = glowRight;
      ctx.fillRect(0, 0, W, H);

      // Midnight Radio Card Frame
      const frameX = 56;
      const frameY = 52;
      const frameW = W - 112;
      const frameH = H - 104;
      const cardFill = ctx.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
      cardFill.addColorStop(0, 'rgba(27, 11, 18, 0.94)');
      cardFill.addColorStop(0.55, 'rgba(19, 10, 14, 0.94)');
      cardFill.addColorStop(1, 'rgba(10, 8, 12, 0.96)');
      ctx.fillStyle = cardFill;
      drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 32);
      ctx.fill();

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 32);
      ctx.stroke();

      // Top Header Bar inside Midnight Radio card (never exposing admin real name)
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('KWENTONG GABI  ·  MIDNIGHT RADIO', 96, 108);

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        includeAmbience ? `${ambientMoodTitle.toUpperCase()}  ·  COPYRIGHT-FREE` : 'VOICE EDITION',
        W - 96,
        108
      );
      ctx.textAlign = 'left';

      // Left Rounded Square Cover Thumbnail
      const cardX = 96;
      const cardY = 148;
      const cardSize = 336;
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 26);
      ctx.clip();
      if (coverImg) {
        ctx.drawImage(coverImg, cardX, cardY, cardSize, cardSize);
      } else {
        ctx.fillStyle = '#180a10';
        ctx.fillRect(cardX, cardY, cardSize, cardSize);
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 26);
      ctx.stroke();

      // Right Content Area
      const rightX = 472;
      const rightW = W - rightX - 96;

      // Category + Dialect Pill Badge (e.g. CONFESSIONS · TAGALOG)
      const badgeText = `${moodLabel.toUpperCase()}  ·  ${dialectLabel.toUpperCase()}`;
      ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
      const badgeW = Math.min(rightW, ctx.measureText(badgeText).width + 36);
      ctx.fillStyle = 'rgba(136, 19, 55, 0.65)';
      drawRoundedRect(ctx, rightX, 148, badgeW, 36, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(badgeText, rightX + 18, 171);

      // Bold Story Title
      ctx.fillStyle = '#fafafa';
      ctx.font = '800 38px "Fraunces", "Plus Jakarta Sans", serif';
      const titleLines = wrapCanvasText(ctx, story.title, rightW, 2);
      let textY = 230;
      for (const line of titleLines) {
        ctx.fillText(line, rightX, textY);
        textY += 46;
      }

      // Narration label (masked public label)
      ctx.fillStyle = '#fcd34d';
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Narrated by ${publicCreator}`, rightX, textY + 10);

      // Short story excerpt
      ctx.fillStyle = '#d4d4d8';
      ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
      const teaserLines = wrapCanvasText(ctx, teaser, rightW, 2);
      let teaserY = textY + 46;
      for (const line of teaserLines) {
        ctx.fillText(line, rightX, teaserY);
        teaserY += 27;
      }

      // Live Animated Equalizer Bars (Matching Midnight Radio integrated strip)
      analyser.getByteFrequencyData(freqData);
      const barCount = 34;
      const waveX = rightX;
      const waveBaseY = 486;
      const barWidth = 12;
      const barGap = 8;

      for (let i = 0; i < barCount; i++) {
        const binIdx = Math.min(
          freqData.length - 1,
          Math.floor((i / barCount) * (freqData.length * 0.72))
        );
        const rawAmp = freqData[binIdx] / 255;
        const barH = Math.max(8, rawAmp * 78);
        const barGrad = ctx.createLinearGradient(0, waveBaseY - barH, 0, waveBaseY);
        barGrad.addColorStop(0, '#fbbf24');
        barGrad.addColorStop(1, '#e11d48');
        ctx.fillStyle = barGrad;
        drawRoundedRect(ctx, waveX + i * (barWidth + barGap), waveBaseY - barH, barWidth, barH, 5);
        ctx.fill();
      }

      // Bottom Integrated Progress Track & Elapsed / Total Time
      const trackX = 96;
      const trackY = 564;
      const trackW = W - 192;
      ctx.fillStyle = '#26141b';
      drawRoundedRect(ctx, trackX, trackY, trackW, 10, 5);
      ctx.fill();

      const fillW = Math.max(12, trackW * progress);
      const progGrad = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
      progGrad.addColorStop(0, '#e11d48');
      progGrad.addColorStop(1, '#fbbf24');
      ctx.fillStyle = progGrad;
      drawRoundedRect(ctx, trackX, trackY, fillW, 10, 5);
      ctx.fill();

      ctx.fillStyle = '#fde68a';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText(
        `${formatDurationSeconds(current)} / ${formatDurationSeconds(targetDuration)}`,
        trackX,
        610
      );

      ctx.fillStyle = '#a1a1aa';
      ctx.textAlign = 'right';
      ctx.fillText('kwentong-gabi-media1.onrender.com', W - 96, 610);
      ctx.textAlign = 'left';
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      if (!recorder || !audioEl) return reject(new Error('Recorder not initialized'));

      let settled = false;
      const finishRecording = () => {
        if (settled) return;
        settled = true;
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        try {
          if (recorder && recorder.state !== 'inactive') {
            recorder.stop();
          }
        } catch {
          // Ignore stop errors
        }
      };

      const onAbort = () => {
        settled = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
        try {
          audioEl?.pause();
          if (recorder && recorder.state !== 'inactive') recorder.stop();
        } catch {}
        reject(new DOMException('Export cancelled', 'AbortError'));
      };

      signal?.addEventListener('abort', onAbort, { once: true });

      recorder.onstop = () => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) {
          reject(new DOMException('Export cancelled', 'AbortError'));
          return;
        }
        resolve(new Blob(chunks, { type: capability.mimeType || 'video/webm' }));
      };

      recorder.onerror = () => {
        signal?.removeEventListener('abort', onAbort);
        reject(new Error('Nag-error habang nagre-record ng video.'));
      };

      audioEl.onended = () => {
        onProgress?.(98, 'Tinatatapos ang video file...');
        finishRecording();
      };

      const tick = () => {
        if (!audioEl || signal?.aborted || settled) return;
        drawFrame();
        const cur = audioEl.currentTime || 0;
        const pct = Math.min(97, Math.max(8, Math.round((cur / targetDuration) * 90) + 7));
        onProgress?.(
          pct,
          `Nagre-render: ${formatDurationSeconds(cur)} / ${formatDurationSeconds(targetDuration)}`
        );

        if (cur >= targetDuration - 0.15) {
          audioEl.pause();
          finishRecording();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };

      recorder.start(250);
      audioEl
        .play()
        .then(() => {
          rafId = requestAnimationFrame(tick);
        })
        .catch((err) => {
          finishRecording();
          reject(err);
        });
    });

    const slug = slugifyFilename(story.title);
    const outFileName = `${slug}_kwentonggabi.${capability.extension}`;
    onProgress?.(100, `Handa na ang ${outFileName}!`);
    triggerBrowserDownload(recordedBlob, outFileName);

    return {
      success: true,
      mode: 'video',
      fileName: outFileName,
      message: `Na-export na ang YouTube-ready video (${outFileName})!`,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError' || signal?.aborted) {
      return {
        success: false,
        mode: 'cancelled',
        message: 'Kinansela ang video export.',
      };
    }

    onProgress?.(90, 'Gumagamit ng raw audio + metadata fallback...');
    try {
      return await downloadRawAudioFallback(story, adminId);
    } catch {
      return {
        success: false,
        mode: 'error',
        message: err?.message || 'Hindi ma-export ang video sa device na ito.',
      };
    }
  } finally {
    if (rafId !== null) cancelAnimationFrame(rafId);
    if (ambientHandle) {
      try {
        ambientHandle.cleanup();
      } catch {
        // Ignore cleanup errors
      }
    }
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
    }
    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    if (combinedStream) {
      combinedStream.getTracks().forEach((t) => t.stop());
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
      if (canvas.parentNode) {
        try {
          canvas.parentNode.removeChild(canvas);
        } catch {
          // Ignore remove child error
        }
      }
    }
  }
}
