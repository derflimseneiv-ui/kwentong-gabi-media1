import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Upload,
  Square,
  Play,
  Pause,
  Trash2,
  CheckCircle2,
  Sparkles,
  Clock,
  AlertCircle,
  Music,
  Image as ImageIcon,
  CloudUpload,
} from 'lucide-react';
import { AudioStory, UserProfile } from '../types';
import { sanitizeMediaUrl } from '../utils/security';
import {
  MAX_AUDIO_SIZE_ALERT,
  MAX_AUDIO_SIZE_BYTES,
  uploadAudioToR2,
  validateAudioMedia,
} from '../services/r2';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';

interface CreatorStudioViewProps {
  user: UserProfile;
  onPostStory: (newStory: Partial<AudioStory>) => Promise<boolean> | void;
  onRequestCreatorPass: () => void;
}

interface PendingAudioMedia {
  blob: Blob;
  contentType: string;
  fileName: string;
  previewUrl: string;
  sizeBytes: number;
}

export const CreatorStudioView: React.FC<CreatorStudioViewProps> = ({
  user,
  onPostStory,
  onRequestCreatorPass,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<
    'Confessions' | 'Horror' | 'Romance' | 'Mature' | 'Podcasts'
  >('Confessions');
  const [isMature, setIsMature] = useState(false);
  const [creditPrice, setCreditPrice] = useState(15);
  const [script, setScript] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState<string>('');
  const [imageError, setImageError] = useState<string | null>(null);

  // Audio recording state (Max 5 minutes = 300 seconds, Max 25 MB)
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<PendingAudioMedia | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // File upload state (Standard web audio formats, Max 25 MB)
  const [uploadedAudio, setUploadedAudio] = useState<PendingAudioMedia | null>(null);
  const [uploadDurationSec, setUploadDurationSec] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);
  const [useSampleSound, setUseSampleSound] = useState(false);

  // Direct-to-R2 Upload progress state
  const [isUploadingToR2, setIsUploadingToR2] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Test preview player state
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (recordingDuration >= 300 && isRecording) {
      stopRecording();
      setUploadError('Naabot na ang maximum limit na 5 minuto.');
    }
  }, [recordingDuration, isRecording]);

  // Clean up preview Object URLs when replaced or unmounted
  useEffect(() => {
    return () => {
      if (recordedAudio?.previewUrl) URL.revokeObjectURL(recordedAudio.previewUrl);
    };
  }, [recordedAudio?.previewUrl]);

  useEffect(() => {
    return () => {
      if (uploadedAudio?.previewUrl) URL.revokeObjectURL(uploadedAudio.previewUrl);
    };
  }, [uploadedAudio?.previewUrl]);

  const pickSupportedRecorderMime = (): string | undefined => {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
      return undefined;
    }
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
      'audio/ogg',
    ];
    return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
  };

  const startRecording = async () => {
    setUploadError(null);
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = pickSupportedRecorderMime();
      const mediaRecorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        setIsProcessingMedia(true);
        const actualMime =
          mediaRecorder.mimeType || audioChunksRef.current[0]?.type || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: actualMime });

        const check = validateAudioMedia(audioBlob, 'mic_recording.webm');
        if (!check.valid) {
          setUploadError(check.error);
          if (audioBlob.size > MAX_AUDIO_SIZE_BYTES) {
            setRecordedAudio(null);
          }
          setIsProcessingMedia(false);
          return;
        }

        const previewUrl = URL.createObjectURL(audioBlob);
        setRecordedAudio({
          blob: audioBlob,
          contentType: check.contentType,
          fileName: `recording_${Date.now()}.${check.contentType.split('/')[1] || 'webm'}`,
          previewUrl,
          sizeBytes: audioBlob.size,
        });
        setUploadedAudio(null);
        setUseSampleSound(false);
        setIsProcessingMedia(false);
      };

      mediaRecorder.start(1000);
      setIsRecording(true);
      setRecordingDuration(0);
      timerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch {
      setUploadError('Hindi ma-access ang mikropono. Pakisuri ang browser permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);

    // 1. Validate size <= 25 MB and supported audio/* formats immediately
    const check = validateAudioMedia(file, file.name);
    if (!check.valid) {
      setUploadError(check.error);
      return;
    }

    setIsProcessingMedia(true);
    const tempUrl = URL.createObjectURL(file);
    const mediaTest = document.createElement('audio');
    mediaTest.src = tempUrl;

    const finalizeSelectedFile = (durationSec: number) => {
      setUploadedAudio({
        blob: file,
        contentType: check.contentType,
        fileName: file.name,
        previewUrl: tempUrl,
        sizeBytes: file.size,
      });
      setRecordedAudio(null);
      setUploadDurationSec(Math.round(durationSec || 120));
      setUseSampleSound(false);
      setIsProcessingMedia(false);
    };

    mediaTest.onloadedmetadata = () => {
      const durationSecs = mediaTest.duration;
      if (Number.isFinite(durationSecs) && durationSecs > 300) {
        URL.revokeObjectURL(tempUrl);
        setUploadError(
          `Ang file na ito ay umabot ng ${Math.ceil(durationSecs / 60)} minuto. Ang pinapayagan lamang ay hanggang 5 minuto (300 segundo).`
        );
        setUploadedAudio(null);
        setIsProcessingMedia(false);
      } else {
        finalizeSelectedFile(Number.isFinite(durationSecs) ? durationSecs : 120);
      }
    };

    mediaTest.onerror = () => {
      finalizeSelectedFile(120);
    };
  };

  const compressCoverImage = (src: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxWidth = 720;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('No canvas context'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let compressed = canvas.toDataURL('image/jpeg', 0.82);
          if (compressed.length > 110_000) {
            compressed = canvas.toDataURL('image/jpeg', 0.65);
          }
          resolve(compressed);
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });
  };

  const handleBackgroundImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);

    if (
      !file.type.startsWith('image/') &&
      !file.name.match(/\.(png|jpg|jpeg|webp|gif|bmp|svg|avif)$/i)
    ) {
      setImageError('Mangyaring pumili lamang ng larawan (.png, .jpg, .webp, .gif).');
      return;
    }

    setIsProcessingMedia(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = reader.result as string;
      try {
        const compressedDataUrl = await compressCoverImage(rawDataUrl);
        setCoverImageUrl(compressedDataUrl);
      } catch {
        setImageError('Hindi ma-process ang napiling larawan.');
      } finally {
        setIsProcessingMedia(false);
      }
    };
    reader.onerror = () => {
      setImageError('Hindi mabasa ang napiling larawan.');
      setIsProcessingMedia(false);
    };
    reader.readAsDataURL(file);
  };

  const handleBackgroundUrlChange = (url: string) => {
    setImageError(null);
    setCoverImageUrl(url);
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  const formatFileSizeMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

  const activePendingAudio = uploadedAudio || recordedAudio;

  const handleTestPreview = () => {
    const previewUrl = activePendingAudio?.previewUrl;
    if (!previewUrl) {
      setUploadError('Wala pang naka-record o na-upload na sound para i-test.');
      return;
    }
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio(previewUrl);
    } else {
      previewAudioRef.current.src = previewUrl;
    }

    if (isPreviewPlaying) {
      previewAudioRef.current.pause();
      setIsPreviewPlaying(false);
    } else {
      previewAudioRef.current
        .play()
        .then(() => {
          setIsPreviewPlaying(true);
        })
        .catch(() => setUploadError('Hindi mapatugtog ang audio preview.'));
      previewAudioRef.current.onended = () => setIsPreviewPlaying(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (!title.trim()) {
      setUploadError('Paki-lagay ang pamagat ng kwento.');
      return;
    }
    if (isRecording) {
      setUploadError('I-stop muna ang pag-record bago mag-publish.');
      return;
    }
    if (isProcessingMedia || isUploadingToR2) {
      return;
    }

    if (!activePendingAudio && !useSampleSound) {
      setUploadError(
        'Mag-record o mag-upload muna ng audio file (.webm, .mp3, .m4a, .ogg, .wav) hanggang 25 MB.'
      );
      return;
    }

    const finalDurationSec =
      recordingDuration > 0
        ? recordingDuration
        : uploadDurationSec > 0
        ? uploadDurationSec
        : 120;

    if (finalDurationSec > 300) {
      setUploadError('Hindi maaaring lumagpas sa 5 minuto (300 segundo) ang haba ng audio.');
      return;
    }

    let finalAudioUrl =
      'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3';

    if (activePendingAudio) {
      if (activePendingAudio.blob.size > MAX_AUDIO_SIZE_BYTES) {
        setUploadError(MAX_AUDIO_SIZE_ALERT);
        return;
      }

      setIsUploadingToR2(true);
      setUploadProgress(0);

      const uploadResult = await uploadAudioToR2({
        blob: activePendingAudio.blob,
        fileName: activePendingAudio.fileName,
        contentType: activePendingAudio.contentType,
        creatorId: user.id,
        onProgress: (pct) => setUploadProgress(pct),
      });

      setIsUploadingToR2(false);

      if (!uploadResult.success || !uploadResult.publicUrl) {
        setUploadError(
          uploadResult.error || 'Nabigo ang pag-upload sa Cloudflare R2 storage.'
        );
        return;
      }

      finalAudioUrl = uploadResult.publicUrl;
    }

    const safeCover = sanitizeMediaUrl(coverImageUrl, 'image');
    const safeCreditPrice = Math.min(200, Math.max(0, Math.floor(Number(creditPrice) || 0)));

    const posted = await onPostStory({
      title: title.trim(),
      category,
      isMature,
      creditPrice: safeCreditPrice,
      script: script || '[00:00] Kwentong Gabi Audio Narration...',
      audioUrl: finalAudioUrl,
      coverImageUrl: safeCover,
      duration: formatDuration(finalDurationSec),
      creatorId: user.id,
      creatorName: user.name,
      creatorAvatar: user.avatar,
      playsCount: 0,
      likesCount: 0,
      tipsTotal: 0,
      createdAt: new Date().toISOString(),
    });

    if (posted !== false) {
      setTitle('');
      setScript('');
      setCoverImageUrl('');
      setRecordedAudio(null);
      setUploadedAudio(null);
      setRecordingDuration(0);
      setUploadDurationSec(0);
      setUploadProgress(0);
      setUseSampleSound(false);
    }
  };

  if (!user.isCreator && !user.isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center space-y-6 animate-fade-in">
        <div className="w-20 h-20 bg-amber-500/10 border border-amber-500/30 rounded-full flex items-center justify-center mx-auto text-amber-400">
          <Sparkles className="w-10 h-10" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-zinc-100">Creator Account Required</h2>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Ang mga verified Creator lamang ang maaaring mag-post ng kwento (kasama ang 18+ Vault)
            at kumita sa 50/50 split mula sa tips at unlocks!
          </p>
        </div>

        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md mx-auto space-y-3 text-left">
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span>₱100 Creator Pass (GCash):</span>
            <span className="text-amber-400 font-bold">09281814822</span>
          </div>
          <div className="text-[11px] text-zinc-400">
            Magbayad ng ₱100 sa GCash at maghintay ng confirmation mula sa Admin upang ma-unlock
            ang iyong Creator account.
          </div>
        </div>

        <button
          onClick={onRequestCreatorPass}
          className="px-6 py-3 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-amber-950/50 transition-all"
        >
          Kunin ang Creator Pass (₱100 via GCash)
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-28 animate-fade-in">
      <div className="flex items-center justify-between mb-6 border-b border-zinc-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Mic className="w-5 h-5 text-rose-500" /> Creator Audio Studio (Max 5 Mins / 25 MB)
          </h2>
          <p className="text-xs text-zinc-400">
            Direct Cloudflare R2 upload at instant Supabase cloud sync.
          </p>
        </div>
        <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-xs font-semibold flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> 50/50 Split
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Pamagat ng Kwento *
            </label>
            <input
              type="text"
              required
              placeholder="Hal. Lihim sa Ilalim ng Tulay"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Kategorya</label>
            <select
              value={category}
              onChange={(e) => {
                const val = e.target.value as any;
                setCategory(val);
                if (val === 'Mature') setIsMature(true);
              }}
              className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500"
            >
              <option value="Confessions">Confessions (SFW Feed)</option>
              <option value="Horror">Horror (SFW Feed)</option>
              <option value="Romance">Romance (SFW Feed)</option>
              <option value="Mature">Mature (18+ Vault)</option>
              <option value="Podcasts">Podcasts (SFW Feed)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Credit Price (0 = Free Episode)
            </label>
            <input
              type="number"
              min={0}
              max={200}
              value={creditPrice}
              onChange={(e) => setCreditPrice(Number(e.target.value))}
              className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-center pt-5">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isMature}
                onChange={(e) => setIsMature(e.target.checked)}
                className="w-4 h-4 accent-rose-500 rounded bg-zinc-900 border-zinc-700"
              />
              <span className="text-xs font-medium text-zinc-300">
                Ilagay sa 18+ Age-Gated Mature Vault
              </span>
            </label>
          </div>
        </div>

        {/* Audio Capture & Picker (Max 25 MB, Max 5 Mins) */}
        <div className="p-6 bg-zinc-900/80 border border-zinc-800 rounded-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-400" /> Audio Capture / Upload (Max 25 MB • 5 Mins)
            </div>

            {activePendingAudio && (
              <button
                type="button"
                onClick={handleTestPreview}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow transition-all"
              >
                {isPreviewPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                {isPreviewPlaying ? 'Itigil ang Test' : 'Test Sound Bago I-upload'}
              </button>
            )}
          </div>

          {uploadError && (
            <div
              role="alert"
              className="p-3.5 bg-rose-500/20 border border-rose-500/50 text-rose-200 rounded-xl text-xs font-semibold flex items-start gap-2.5 shadow-lg"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Live Browser Mic Capture */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl flex flex-col items-center justify-center text-center space-y-3">
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-full text-rose-400">
                <Mic className="w-6 h-6" />
              </div>
              <div className="text-xs font-medium text-zinc-300">
                Live Microphone (Max 5 Mins / 25 MB)
              </div>

              {isRecording ? (
                <div className="flex items-center gap-3">
                  <span className="text-rose-400 font-mono font-bold animate-pulse text-sm">
                    {formatDuration(recordingDuration)} / 5:00
                  </span>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" /> Tigilan
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startRecording}
                  disabled={isUploadingToR2}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Mic className="w-3.5 h-3.5 text-rose-400" /> Simulan ang Pag-record
                </button>
              )}

              {recordedAudio && (
                <div className="w-full space-y-2 bg-zinc-900 p-2.5 rounded-lg mt-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-emerald-400 font-mono font-semibold">
                      Recorded ({formatFileSizeMb(recordedAudio.sizeBytes)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecordedAudio(null);
                        setRecordingDuration(0);
                      }}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <audio src={recordedAudio.previewUrl} controls className="h-8 w-full" />
                </div>
              )}
            </div>

            {/* External Audio File Picker */}
            <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl flex flex-col items-center justify-center text-center space-y-3">
              <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-full text-blue-400">
                <Music className="w-6 h-6" />
              </div>
              <div className="text-xs font-medium text-zinc-300">
                Mag-upload ng Audio File (Max 25 MB)
              </div>
              <label className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-blue-400" /> Piliin ang .mp3, .m4a, .wav, .ogg, .webm
                <input
                  type="file"
                  accept="audio/webm,audio/mp3,audio/mpeg,audio/mp4,audio/m4a,audio/ogg,audio/wav,.webm,.mp3,.mp4,.m4a,.ogg,.wav"
                  onChange={handleFileUpload}
                  disabled={isUploadingToR2}
                  className="hidden"
                />
              </label>

              {uploadedAudio && (
                <div className="w-full space-y-2 bg-zinc-900 p-2.5 rounded-lg mt-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-blue-400 font-mono truncate">
                      {uploadedAudio.fileName} ({formatFileSizeMb(uploadedAudio.sizeBytes)} •{' '}
                      {formatDuration(uploadDurationSec)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedAudio(null);
                        setUploadDurationSec(0);
                      }}
                      className="text-zinc-500 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <audio src={uploadedAudio.previewUrl} controls className="h-8 w-full" />
                </div>
              )}
            </div>
          </div>

          {!activePendingAudio && (
            <label className="flex items-center gap-2.5 text-xs text-zinc-400 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={useSampleSound}
                onChange={(e) => setUseSampleSound(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <span>
                Walang sariling recording/file — gumamit na lang ng default ambient sample music
              </span>
            </label>
          )}

          {/* Direct-to-R2 Mobile Upload Progress Indicator (0% - 100%) */}
          {isUploadingToR2 && (
            <div className="p-4 bg-zinc-950 border border-rose-500/40 rounded-xl space-y-2 animate-fade-in">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-rose-300 flex items-center gap-2">
                  <CloudUpload className="w-4 h-4 animate-bounce text-rose-400" />
                  Ina-upload sa Cloudflare R2...
                </span>
                <span className="font-mono text-emerald-400">{uploadProgress}%</span>
              </div>
              <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Background Picture Picker & Preview */}
        <div className="p-6 bg-zinc-900/80 border border-zinc-800 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-rose-400" /> Background Picture ng Post (Opsyonal)
            </div>
            {coverImageUrl && (
              <button
                type="button"
                onClick={() => setCoverImageUrl('')}
                className="text-xs text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Alisin ang Picture
              </button>
            )}
          </div>

          {imageError && (
            <div className="p-3 bg-rose-500/20 border border-rose-500/40 text-rose-300 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{imageError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="space-y-3">
              <label className="w-full py-3 px-4 bg-zinc-950 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-rose-500/50 rounded-xl text-zinc-200 text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-2">
                <Upload className="w-4 h-4 text-rose-400" />
                <span>Mag-upload ng Background Picture</span>
                <input
                  type="file"
                  accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg"
                  onChange={handleBackgroundImageUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  O ilagay ang Image URL:
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={coverImageUrl.startsWith('data:') ? '' : coverImageUrl}
                  onChange={(e) => handleBackgroundUrlChange(e.target.value)}
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            {/* Live Card Background Preview */}
            <div className="relative h-36 rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center">
              <img
                src={coverImageUrl || defaultStoryCover}
                alt="Post background preview"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/60" />
              {coverImageUrl ? (
                coverImageUrl.startsWith('data:image/') && (
                  <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 rounded-full text-[10px] font-bold">
                    Image Ready ✓
                  </span>
                )
              ) : (
                <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 bg-rose-500/20 border border-rose-500/40 text-rose-200 rounded-full text-[10px] font-semibold">
                  Auto Default Cover
                </span>
              )}
              <div className="relative z-10 flex flex-col items-center gap-1.5">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-rose-600 to-amber-600 flex items-center justify-center text-white shadow-lg">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </div>
                <span className="text-[10px] font-semibold text-zinc-200">
                  {coverImageUrl ? 'Preview sa Post' : 'Automatic Default Background'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">
            Script & Timestamps Teaser
          </label>
          <textarea
            rows={4}
            placeholder="[00:00] Pambungad ng kwento..."
            value={script}
            onChange={(e) => setScript(e.target.value)}
            className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 text-sm font-mono focus:outline-none focus:border-rose-500"
          />
        </div>

        <button
          type="submit"
          disabled={isProcessingMedia || isRecording || isUploadingToR2}
          className="w-full py-4 bg-gradient-to-r from-rose-600 via-purple-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 disabled:opacity-50 text-white font-bold text-sm rounded-2xl shadow-xl shadow-rose-950/60 transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {isUploadingToR2
            ? `Ina-upload sa R2 Cloud (${uploadProgress}%)...`
            : isProcessingMedia
            ? 'Binabasa ang Audio File...'
            : isRecording
            ? 'I-stop Muna ang Recording...'
            : 'I-upload sa R2 at I-publish ang Kwento'}
        </button>
      </form>
    </div>
  );
};
