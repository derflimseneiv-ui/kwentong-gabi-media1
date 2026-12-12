import React, { useEffect, useRef } from 'react';
import { AudioStory } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';
import {
  getPublicCreatorName,
  getStoryDialect,
  getStoryMoodLabel,
} from '../utils/privacy';
import {
  attachAmbientSoundscapeNodes,
  AmbientGraphHandle,
  AmbientMoodProfile,
  resolveAmbientMood,
} from '../utils/ambientAudioEngine';

export type SleepTimerMode = 'off' | '15m' | '30m' | '45m' | 'end';

export const SLEEP_TIMER_OPTIONS: { id: SleepTimerMode; label: string; seconds: number | null }[] = [
  { id: 'off', label: 'Off', seconds: null },
  { id: '15m', label: '15m', seconds: 15 * 60 },
  { id: '30m', label: '30m', seconds: 30 * 60 },
  { id: '45m', label: '45m', seconds: 45 * 60 },
  { id: 'end', label: 'End of Story', seconds: null },
];

interface AudioPlayerProps {
  currentStory: AudioStory | null;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  resumeTime?: number;
  seekRequest?: { time: number; seq: number } | null;
  sleepMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  setSleepMode: React.Dispatch<React.SetStateAction<SleepTimerMode>>;
  setSleepRemainingSec: React.Dispatch<React.SetStateAction<number | null>>;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  onPlaybackError?: (msg: string | null) => void;
  onTimeProgress?: (currentTime: number, duration: number) => void;
  onEnded?: (endedBySleepTimer?: boolean) => void;
  onSleepTimerTriggered?: () => void;
}

/**
 * Headless Midnight Radio Audio Engine (no separate floating or docked mini-player).
 * Coordinates the single active <audio> stream, procedural Web Audio copyright-free
 * ambient soundscape, Sleep Timer fade-out, and navigator.mediaSession lock-screen controls.
 */
export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  currentStory,
  isPlaying,
  setIsPlaying,
  resumeTime = 0,
  seekRequest,
  sleepMode,
  sleepRemainingSec,
  setSleepMode,
  setSleepRemainingSec,
  ambienceEnabled,
  ambienceVolume,
  onPlaybackError,
  onTimeProgress,
  onEnded,
  onSleepTimerTriggered,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingResumeRef = useRef<number>(0);

  // Independent Web Audio API context for procedural copyright-free ambience
  const ambientCtxRef = useRef<AudioContext | null>(null);
  const ambientGraphRef = useRef<AmbientGraphHandle | null>(null);
  const ambientMoodRef = useRef<AmbientMoodProfile | null>(null);

  const stopAmbienceImmediately = () => {
    if (ambientGraphRef.current) {
      try {
        ambientGraphRef.current.cleanup();
      } catch {
        // Ignore cleanup errors
      }
      ambientGraphRef.current = null;
    }
    ambientMoodRef.current = null;
  };

  const detachAudioElement = () => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {
        // Ignore pause error
      }
      try {
        audioRef.current.volume = 1;
      } catch {
        // Ignore volume reset error
      }
      try {
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      } catch {
        // Ignore media detach errors
      }
    }
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // Ignore unsupported playbackState reset
      }
    }
  };

  // Cleanup audio element, Web Audio ambient nodes, and MediaSession on unmount, stop-audio, or pagehide
  useEffect(() => {
    const safeStopAll = () => {
      try {
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
        }
      } catch {
        // Ignore audio pause errors
      }
      stopAmbienceImmediately();
    };

    const handlePageHide = () => {
      safeStopAll();
      try {
        setIsPlaying(false);
      } catch {
        // Ignore state error on unload
      }
    };

    const handleGlobalStopAudio = () => {
      safeStopAll();
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('kwentonggabi:stop-audio', handleGlobalStopAudio);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('kwentonggabi:stop-audio', handleGlobalStopAudio);
      detachAudioElement();
      stopAmbienceImmediately();
      try {
        if (ambientCtxRef.current && ambientCtxRef.current.state !== 'closed') {
          ambientCtxRef.current.close().catch(() => {});
        }
      } catch {
        // Ignore AudioContext close error
      }
      ambientCtxRef.current = null;
    };
  }, []);

  // Sync procedural copyright-free ambient synthesizer with play state & story mood
  useEffect(() => {
    const shouldPlayAmbience = Boolean(isPlaying && ambienceEnabled && currentStory);
    const targetMood = resolveAmbientMood(currentStory);

    if (!shouldPlayAmbience) {
      if (ambientGraphRef.current && ambientCtxRef.current) {
        const ctx = ambientCtxRef.current;
        try {
          ambientGraphRef.current.masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
        } catch {
          // Ignore fade error
        }
        const timer = window.setTimeout(() => {
          stopAmbienceImmediately();
        }, 320);
        return () => window.clearTimeout(timer);
      }
      stopAmbienceImmediately();
      return;
    }

    const startOrUpdateAmbience = async () => {
      try {
        if (!ambientCtxRef.current || ambientCtxRef.current.state === 'closed') {
          const AudioCtxClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!AudioCtxClass) return;
          ambientCtxRef.current = new AudioCtxClass();
        }
        const ctx = ambientCtxRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        if (ambientGraphRef.current && ambientMoodRef.current === targetMood) {
          ambientGraphRef.current.masterGain.gain.setTargetAtTime(
            Math.max(0.02, ambienceVolume),
            ctx.currentTime,
            0.25
          );
          return;
        }

        stopAmbienceImmediately();
        const handle = attachAmbientSoundscapeNodes(ctx, ctx.destination, targetMood, 0.0001);
        handle.masterGain.gain.setTargetAtTime(Math.max(0.02, ambienceVolume), ctx.currentTime, 0.45);
        ambientGraphRef.current = handle;
        ambientMoodRef.current = targetMood;
      } catch {
        // Ignore browser autoplay / Web Audio restrictions
      }
    };

    startOrUpdateAmbience();
  }, [isPlaying, ambienceEnabled, currentStory?.id, currentStory?.category, currentStory?.mood, currentStory?.isMature]);

  // Smooth live volume updates for Auto-Ambience slider
  useEffect(() => {
    const ctx = ambientCtxRef.current;
    if (!ambientGraphRef.current || !ctx || ctx.state === 'closed' || !isPlaying || !ambienceEnabled) return;
    try {
      const voiceVol = audioRef.current ? audioRef.current.volume : 1;
      ambientGraphRef.current.masterGain.gain.setTargetAtTime(
        Math.max(0.0001, ambienceVolume * voiceVol),
        ctx.currentTime,
        0.1
      );
    } catch {
      // Ignore param update error
    }
  }, [ambienceVolume, ambienceEnabled, isPlaying]);

  // Load new story audio or cleanly detach when story becomes null
  useEffect(() => {
    onPlaybackError?.(null);
    pendingResumeRef.current = resumeTime > 5 ? resumeTime : 0;

    if (!audioRef.current) return;
    if (!currentStory) {
      detachAudioElement();
      stopAmbienceImmediately();
      return;
    }

    try {
      audioRef.current.volume = 1;
    } catch {
      // Ignore volume reset error
    }

    if (!currentStory.audioUrl) {
      detachAudioElement();
      stopAmbienceImmediately();
      setIsPlaying(false);
      return;
    }

    try {
      audioRef.current.src = currentStory.audioUrl;
      audioRef.current.load();

      if (isPlaying) {
        audioRef.current.play().catch((err) => {
          console.warn('Audio play error:', err);
          setIsPlaying(false);
          onPlaybackError?.('Hindi ma-stream ang audio sa ngayon.');
        });
      }
    } catch {
      setIsPlaying(false);
      onPlaybackError?.('Hindi ma-stream ang audio sa ngayon.');
    }
  }, [currentStory?.id, currentStory?.audioUrl]);

  // Play / Pause sync
  useEffect(() => {
    if (!audioRef.current || !currentStory?.audioUrl) return;
    if (isPlaying) {
      try {
        if (sleepMode === 'off') {
          audioRef.current.volume = 1;
        }
        audioRef.current
          .play()
          .then(() => onPlaybackError?.(null))
          .catch((err) => {
            console.warn('Audio play error:', err);
            setIsPlaying(false);
          });
      } catch {
        setIsPlaying(false);
      }
    } else {
      try {
        audioRef.current.pause();
      } catch {
        // Ignore pause errors
      }
    }
  }, [isPlaying, currentStory?.audioUrl]);

  // Apply external scrub/seek requests coming from StoryCard inline scrubber
  useEffect(() => {
    if (!seekRequest || !audioRef.current) return;
    try {
      const maxDur = Number.isFinite(audioRef.current.duration) ? audioRef.current.duration : 0;
      const clamped =
        maxDur > 0
          ? Math.min(Math.max(0, seekRequest.time), maxDur)
          : Math.max(0, seekRequest.time);
      audioRef.current.currentTime = clamped;
      onTimeProgress?.(clamped, maxDur);
    } catch {
      // Ignore seek errors before metadata is ready
    }
  }, [seekRequest?.seq]);

  // Timed Sleep Timer countdown + 10-second smooth volume fade-out (voice + ambience)
  useEffect(() => {
    if (sleepMode === 'off' || sleepMode === 'end' || sleepRemainingSec === null) {
      return;
    }
    if (!isPlaying) return;

    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        const next = prev - 1;
        const fadeFactor = next <= 10 && next > 0 ? Math.max(0.02, next / 10) : 1;

        try {
          if (audioRef.current) {
            audioRef.current.volume = fadeFactor;
          }
          if (ambientGraphRef.current && ambientCtxRef.current && ambienceEnabled) {
            ambientGraphRef.current.masterGain.gain.setTargetAtTime(
              Math.max(0.0001, ambienceVolume * fadeFactor),
              ambientCtxRef.current.currentTime,
              0.15
            );
          }
        } catch {
          // Ignore fade update error
        }

        if (next <= 0) {
          try {
            if (audioRef.current) {
              audioRef.current.pause();
              audioRef.current.volume = 1;
            }
          } catch {
            // Ignore pause error
          }
          stopAmbienceImmediately();
          setIsPlaying(false);
          setSleepMode('off');
          onSleepTimerTriggered?.();
          return null;
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [sleepMode, isPlaying, sleepRemainingSec !== null, ambienceEnabled, ambienceVolume]);

  // Lock-screen & notification shade integration via Media Session API
  useEffect(() => {
    if (!currentStory || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    const safeCreator = getPublicCreatorName(currentStory.creatorName, currentStory.creatorId);
    const moodLabel = getStoryMoodLabel(currentStory);
    const dialectLabel = getStoryDialect(currentStory);

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentStory.title,
        artist: `${safeCreator} · ${moodLabel} (${dialectLabel})`,
        album: `KwentongGabi · Midnight Radio`,
        artwork: [
          {
            src: currentStory.coverImageUrl || defaultStoryCover,
            sizes: '512x512',
            type: 'image/jpeg',
          },
        ],
      });

      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

      navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
      navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        if (audioRef.current) {
          const next = Math.max(0, audioRef.current.currentTime - 10);
          audioRef.current.currentTime = next;
          onTimeProgress?.(next, audioRef.current.duration || 0);
        }
      });
      navigator.mediaSession.setActionHandler('seekforward', () => {
        if (audioRef.current) {
          const next = Math.min(
            audioRef.current.duration || 0,
            audioRef.current.currentTime + 10
          );
          audioRef.current.currentTime = next;
          onTimeProgress?.(next, audioRef.current.duration || 0);
        }
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (audioRef.current && typeof details.seekTime === 'number') {
          const next = Math.max(0, details.seekTime);
          audioRef.current.currentTime = next;
          onTimeProgress?.(next, audioRef.current.duration || 0);
        }
      });
    } catch {
      // Ignore unsupported MediaSession action errors
    }
  }, [currentStory, isPlaying, setIsPlaying]);

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    let ct = 0;
    let dur = 0;
    try {
      ct = audioRef.current.currentTime;
      dur = Number.isFinite(audioRef.current.duration) ? audioRef.current.duration : 0;

      // Smooth 10-second fade-out for "End of Story" sleep timer
      if (sleepMode === 'end' && dur > 12) {
        const remainingToEnd = dur - ct;
        const fadeFactor =
          remainingToEnd <= 10 && remainingToEnd >= 0
            ? Math.max(0.02, remainingToEnd / 10)
            : 1;
        audioRef.current.volume = fadeFactor;
        if (ambientGraphRef.current && ambientCtxRef.current && ambienceEnabled) {
          ambientGraphRef.current.masterGain.gain.setTargetAtTime(
            Math.max(0.0001, ambienceVolume * fadeFactor),
            ambientCtxRef.current.currentTime,
            0.15
          );
        }
      }
    } catch {
      // Ignore audio update errors
    }

    if (
      typeof navigator !== 'undefined' &&
      'mediaSession' in navigator &&
      typeof navigator.mediaSession.setPositionState === 'function' &&
      dur > 0
    ) {
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: audioRef.current.playbackRate || 1,
          position: Math.min(ct, dur),
        });
      } catch {
        // Ignore invalid position state
      }
    }

    onTimeProgress?.(ct, dur);
  };

  return (
    <audio
      ref={audioRef}
      preload="metadata"
      playsInline
      onLoadedMetadata={() => {
        try {
          if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
            const dur = audioRef.current.duration;
            const targetResume = pendingResumeRef.current;
            pendingResumeRef.current = 0;
            if (targetResume > 5 && (dur <= 0 || targetResume < dur - 5)) {
              audioRef.current.currentTime = targetResume;
            }
            onTimeProgress?.(audioRef.current.currentTime || 0, dur);
          }
        } catch {
          // Ignore metadata seek error
        }
      }}
      onTimeUpdate={handleTimeUpdate}
      onEnded={() => {
        if (audioRef.current) {
          audioRef.current.volume = 1;
        }
        const endedBySleep = sleepMode === 'end';
        if (endedBySleep) {
          setSleepMode('off');
          setSleepRemainingSec(null);
          stopAmbienceImmediately();
          onSleepTimerTriggered?.();
        }
        setIsPlaying(false);
        onEnded?.(endedBySleep);
      }}
      onError={() => {
        setIsPlaying(false);
        stopAmbienceImmediately();
        onPlaybackError?.('Hindi ma-load ang audio stream.');
      }}
    />
  );
};
