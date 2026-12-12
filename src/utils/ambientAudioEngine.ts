import { AudioStory } from '../types';

export type AmbientMoodProfile = 'horror' | 'romance' | 'mature' | 'night_breeze';

const AMBIENCE_PREFS_KEY = 'kwentong_gabi_ambience_prefs_v1';

export interface AmbiencePrefs {
  enabled: boolean;
  volume: number; // 0.05 to 0.45
}

export function loadAmbiencePrefs(): AmbiencePrefs {
  if (typeof window === 'undefined') {
    return { enabled: true, volume: 0.22 };
  }
  try {
    const raw = window.localStorage.getItem(AMBIENCE_PREFS_KEY);
    if (!raw) return { enabled: true, volume: 0.22 };
    const parsed = JSON.parse(raw);
    const enabled = typeof parsed.enabled === 'boolean' ? parsed.enabled : true;
    const rawVol = Number(parsed.volume);
    const volume = Number.isFinite(rawVol) ? Math.min(0.45, Math.max(0.04, rawVol)) : 0.22;
    return { enabled, volume };
  } catch {
    return { enabled: true, volume: 0.22 };
  }
}

export function saveAmbiencePrefs(enabled: boolean, volume: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safeVol = Math.min(0.45, Math.max(0.04, volume));
    window.localStorage.setItem(
      AMBIENCE_PREFS_KEY,
      JSON.stringify({ enabled, volume: Number(safeVol.toFixed(2)) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveAmbientMood(story?: AudioStory | null): AmbientMoodProfile {
  if (!story) return 'night_breeze';
  const cat = (story.category || '').toLowerCase();
  const mood = (story.mood || '').toLowerCase();
  const text = `${cat} ${mood} ${story.title.toLowerCase()}`;

  if (story.isMature || cat === 'mature' || text.includes('18+')) {
    return 'mature';
  }
  if (
    cat === 'horror' ||
    mood.includes('katatakutan') ||
    /\b(aswang|multo|engkanto|kulam|katatakutan|horror|ghost|haunted)\b/i.test(text)
  ) {
    return 'horror';
  }
  if (
    cat === 'confessions' ||
    cat === 'romance' ||
    mood.includes('pag-ibig') ||
    mood.includes('confession')
  ) {
    return 'romance';
  }
  return 'night_breeze';
}

export function getAmbientMoodLabel(profile: AmbientMoodProfile): string {
  switch (profile) {
    case 'horror':
      return 'Dark Tension Drone';
    case 'romance':
      return 'Warm Midnight Synth';
    case 'mature':
      return 'Velvet Lounge Pad';
    case 'night_breeze':
    default:
      return 'Soft Night Breeze';
  }
}

function createSoftNoiseBuffer(ctx: AudioContext, durationSec = 4): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Smooth pink/brown-tinted noise so there is zero harsh hiss
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.04 * white) / 1.04;
    data[i] = lastOut * 2.4;
  }
  return buffer;
}

export interface AmbientGraphHandle {
  masterGain: GainNode;
  cleanup: () => void;
}

/**
 * Generates a 100% copyright-free procedural ambient instrumental + mood texture
 * using pure Web Audio API synthesis (zero external copyrighted tracks).
 */
export function attachAmbientSoundscapeNodes(
  ctx: AudioContext,
  destination: AudioNode,
  profile: AmbientMoodProfile,
  initialGain = 0.22
): AmbientGraphHandle {
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0.0001, initialGain), ctx.currentTime);
  masterGain.connect(destination);

  let isDisposed = false;
  const oscs: OscillatorNode[] = [];
  const sources: AudioBufferSourceNode[] = [];
  const intervals: number[] = [];
  const nodes: AudioNode[] = [masterGain];

  const trackNode = <T extends AudioNode>(n: T): T => {
    nodes.push(n);
    return n;
  };

  // Gentle ambient noise texture bed (rain/breeze or haunted wind)
  const noiseBuffer = createSoftNoiseBuffer(ctx, 4);
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = noiseBuffer;
  noiseSrc.loop = true;

  const noiseFilter = trackNode(ctx.createBiquadFilter());
  const noiseGain = trackNode(ctx.createGain());

  if (profile === 'horror') {
    // Low haunted draft/wind resonance
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 340;
    noiseFilter.Q.value = 2.6;
    noiseGain.gain.value = 0.18;

    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.09;
    const windLfoGain = trackNode(ctx.createGain());
    windLfoGain.gain.value = 140;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(noiseFilter.frequency);
    windLfo.start();
    oscs.push(windLfo);

    // Dark sub-bass tension drone (A1 55Hz + minor second/fifth shadow)
    const droneFilter = trackNode(ctx.createBiquadFilter());
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 220;
    droneFilter.Q.value = 3.2;

    const droneLfo = ctx.createOscillator();
    droneLfo.frequency.value = 0.06;
    const droneLfoGain = trackNode(ctx.createGain());
    droneLfoGain.gain.value = 95;
    droneLfo.connect(droneLfoGain);
    droneLfoGain.connect(droneFilter.frequency);
    droneLfo.start();
    oscs.push(droneLfo);

    const droneMaster = trackNode(ctx.createGain());
    droneMaster.gain.value = 0.34;
    droneFilter.connect(droneMaster);
    droneMaster.connect(masterGain);

    [
      { freq: 55, type: 'sawtooth' as OscillatorType, level: 0.32, detune: -4 },
      { freq: 82.41, type: 'triangle' as OscillatorType, level: 0.25, detune: 6 },
      { freq: 116.54, type: 'sine' as OscillatorType, level: 0.14, detune: -3 },
    ].forEach((cfg) => {
      const osc = ctx.createOscillator();
      osc.type = cfg.type;
      osc.frequency.value = cfg.freq;
      osc.detune.value = cfg.detune;
      const g = trackNode(ctx.createGain());
      g.gain.value = cfg.level;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
      oscs.push(osc);
    });

    // Occasional soft eerie metallic harmonic ping
    const eerieNotes = [220, 233.08, 311.13, 196];
    let step = 0;
    const triggerEeriePing = () => {
      if (isDisposed || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(eerieNotes[step % eerieNotes.length], now);
        step += 1;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 3.7);
      } catch {
        // Ignore node scheduling errors after context close
      }
    };
    intervals.push(window.setInterval(triggerEeriePing, 5200));
  } else if (profile === 'romance') {
    // Soft warm breeze under warm midnight pad
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 460;
    noiseGain.gain.value = 0.08;

    const padFilter = trackNode(ctx.createBiquadFilter());
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 620;
    padFilter.Q.value = 0.8;

    const padBreathLfo = ctx.createOscillator();
    padBreathLfo.frequency.value = 0.11;
    const padLfoGain = trackNode(ctx.createGain());
    padLfoGain.gain.value = 160;
    padBreathLfo.connect(padLfoGain);
    padLfoGain.connect(padFilter.frequency);
    padBreathLfo.start();
    oscs.push(padBreathLfo);

    const padMaster = trackNode(ctx.createGain());
    padMaster.gain.value = 0.28;
    padFilter.connect(padMaster);
    padMaster.connect(masterGain);

    // Warm Cmaj9 / Am7 chord bed
    [
      { freq: 130.81, type: 'sine' as OscillatorType, level: 0.32, detune: -3 },
      { freq: 196.0, type: 'triangle' as OscillatorType, level: 0.22, detune: 3 },
      { freq: 246.94, type: 'sine' as OscillatorType, level: 0.16, detune: -2 },
      { freq: 329.63, type: 'sine' as OscillatorType, level: 0.11, detune: 4 },
    ].forEach((cfg) => {
      const osc = ctx.createOscillator();
      osc.type = cfg.type;
      osc.frequency.value = cfg.freq;
      osc.detune.value = cfg.detune;
      const g = trackNode(ctx.createGain());
      g.gain.value = cfg.level;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
      oscs.push(osc);
    });

    // Gentle warm ambient chime melody
    const chimeScale = [523.25, 659.25, 587.33, 783.99, 493.88];
    let idx = 0;
    const triggerChime = () => {
      if (isDisposed || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(chimeScale[idx % chimeScale.length], now);
        idx += 1;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.065, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 2.9);
      } catch {
        // Ignore node scheduling errors after context close
      }
    };
    intervals.push(window.setInterval(triggerChime, 3400));
  } else if (profile === 'mature') {
    // Intimate warm velvet lounge pad + subtle night air
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 390;
    noiseGain.gain.value = 0.09;

    const loungeFilter = trackNode(ctx.createBiquadFilter());
    loungeFilter.type = 'lowpass';
    loungeFilter.frequency.value = 480;
    loungeFilter.Q.value = 1.0;

    const loungeMaster = trackNode(ctx.createGain());
    loungeMaster.gain.value = 0.3;
    loungeFilter.connect(loungeMaster);
    loungeMaster.connect(masterGain);

    // Warm Am9 chord voicing
    [
      { freq: 110.0, type: 'sine' as OscillatorType, level: 0.34, detune: -2 },
      { freq: 164.81, type: 'triangle' as OscillatorType, level: 0.2, detune: 4 },
      { freq: 207.65, type: 'sine' as OscillatorType, level: 0.14, detune: -3 },
      { freq: 246.94, type: 'sine' as OscillatorType, level: 0.12, detune: 2 },
    ].forEach((cfg) => {
      const osc = ctx.createOscillator();
      osc.type = cfg.type;
      osc.frequency.value = cfg.freq;
      osc.detune.value = cfg.detune;
      const g = trackNode(ctx.createGain());
      g.gain.value = cfg.level;
      osc.connect(g);
      g.connect(loungeFilter);
      osc.start();
      oscs.push(osc);
    });
  } else {
    // Default late-night gentle rain / breeze + mellow nocturnal synth shimmer
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.value = 540;
    noiseGain.gain.value = 0.19;

    const rainLfo = ctx.createOscillator();
    rainLfo.frequency.value = 0.07;
    const rainLfoGain = trackNode(ctx.createGain());
    rainLfoGain.gain.value = 130;
    rainLfo.connect(rainLfoGain);
    rainLfoGain.connect(noiseFilter.frequency);
    rainLfo.start();
    oscs.push(rainLfo);

    const nightFilter = trackNode(ctx.createBiquadFilter());
    nightFilter.type = 'lowpass';
    nightFilter.frequency.value = 440;
    const nightMaster = trackNode(ctx.createGain());
    nightMaster.gain.value = 0.22;
    nightFilter.connect(nightMaster);
    nightMaster.connect(masterGain);

    [
      { freq: 146.83, type: 'sine' as OscillatorType, level: 0.3, detune: -2 },
      { freq: 220.0, type: 'sine' as OscillatorType, level: 0.2, detune: 3 },
      { freq: 293.66, type: 'triangle' as OscillatorType, level: 0.12, detune: -3 },
    ].forEach((cfg) => {
      const osc = ctx.createOscillator();
      osc.type = cfg.type;
      osc.frequency.value = cfg.freq;
      osc.detune.value = cfg.detune;
      const g = trackNode(ctx.createGain());
      g.gain.value = cfg.level;
      osc.connect(g);
      g.connect(nightFilter);
      osc.start();
      oscs.push(osc);
    });
  }

  noiseSrc.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(masterGain);
  noiseSrc.start();
  sources.push(noiseSrc);

  const cleanup = () => {
    isDisposed = true;
    intervals.forEach((id) => window.clearInterval(id));
    oscs.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    sources.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    });
    nodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    });
  };

  return { masterGain, cleanup };
}
