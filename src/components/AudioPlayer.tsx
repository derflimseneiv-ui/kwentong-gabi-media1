import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Pause, Play, X } from 'lucide-react';
import { AudioStory } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';

interface AudioPlayerProps {
  currentStory: AudioStory | null;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  onTimeProgress?: (currentTime: number, duration: number) => void;
  onBack?: () => void;
  onClose?: () => void;
  onEnded?: () => void;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  currentStory,
  isPlaying,
  setIsPlaying,
  onTimeProgress,
  onBack,
  onClose,
  onEnded,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  useEffect(() => {
    setPlaybackError(null);
    setCurrentTime(0);
    setDuration(0);

    if (!currentStory || !audioRef.current) return;
    if (!currentStory.audioUrl) {
      audioRef.current.removeAttribute('src');
      setIsPlaying(false);
      return;
    }

    audioRef.current.src = currentStory.audioUrl;
    audioRef.current.load();

    if (isPlaying) {
      setIsBuffering(true);
      audioRef.current
        .play()
        .then(() => setIsBuffering(false))
        .catch((err) => {
          console.warn('Audio play error:', err);
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError('Hindi ma-stream ang audio sa ngayon.');
        });
    }
  }, [currentStory?.id, currentStory?.audioUrl]);

  useEffect(() => {
    if (!audioRef.current || !currentStory?.audioUrl) return;
    if (isPlaying) {
      audioRef.current
        .play()
        .then(() => setPlaybackError(null))
        .catch((err) => {
          console.warn('Audio play error:', err);
          setIsPlaying(false);
        });
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentStory?.audioUrl]);

  // Mobile background & lock-screen playback support via Media Session API
  useEffect(() => {
    if (!currentStory || typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentStory.title,
        artist: currentStory.creatorName,
        album: 'KwentongGabi',
        artwork: [
          {
            src: currentStory.coverImageUrl || defaultStoryCover,
            sizes: '512x512',
            type: 'image/jpeg',
          },
        ],
      });

      navigator.mediaSession.setActionHandler('play', () => setIsPlaying(true));
      navigator.mediaSession.setActionHandler('pause', () => setIsPlaying(false));
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        if (audioRef.current) {
          audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
        }
      });
      navigator.mediaSession.setActionHandler('seekforward', () => {
        if (audioRef.current) {
          audioRef.current.currentTime = Math.min(
            audioRef.current.duration || 0,
            audioRef.current.currentTime + 10
          );
        }
      });
    } catch {
      // Ignore MediaSession unsupported action errors
    }
  }, [currentStory, setIsPlaying]);

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const ct = audioRef.current.currentTime;
    const dur = Number.isFinite(audioRef.current.duration) ? audioRef.current.duration : 0;
    setCurrentTime(ct);
    if (dur > 0) setDuration(dur);
    if (onTimeProgress) {
      onTimeProgress(ct, dur || 120);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    if (audioRef.current && Number.isFinite(nextTime)) {
      audioRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleClose = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    onClose?.();
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      handleClose();
    }
  };

  if (!currentStory) return null;

  const totalSecs = duration > 0 ? duration : 0;

  return (
    <div className="fixed bottom-20 inset-x-3 sm:inset-x-auto sm:right-5 sm:w-96 z-40">
      <audio
        ref={audioRef}
        preload="metadata"
        playsInline
        onLoadedMetadata={() => {
          if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
            setDuration(audioRef.current.duration);
          }
          setIsBuffering(false);
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => {
          setIsPlaying(false);
          onEnded?.();
        }}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setPlaybackError('Hindi ma-load ang audio stream.');
        }}
      />

      <div className={`bg-zinc-950/95 backdrop-blur-xl border rounded-2xl shadow-2xl shadow-black/80 p-3 space-y-2 transition-all ${
        isPlaying ? 'border-rose-500 shadow-rose-950/80 ring-2 ring-rose-500/30' : 'border-zinc-800'
      }`}>
        {/* Top Navigation Controls: Back & Close */}
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-zinc-800/80">
          <button
            type="button"
            onClick={handleBack}
            className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-[11px] font-semibold text-zinc-200 flex items-center gap-1 transition-colors"
            title="Bumalik sa Feed"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-rose-400" />
            <span>Back</span>
          </button>

          {/* Animated Glowing Soundwaves */}
          <div className="flex items-center gap-1 h-4 px-2">
            {[1, 2, 3, 4, 5, 6].map((bar) => (
              <span
                key={bar}
                className={`w-1 rounded-full transition-all ${
                  isPlaying
                    ? 'bg-gradient-to-t from-rose-500 to-amber-400 animate-pulse'
                    : 'bg-zinc-700 h-1'
                }`}
                style={
                  isPlaying
                    ? {
                        height: `${Math.max(25, (bar * 17) % 100)}%`,
                        animationDuration: `${0.35 + (bar * 0.1)}s`,
                      }
                    : undefined
                }
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1 bg-zinc-900 hover:bg-rose-600/20 border border-zinc-800 hover:border-rose-500/40 rounded-lg text-zinc-400 hover:text-rose-300 transition-colors"
            aria-label="Isara ang player"
            title="Isara ang player"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Story Info + Play/Pause */}
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <img
              src={currentStory.coverImageUrl || defaultStoryCover}
              alt={currentStory.title}
              referrerPolicy="no-referrer"
              className={`w-11 h-11 rounded-xl object-cover border transition-all ${
                isPlaying ? 'border-rose-500 ring-2 ring-rose-500/50 shadow-lg shadow-rose-900/50' : 'border-zinc-800'
              }`}
            />
            {isPlaying && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-500 rounded-full animate-ping" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-zinc-100 truncate">{currentStory.title}</div>
            <div className="text-[11px] text-zinc-400 truncate">{currentStory.creatorName}</div>
            {playbackError && (
              <div className="text-[10px] text-rose-400 truncate">{playbackError}</div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className={`w-10 h-10 rounded-full flex items-center justify-center shadow-lg shrink-0 transition-transform active:scale-95 ${
              isPlaying
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/60 ring-4 ring-rose-500/30'
                : 'bg-gradient-to-tr from-rose-600 to-amber-600 text-white'
            }`}
            aria-label={isPlaying ? 'I-pause' : 'I-play'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
        </div>

        {/* Scrubber & Time */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-zinc-400 w-9 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={totalSecs > 0 ? totalSecs : 100}
            value={Math.min(currentTime, totalSecs > 0 ? totalSecs : 100)}
            disabled={totalSecs <= 0}
            onChange={handleSeek}
            className="flex-1 h-1.5 accent-rose-500 bg-zinc-800 rounded-lg cursor-pointer"
          />
          <span className="text-[10px] font-mono text-zinc-400 w-9">
            {totalSecs > 0 ? formatTime(totalSecs) : currentStory.duration}
          </span>
        </div>

        {/* Non-intrusive Audio Companion Sponsor Bar */}
        <a
          href="https://arwf.org/4/124ee1f36de241c7343b305485326811"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-800/70 text-[10px] text-zinc-400 hover:text-amber-300 transition-colors"
        >
          <span className="flex items-center gap-1.5 truncate">
            <span className="px-1 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded font-extrabold uppercase text-[9px] shrink-0">
              Ad
            </span>
            <span className="truncate">Suportahan ang libreng kwento • Partner Offer</span>
          </span>
          <span className="inline-flex items-center gap-1 text-amber-400 font-semibold shrink-0">
            Buksan <ExternalLink className="w-2.5 h-2.5" />
          </span>
        </a>
      </div>
    </div>
  );
};
