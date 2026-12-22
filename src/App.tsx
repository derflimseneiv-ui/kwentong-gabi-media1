import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  UserProfile,
  AudioStory,
  CreditRequest,
  PayoutRequest,
  AppNotification,
  StoryComment,
  UserAlgorithmProfile,
} from './types';
import { INITIAL_USER, OWNER_PROFILE, INITIAL_STORIES } from './data/mockData';
import {
  getPublicCreatorName,
  parseDurationToSeconds,
  PUBLIC_ADMIN_DISPLAY_NAME,
} from './utils/privacy';
import {
  clearStoryProgress,
  loadStoryProgressMap,
  saveStoryProgress,
  StoryPlaybackProgress,
} from './utils/playbackProgress';
import { exportStoryAsVideo } from './utils/videoExporter';
import { loadAmbiencePrefs, saveAmbiencePrefs } from './utils/ambientAudioEngine';
import { Navigation } from './components/Navigation';
import { FeedView } from './components/FeedView';
import { MatureVaultView } from './components/MatureVaultView';
import { WalletView } from './components/WalletView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ProfileDashboardView } from './components/ProfileDashboardView';
import { AudioPlayer, SLEEP_TIMER_OPTIONS, SleepTimerMode } from './components/AudioPlayer';
import { TipModal } from './components/TipModal';
import { PayoutModal } from './components/PayoutModal';
import { NotificationsModal } from './components/NotificationsModal';
import { NoCreditsModal } from './components/NoCreditsModal';
import { GCashModal } from './components/GCashModal';
import { FooterView } from './components/FooterView';
import { AuthModal } from './components/AuthModal';
import { CreatorProfileModal } from './components/CreatorProfileModal';
import { CommentsModal } from './components/CommentsModal';
import { ShareModal } from './components/ShareModal';
import { AdminChatModal } from './components/AdminChatModal';
import { DirectMessengerView } from './components/DirectMessengerView';
import { PromoDemoModal } from './components/PromoDemoModal';
import { TimedAudioAdToast } from './components/TimedAudioAdToast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Film } from 'lucide-react';
import { getStoryAdMarkers, MIDROLL_GLOBAL_COOLDOWN_MS } from './utils/adMarkers';
import {
  fetchSupabaseStories,
  insertSupabaseStory,
  incrementSupabasePlay,
  fetchSupabaseCreditRequests,
  insertSupabaseCreditRequest,
  fetchSupabasePayoutRequests,
  insertSupabasePayoutRequest,
  fetchSupabaseProfiles,
  upsertSupabaseProfile,
  deleteSupabaseProfile,
  fetchSupabaseNotifications,
  deleteSupabaseStory,
  approveSupabaseCreditRequest,
  rejectSupabaseCreditRequest,
  approveSupabasePayoutRequest,
  rejectSupabasePayoutRequest,
} from './services/supabase';
import {
  extractDeepLinkStoryId,
  safeGetItem,
  safeSetItem,
  safeRemoveItem,
} from './utils/storage';
import {
  isValidWholePhp,
  isValidGcashRef,
  isValidPhMobile,
  normalizeGcashRef,
  sanitizeMediaUrl,
} from './utils/security';

const STORIES_STORAGE_KEY = 'kwentong_gabi_stories_cloud_v2';
const USERS_STORAGE_KEY = 'kwentong_gabi_users_v1';
const CURRENT_USER_STORAGE_KEY = 'kwentong_gabi_current_user_v2';
const CREDIT_REQUESTS_STORAGE_KEY = 'kwentong_gabi_credit_requests_v1';
const PAYOUT_REQUESTS_STORAGE_KEY = 'kwentong_gabi_payout_requests_v1';
const NOTIFICATIONS_STORAGE_KEY = 'kwentong_gabi_notifications_v1';
const LIKES_STORAGE_KEY = 'kwentong_gabi_likes_v1';
const FOLLOWS_STORAGE_KEY = 'kwentong_gabi_follows_v1';
const COMMENTS_STORAGE_KEY = 'kwentong_gabi_comments_v1';
const ALGO_PROFILE_STORAGE_KEY = 'kwentong_gabi_algo_profile_v1';
const PENDING_SYNC_STORIES_KEY = 'kwentong_gabi_pending_stories_v1';
const PROFILE_BACKGROUNDS_STORAGE_KEY = 'kwentong_gabi_profile_bg_v1';
const VALID_TABS = new Set(['feed', 'mature', 'messenger', 'wallet', 'post', 'profile', 'admin']);

function loadSavedProfileBackground(userId: string): string | undefined {
  const raw = safeGetItem(PROFILE_BACKGROUNDS_STORAGE_KEY);
  if (!raw) return undefined;
  try {
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map?.[userId] === 'string' && map[userId] ? map[userId] : undefined;
  } catch {
    return undefined;
  }
}

function saveProfileBackground(userId: string, bgUrl?: string): void {
  let map: Record<string, string> = {};
  const raw = safeGetItem(PROFILE_BACKGROUNDS_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') map = parsed;
    } catch {
      map = {};
    }
  }
  if (bgUrl && bgUrl.trim()) {
    map[userId] = bgUrl.trim();
  } else {
    delete map[userId];
  }
  safeSetItem(PROFILE_BACKGROUNDS_STORAGE_KEY, JSON.stringify(map));
}

function resolveSafeTab(tab: string, isAdmin: boolean): string {
  if (!VALID_TABS.has(tab)) return 'feed';
  if (tab === 'admin' && !isAdmin) return 'feed';
  return tab;
}

export default function App() {
  const [user, setUser] = useState<UserProfile>(() => {
    const saved = safeGetItem(CURRENT_USER_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && parsed.id) {
          return {
            ...INITIAL_USER,
            ...parsed,
            backgroundUrl: parsed.backgroundUrl || loadSavedProfileBackground(parsed.id),
            credits: parsed.credits ?? (parsed.isAdmin ? 9999 : 0),
            earnings: parsed.earnings ?? 0,
            unlockedStoryIds: parsed.unlockedStoryIds || ['story_01'],
          };
        }
      } catch (e) {
        return {
          ...INITIAL_USER,
          backgroundUrl: loadSavedProfileBackground(INITIAL_USER.id),
        };
      }
    }
    return {
      ...INITIAL_USER,
      backgroundUrl: loadSavedProfileBackground(INITIAL_USER.id),
    };
  });

  useEffect(() => {
    safeSetItem(CURRENT_USER_STORAGE_KEY, JSON.stringify(user));
  }, [user]);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAdminChatOpen, setIsAdminChatOpen] = useState(false);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  
  // Modals state
  const [selectedCreator, setSelectedCreator] = useState<{ id: string; name: string; avatar: string } | null>(null);
  const [activeCommentStory, setActiveCommentStory] = useState<AudioStory | null>(null);
  const [activeShareStory, setActiveShareStory] = useState<AudioStory | null>(null);
  const [activeTipStory, setActiveTipStory] = useState<AudioStory | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [stories, setStories] = useState<AudioStory[]>(() => {
    const saved = safeGetItem(STORIES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((s: AudioStory) => ({
            ...s,
            audioUrl: s.audioUrl && !s.audioUrl.startsWith('blob:') ? s.audioUrl : '',
          }));
        }
      } catch (e) {}
    }
    return INITIAL_STORIES;
  });

  const storiesRef = useRef<AudioStory[]>(stories);
  useEffect(() => {
    storiesRef.current = stories;
  }, [stories]);

  // Sync stories, profiles, requests, and notifications with Supabase across phones
  const syncWithSupabase = useCallback(async (manual = false) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (manual) {
        showToast('Offline ka ngayon. Kusang mag-a-upload at mag-sy-sync pagbalik ng internet.');
      }
      return;
    }
    if (manual) setIsSyncing(true);
    try {
      // Retry any posts created while offline
      let pendingIds: string[] = [];
      try {
        const rawPending = safeGetItem(PENDING_SYNC_STORIES_KEY);
        if (rawPending) pendingIds = JSON.parse(rawPending);
      } catch {}

      if (Array.isArray(pendingIds) && pendingIds.length > 0) {
        await upsertSupabaseProfile(user);
        const remainingIds: string[] = [];
        for (const pendingId of pendingIds) {
          const pendingStory = storiesRef.current.find((s) => s.id === pendingId);
          if (!pendingStory) continue;
          const retryRes = await insertSupabaseStory(pendingStory);
          if (retryRes.success) {
            setStories((prev) => prev.map((s) => (s.id === pendingId ? retryRes.story : s)));
          } else {
            remainingIds.push(pendingId);
          }
        }
        safeSetItem(PENDING_SYNC_STORIES_KEY, JSON.stringify(remainingIds));
      }
      const [storiesRes, fetchedProfiles, creditsRes, fetchedPayouts, fetchedNotifs] =
        await Promise.all([
          fetchSupabaseStories(),
          fetchSupabaseProfiles(),
          fetchSupabaseCreditRequests(),
          fetchSupabasePayoutRequests(),
          user.id !== 'guest_listener' ? fetchSupabaseNotifications(user.id) : Promise.resolve([]),
        ]);

      if (storiesRes.error) {
        showToast(`Supabase Stories Error: ${storiesRes.error}`, 8000, 'error');
      } else if (storiesRes.data.length > 0) {
        let currentPendingIds: string[] = [];
        try {
          const rawPending = safeGetItem(PENDING_SYNC_STORIES_KEY);
          if (rawPending) currentPendingIds = JSON.parse(rawPending);
        } catch {}

        setStories((prev) => {
          const mergedMap = new Map<string, AudioStory>();
          storiesRes.data.forEach((s) => mergedMap.set(s.id, s));
          prev.forEach((s) => {
            if (currentPendingIds.includes(s.id) && !mergedMap.has(s.id)) {
              mergedMap.set(s.id, s);
            }
          });
          return Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });

        if (typeof window !== 'undefined') {
          const storyParam = new URLSearchParams(window.location.search).get('story');
          if (storyParam) {
            const match = storiesRes.data.find((s) => s.id === storyParam);
            if (match) {
              setCurrentStory(match);
            }
          }
        }
      }

      if (fetchedProfiles && fetchedProfiles.length > 0) {
        setUsersList((prev) => {
          const mergedMap = new Map<string, UserProfile>();
          prev.forEach((u) => mergedMap.set(u.id, u));
          fetchedProfiles.forEach((p) => {
            const existing = mergedMap.get(p.id);
            mergedMap.set(p.id, existing ? { ...existing, ...p } : p);
          });
          return Array.from(mergedMap.values());
        });

        if (user.id !== 'guest_listener') {
          const cloudMe = fetchedProfiles.find((p) => p.id === user.id);
          if (cloudMe) {
            setUser((prev) => ({
              ...prev,
              ...cloudMe,
              backgroundUrl:
                cloudMe.backgroundUrl ||
                loadSavedProfileBackground(user.id) ||
                prev.backgroundUrl,
              credits: cloudMe.credits,
              isCreator: cloudMe.isCreator,
              creatorStatus: cloudMe.creatorStatus,
            }));
          }
        }
      }

      if (creditsRes.error) {
        showToast(`Supabase Credit Requests Error: ${creditsRes.error}`, 8000, 'error');
      } else {
        setCreditRequests(
          [...creditsRes.data].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
        );
      }

      if (fetchedPayouts && fetchedPayouts.length > 0) {
        setPayoutRequests((prev) => {
          const mergedMap = new Map<string, PayoutRequest>();
          fetchedPayouts.forEach((p) => mergedMap.set(p.id, p));
          prev.forEach((p) => {
            if (!mergedMap.has(p.id)) mergedMap.set(p.id, p);
          });
          return Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
      }

      if (fetchedNotifs && fetchedNotifs.length > 0) {
        setNotifications((prev) => {
          const mergedMap = new Map<string, AppNotification>();
          fetchedNotifs.forEach((n) => mergedMap.set(n.id, n));
          prev.forEach((n) => {
            if (!mergedMap.has(n.id)) mergedMap.set(n.id, n);
          });
          return Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
      }

      if (manual && !storiesRes.error && !creditsRes.error) {
        showToast('Na-refresh at naka-sync na mula sa Supabase!');
      }
    } finally {
      if (manual) setIsSyncing(false);
    }
  }, [user.id]);

  useEffect(() => {
    syncWithSupabase();
  }, [syncWithSupabase]);

  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncWithSupabase();
      }
    };
    const handleOnline = () => {
      syncWithSupabase();
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [syncWithSupabase]);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(stories);
      window.localStorage.setItem(STORIES_STORAGE_KEY, serialized);
    } catch {
      // Fallback: keep compressed cover images; strip oversized unuploaded audio blobs first
      const compactAudio = stories.map((s) => ({
        ...s,
        audioUrl:
          s.audioUrl && s.audioUrl.startsWith('data:') && s.audioUrl.length > 200_000
            ? ''
            : s.audioUrl,
      }));
      try {
        window.localStorage.setItem(STORIES_STORAGE_KEY, JSON.stringify(compactAudio));
      } catch {
        const compactStories = compactAudio.map((s) => ({
          ...s,
          coverImageUrl:
            s.coverImageUrl && s.coverImageUrl.startsWith('data:') && s.coverImageUrl.length > 350_000
              ? undefined
              : s.coverImageUrl,
        }));
        safeSetItem(STORIES_STORAGE_KEY, JSON.stringify(compactStories));
      }
    }
  }, [stories]);

  const [usersList, setUsersList] = useState<UserProfile[]>(() => {
    const saved = safeGetItem(USERS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((u: UserProfile) => ({ ...u, earnings: u.earnings ?? 0 }));
        }
      } catch (e) {}
    }
    return [OWNER_PROFILE];
  });

  useEffect(() => {
    safeSetItem(USERS_STORAGE_KEY, JSON.stringify(usersList));
  }, [usersList]);

  const [creditRequests, setCreditRequests] = useState<CreditRequest[]>(() => {
    const saved = safeGetItem(CREDIT_REQUESTS_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    safeSetItem(CREDIT_REQUESTS_STORAGE_KEY, JSON.stringify(creditRequests));
  }, [creditRequests]);

  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>(() => {
    const saved = safeGetItem(PAYOUT_REQUESTS_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    safeSetItem(PAYOUT_REQUESTS_STORAGE_KEY, JSON.stringify(payoutRequests));
  }, [payoutRequests]);

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    const saved = safeGetItem(NOTIFICATIONS_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    safeSetItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
  }, [notifications]);

  const [likedStoryIds, setLikedStoryIds] = useState<string[]>(() => {
    const saved = safeGetItem(LIKES_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    safeSetItem(LIKES_STORAGE_KEY, JSON.stringify(likedStoryIds));
  }, [likedStoryIds]);

  const [followedCreatorIds, setFollowedCreatorIds] = useState<string[]>(() => {
    const saved = safeGetItem(FOLLOWS_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    safeSetItem(FOLLOWS_STORAGE_KEY, JSON.stringify(followedCreatorIds));
  }, [followedCreatorIds]);

  const [commentsByStory, setCommentsByStory] = useState<Record<string, StoryComment[]>>(() => {
    const saved = safeGetItem(COMMENTS_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return {};
      }
    }
    return {};
  });

  useEffect(() => {
    safeSetItem(COMMENTS_STORAGE_KEY, JSON.stringify(commentsByStory));
  }, [commentsByStory]);

  const [algorithmProfile, setAlgorithmProfile] = useState<UserAlgorithmProfile>(() => {
    const saved = safeGetItem(ALGO_PROFILE_STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return { categoryAffinity: {}, creatorAffinity: {}, playedStoryIds: [] };
      }
    }
    return { categoryAffinity: {}, creatorAffinity: {}, playedStoryIds: [] };
  });

  useEffect(() => {
    safeSetItem(ALGO_PROFILE_STORAGE_KEY, JSON.stringify(algorithmProfile));
  }, [algorithmProfile]);

  const commentsCountByStory = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.keys(commentsByStory).forEach((storyId) => {
      counts[storyId] = commentsByStory[storyId]?.length || 0;
    });
    return counts;
  }, [commentsByStory]);

  const [currentTab, setCurrentTab] = useState<string>('feed');
  const activeTab = resolveSafeTab(currentTab, user.isAdmin);
  const [searchFocusSignal, setSearchFocusSignal] = useState<number>(0);
  const [deepLinkStoryId] = useState<string | null>(() => extractDeepLinkStoryId());
  const [highlightedStoryId, setHighlightedStoryId] = useState<string | null>(() =>
    extractDeepLinkStoryId()
  );
  const deepLinkHandledRef = useRef<boolean>(false);

  useEffect(() => {
    syncWithSupabase();
  }, [activeTab, syncWithSupabase]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isRestrictedTab = activeTab === 'mature' || activeTab === 'admin';
    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = isRestrictedTab ? 'noindex, nofollow' : 'index, follow';
  }, [activeTab]);
  const [currentStory, setCurrentStory] = useState<AudioStory | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackTime, setPlaybackTime] = useState<number>(0);
  const [playbackDuration, setPlaybackDuration] = useState<number>(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [resumeTime, setResumeTime] = useState<number>(0);
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const [sleepMode, setSleepMode] = useState<SleepTimerMode>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [ambienceEnabled, setAmbienceEnabled] = useState<boolean>(() => loadAmbiencePrefs().enabled);
  const [ambienceVolume, setAmbienceVolume] = useState<number>(() => loadAmbiencePrefs().volume);
  const [storyProgressMap, setStoryProgressMap] = useState<Record<string, StoryPlaybackProgress>>(
    () => loadStoryProgressMap()
  );
  const lastProgressSaveRef = useRef<number>(0);

  // Focus & scroll cleanly to deep-linked story (/share/:storyId or ?story=:storyId)
  // Respects existing 18+ age gate and credit unlock rules.
  useEffect(() => {
    if (!deepLinkStoryId || deepLinkHandledRef.current) return;
    const match = stories.find((s) => s.id === deepLinkStoryId);
    if (!match) return;

    deepLinkHandledRef.current = true;
    const isMatureTarget = Boolean(match.isMature) || match.category === 'Mature';
    setHighlightedStoryId(match.id);
    setCurrentTab(isMatureTarget ? 'mature' : 'feed');

    const scrollTimer = window.setTimeout(() => {
      const cardEl = document.querySelector(`[data-story-id="${match.id}"]`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);

    const clearHighlightTimer = window.setTimeout(() => {
      setHighlightedStoryId((prev) => (prev === match.id ? null : prev));
    }, 12000);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearHighlightTimer);
    };
  }, [deepLinkStoryId, stories]);

  // YouTube-style inline Mid-Roll Ad Break state (>= 5 min free stories, 90s global cooldown)
  const [midRollBreak, setMidRollBreak] = useState<{
    storyId: string;
    markerIndex: number;
    totalMarkers: number;
    pausedAtSec: number;
  } | null>(null);
  const midRollTriggeredKeysRef = useRef<Set<string>>(new Set());
  const lastMidRollAtRef = useRef<number>(0);

  // Admin-only video exporter state
  const [exportingStoryId, setExportingStoryId] = useState<string | null>(null);
  const [exportStatusText, setExportStatusText] = useState<string | null>(null);
  const [exportPercent, setExportPercent] = useState<number>(0);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [adTriggerSignal, setAdTriggerSignal] = useState<number>(0);

  const [isNoCreditsModalOpen, setIsNoCreditsModalOpen] = useState(false);
  const [requiredCredits, setRequiredCredits] = useState(0);
  const [isGCashModalOpen, setIsGCashModalOpen] = useState(false);
  const [gcashModalType, setGcashModalType] = useState<'topup' | 'creator_pass'>('topup');
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState(false);

  // Mobile Back button (popstate) & history stack synchronization
  const isHandlingPopStateRef = useRef<boolean>(false);
  const prevModalCountRef = useRef<number>(0);
  const isFeedFilteredRef = useRef<boolean>(false);
  const activeTabRef = useRef<string>(activeTab);
  const currentStoryRef = useRef<AudioStory | null>(currentStory);
  const highlightedStoryIdRef = useRef<string | null>(highlightedStoryId);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    currentStoryRef.current = currentStory;
  }, [currentStory]);

  useEffect(() => {
    highlightedStoryIdRef.current = highlightedStoryId;
  }, [highlightedStoryId]);

  const stopAllAudioSafely = useCallback(() => {
    try {
      window.dispatchEvent(new CustomEvent('kwentonggabi:stop-audio'));
    } catch {
      // Ignore event dispatch failure
    }
    try {
      if (typeof document !== 'undefined') {
        document.querySelectorAll('audio').forEach((audioEl) => {
          try {
            audioEl.pause();
          } catch {
            // Ignore per-element pause errors
          }
        });
      }
    } catch {
      // Ignore DOM lookup error
    }
    setIsPlaying(false);
  }, []);

  const pushFeedGuardHistory = useCallback((kind = 'feed_guard', tabName?: string) => {
    if (typeof window === 'undefined' || isHandlingPopStateRef.current) return;
    try {
      window.history.pushState(
        {
          kwentongGabiFeed: true,
          kwentongGabiGuard: true,
          kgNav: true,
          kind,
          tab: tabName || activeTabRef.current || 'feed',
        },
        '',
        window.location.href || '/'
      );
    } catch {
      // Ignore restricted history API in sandboxed WebViews
    }
  }, []);

  const navigateToTab = useCallback(
    (nextTab: string) => {
      const safeNext = resolveSafeTab(nextTab, user.isAdmin);
      const prevTab = activeTabRef.current;

      if (
        prevTab === 'mature' &&
        safeNext !== 'mature' &&
        (currentStoryRef.current?.isMature || currentStoryRef.current?.category === 'Mature')
      ) {
        stopAllAudioSafely();
        setCurrentStory(null);
      }

      setCurrentTab(safeNext);

      if (typeof window !== 'undefined' && !isHandlingPopStateRef.current && safeNext !== prevTab) {
        pushFeedGuardHistory('tab', safeNext);
      }
    },
    [user.isAdmin, stopAllAudioSafely, pushFeedGuardHistory]
  );

  const handleFocusSearch = useCallback(() => {
    navigateToTab('feed');
    setSearchFocusSignal((prev) => prev + 1);
  }, [navigateToTab]);

  const recoverToFeed = useCallback(() => {
    try {
      exportAbortRef.current?.abort();
    } catch {
      // Ignore abort errors
    }
    stopAllAudioSafely();
    setCurrentStory(null);
    setHighlightedStoryId(null);
    setMidRollBreak(null);
    setIsPromoModalOpen(false);
    setIsNotificationsModalOpen(false);
    setIsAdminChatOpen(false);
    setIsGCashModalOpen(false);
    setIsPayoutModalOpen(false);
    setIsNoCreditsModalOpen(false);
    setActiveTipStory(null);
    setActiveShareStory(null);
    setActiveCommentStory(null);
    setSelectedCreator(null);
    setIsAuthModalOpen(false);
    setCurrentTab('feed');
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('kwentonggabi:close-overlays'));
        window.dispatchEvent(new CustomEvent('kwentonggabi:reset-feed-filters'));
      } catch {
        // Ignore custom event errors
      }
      try {
        window.history.replaceState(
          { kwentongGabiFeed: true, kwentongGabiBase: true, kgNav: true, kind: 'base', tab: 'feed' },
          '',
          '/'
        );
        window.history.pushState(
          {
            kwentongGabiFeed: true,
            kwentongGabiGuard: true,
            kgNav: true,
            kind: 'feed_guard',
            tab: 'feed',
          },
          '',
          '/'
        );
      } catch {
        // Ignore history restrictions
      }
    }
  }, [stopAllAudioSafely]);

  const closeTopModalRef = useRef<() => boolean>(() => false);
  closeTopModalRef.current = () => {
    if (midRollBreak) {
      setMidRollBreak(null);
      return true;
    }
    if (isPromoModalOpen) {
      setIsPromoModalOpen(false);
      return true;
    }
    if (isNotificationsModalOpen) {
      setIsNotificationsModalOpen(false);
      return true;
    }
    if (isAdminChatOpen) {
      setIsAdminChatOpen(false);
      return true;
    }
    if (isGCashModalOpen) {
      setIsGCashModalOpen(false);
      return true;
    }
    if (isPayoutModalOpen) {
      setIsPayoutModalOpen(false);
      return true;
    }
    if (isNoCreditsModalOpen) {
      setIsNoCreditsModalOpen(false);
      return true;
    }
    if (activeTipStory) {
      setActiveTipStory(null);
      return true;
    }
    if (activeShareStory) {
      setActiveShareStory(null);
      return true;
    }
    if (activeCommentStory) {
      setActiveCommentStory(null);
      return true;
    }
    if (selectedCreator) {
      setSelectedCreator(null);
      return true;
    }
    if (isAuthModalOpen) {
      setIsAuthModalOpen(false);
      return true;
    }
    return false;
  };

  const handleBackNavigation = useCallback(() => {
    // 1. Safely pause active audio & Web Audio ambience inside try/catch blocks
    stopAllAudioSafely();

    // 2. Close any card-level drawers (script, share menu, sleep timer) or policy modals
    try {
      window.dispatchEvent(new CustomEvent('kwentonggabi:close-overlays'));
    } catch {
      // Ignore overlay event errors
    }

    // 3. Close any open global modal first
    if (closeTopModalRef.current()) {
      return;
    }

    // 4. Exit any sub-view (including 18+ age-gate prompt / Vault, Wallet, Studio, Profile, Admin, Messenger)
    if (activeTabRef.current !== 'feed') {
      try {
        exportAbortRef.current?.abort();
      } catch {
        // Ignore abort errors
      }
      setCurrentStory(null);
      setHighlightedStoryId(null);
      try {
        window.dispatchEvent(new CustomEvent('kwentonggabi:reset-feed-filters'));
      } catch {
        // Ignore reset filter errors
      }
      setCurrentTab('feed');
      if (typeof window !== 'undefined') {
        try {
          if (window.location.pathname !== '/') {
            window.history.replaceState(
              { kwentongGabiFeed: true, kwentongGabiBase: true, kgNav: true, kind: 'base', tab: 'feed' },
              '',
              '/'
            );
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          // Ignore scroll/history errors
        }
      }
      return;
    }

    // 5. If already on the main feed, dismiss any story focus, deep-link, or active filter/search
    if (
      currentStoryRef.current ||
      highlightedStoryIdRef.current ||
      isFeedFilteredRef.current ||
      (typeof window !== 'undefined' && window.location.pathname !== '/')
    ) {
      setCurrentStory(null);
      setHighlightedStoryId(null);
      try {
        window.dispatchEvent(new CustomEvent('kwentonggabi:reset-feed-filters'));
      } catch {
        // Ignore reset filter errors
      }
      if (typeof window !== 'undefined') {
        try {
          window.history.replaceState(
            { kwentongGabiFeed: true, kwentongGabiBase: true, kgNav: true, kind: 'base', tab: 'feed' },
            '',
            '/'
          );
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
          // Ignore scroll/history errors
        }
      }
    }

    setCurrentTab('feed');
  }, [stopAllAudioSafely]);

  const openModalCount =
    (midRollBreak ? 1 : 0) +
    (isPromoModalOpen ? 1 : 0) +
    (isNotificationsModalOpen ? 1 : 0) +
    (isAdminChatOpen ? 1 : 0) +
    (isGCashModalOpen ? 1 : 0) +
    (isPayoutModalOpen ? 1 : 0) +
    (isNoCreditsModalOpen ? 1 : 0) +
    (activeTipStory ? 1 : 0) +
    (activeShareStory ? 1 : 0) +
    (activeCommentStory ? 1 : 0) +
    (selectedCreator ? 1 : 0) +
    (isAuthModalOpen ? 1 : 0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (openModalCount > prevModalCountRef.current && !isHandlingPopStateRef.current) {
      pushFeedGuardHistory('modal', activeTabRef.current);
    }
    prevModalCountRef.current = openModalCount;
  }, [openModalCount, pushFeedGuardHistory]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const currentPath = window.location.pathname || '/';
    const isKnownPath = currentPath === '/' || /^\/share\/[^/?#]+/i.test(currentPath);
    const safeUrl = isKnownPath
      ? currentPath + window.location.search
      : '/' + window.location.search;

    const ensureGuardEntry = (kind = 'feed_guard') => {
      try {
        const st = window.history.state as { kwentongGabiGuard?: boolean } | null;
        if (!st || !st.kwentongGabiGuard) {
          window.history.pushState(
            {
              kwentongGabiFeed: true,
              kwentongGabiGuard: true,
              kgNav: true,
              kind,
              tab: activeTabRef.current || 'feed',
            },
            '',
            window.location.pathname === '/' ? '/' : window.location.href || '/'
          );
        }
      } catch {
        // Ignore history restrictions
      }
    };

    try {
      window.history.replaceState(
        {
          kwentongGabiFeed: true,
          kwentongGabiBase: true,
          kgNav: true,
          kind: 'base',
          tab: activeTabRef.current,
        },
        '',
        safeUrl
      );
      window.history.pushState(
        {
          kwentongGabiFeed: true,
          kwentongGabiGuard: true,
          kgNav: true,
          kind: deepLinkStoryId ? 'deep_link' : 'feed_trap',
          tab: activeTabRef.current,
        },
        '',
        safeUrl
      );
    } catch {
      // Ignore history restrictions
    }

    const onPopState = () => {
      isHandlingPopStateRef.current = true;
      window.__kgPopStateActive = true;
      try {
        handleBackNavigation();
      } catch {
        recoverToFeed();
      } finally {
        // Always re-push a { kwentongGabiFeed: true } trap entry if we popped back onto base/null
        // so repeated mobile Back presses stay safely on the KwentongGabi feed instead of blanking out
        ensureGuardEntry('feed_guard');
        window.setTimeout(() => {
          isHandlingPopStateRef.current = false;
        }, 0);
        window.setTimeout(() => {
          window.__kgPopStateActive = false;
        }, 120);
      }
    };

    const onPageShow = () => {
      isHandlingPopStateRef.current = false;
      ensureGuardEntry('pageshow_guard');
    };

    const onPushGuard = (evt: Event) => {
      const detail = (evt as CustomEvent<{ kind?: string }>)?.detail;
      pushFeedGuardHistory(detail?.kind || 'overlay');
    };

    const onFilterStateChange = (evt: Event) => {
      const detail = (evt as CustomEvent<{ active?: boolean }>)?.detail;
      isFeedFilteredRef.current = Boolean(detail?.active);
    };

    const onRecoverFeed = () => {
      recoverToFeed();
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('kwentonggabi:push-guard', onPushGuard);
    window.addEventListener('kwentonggabi:feed-filter-state', onFilterStateChange);
    window.addEventListener('kwentonggabi:recover-feed', onRecoverFeed);

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('kwentonggabi:push-guard', onPushGuard);
      window.removeEventListener('kwentonggabi:feed-filter-state', onFilterStateChange);
      window.removeEventListener('kwentonggabi:recover-feed', onRecoverFeed);
    };
  }, [deepLinkStoryId, handleBackNavigation, recoverToFeed, pushFeedGuardHistory]);

  const showToast = (msg: string, durationMs = 4500, variant: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastVariant(variant);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), durationMs);
  };

  const pushNotification = (
    userId: string,
    title: string,
    message: string,
    type: AppNotification['type']
  ) => {
    const newNotif: AppNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      title,
      message,
      type,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const recordAffinityBoost = (story: AudioStory, weight: number, markPlayed = false) => {
    setAlgorithmProfile((prev) => ({
      categoryAffinity: {
        ...prev.categoryAffinity,
        [story.category]: Math.max(0, (prev.categoryAffinity[story.category] || 0) + weight),
      },
      creatorAffinity: {
        ...prev.creatorAffinity,
        [story.creatorId]: Math.max(0, (prev.creatorAffinity[story.creatorId] || 0) + weight),
      },
      playedStoryIds:
        markPlayed && !prev.playedStoryIds.includes(story.id)
          ? [...prev.playedStoryIds, story.id]
          : prev.playedStoryIds,
    }));
  };

  const handlePlayStory = (story: AudioStory) => {
    const saved = storyProgressMap[story.id];
    const nextResume =
      saved && saved.currentTime > 5 && (saved.duration <= 0 || saved.currentTime < saved.duration - 5)
        ? saved.currentTime
        : 0;
    setMidRollBreak(null);
    setResumeTime(nextResume);
    setPlaybackTime(nextResume);
    setPlaybackDuration(0);
    setCurrentStory(story);
    setIsPlaying(true);
    pushFeedGuardHistory('story_focus', activeTabRef.current);
    setStories((prev) =>
      prev.map((s) => (s.id === story.id ? { ...s, playsCount: s.playsCount + 1 } : s))
    );
    incrementSupabasePlay(story.id);
    recordAffinityBoost(story, 1, true);
  };

  const handleContinueAfterAdBreak = useCallback(() => {
    setMidRollBreak(null);
    setIsPlaying(true);
  }, []);

  const handleSeekAudio = useCallback((time: number) => {
    setPlaybackTime(time);
    setSeekRequest((prev) => ({ time, seq: (prev?.seq || 0) + 1 }));
  }, []);

  const handleStopPlaying = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleSelectSleepMode = useCallback((mode: SleepTimerMode) => {
    setSleepMode(mode);
    const opt = SLEEP_TIMER_OPTIONS.find((item) => item.id === mode);
    setSleepRemainingSec(opt?.seconds ?? null);
  }, []);

  const handleToggleAmbience = useCallback(() => {
    setAmbienceEnabled((prev) => {
      const next = !prev;
      saveAmbiencePrefs(next, ambienceVolume);
      return next;
    });
  }, [ambienceVolume]);

  const handleChangeAmbienceVolume = useCallback(
    (vol: number) => {
      const clamped = Math.min(0.45, Math.max(0.05, vol));
      setAmbienceVolume(clamped);
      saveAmbiencePrefs(ambienceEnabled, clamped);
    },
    [ambienceEnabled]
  );

  const handleAdminDownloadVideo = useCallback(
    async (story: AudioStory) => {
      if (!user.isAdmin) {
        showToast('Admin lamang ang may pahintulot mag-download ng video.', 5000, 'error');
        return;
      }
      if (exportingStoryId !== null) return;

      const controller = new AbortController();
      exportAbortRef.current = controller;
      setExportingStoryId(story.id);
      setExportPercent(0);
      setExportStatusText(`Naghahanda ng YouTube video para sa "${story.title}"...`);

      const res = await exportStoryAsVideo({
        story,
        adminId: user.id,
        includeAmbience: ambienceEnabled,
        ambienceVolume,
        signal: controller.signal,
        onProgress: (pct, statusText) => {
          setExportPercent(pct);
          setExportStatusText(statusText);
        },
      });

      exportAbortRef.current = null;
      setExportingStoryId(null);
      setExportStatusText(null);
      setExportPercent(0);

      if (res.mode !== 'cancelled') {
        showToast(res.message, 6000, res.success ? 'success' : 'error');
      } else {
        showToast('Kinansela ang pag-export ng video.');
      }
    },
    [user.isAdmin, user.id, exportingStoryId, ambienceEnabled, ambienceVolume]
  );

  const handleUnlockRequest = (story: AudioStory) => {
    const safePrice = Math.max(0, Math.floor(Number(story.creditPrice) || 0));
    const alreadyUnlocked =
      user.isAdmin || safePrice === 0 || story.isEpisodeOne || user.unlockedStoryIds.includes(story.id);

    if (alreadyUnlocked) {
      handlePlayStory(story);
      return;
    }

    if (user.id === 'guest_listener') {
      setIsAuthModalOpen(true);
      showToast('Mag-log in o mag-sign up muna para makapag-unlock gamit ang Credits.');
      return;
    }

    if (user.credits >= safePrice) {
      setUser((prev) => ({
        ...prev,
        credits: prev.credits - safePrice,
        unlockedStoryIds: prev.unlockedStoryIds.includes(story.id)
          ? prev.unlockedStoryIds
          : [...prev.unlockedStoryIds, story.id],
      }));
      setUsersList((prev) =>
        prev.map((u) => {
          if (u.id === user.id) {
            return {
              ...u,
              credits: u.credits - safePrice,
              unlockedStoryIds: u.unlockedStoryIds.includes(story.id)
                ? u.unlockedStoryIds
                : [...u.unlockedStoryIds, story.id],
            };
          }
          return u;
        })
      );
      handlePlayStory(story);
    } else {
      setRequiredCredits(safePrice);
      setIsNoCreditsModalOpen(true);
    }
  };

  const handleTogglePlay = (story: AudioStory, isUnlocked: boolean) => {
    if (!isUnlocked) {
      handleUnlockRequest(story);
      return;
    }
    if (currentStory?.id === story.id) {
      if (midRollBreak?.storyId === story.id) {
        return;
      }
      if (isPlaying) {
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        setStories((list) =>
          list.map((s) => (s.id === story.id ? { ...s, playsCount: s.playsCount + 1 } : s))
        );
        recordAffinityBoost(story, 1, true);
      }
    } else {
      handlePlayStory(story);
    }
  };

  const handleToggleLike = (storyId: string) => {
    const alreadyLiked = likedStoryIds.includes(storyId);
    const story = stories.find((s) => s.id === storyId);

    setLikedStoryIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== storyId) : [...prev, storyId]
    );
    setStories((prev) =>
      prev.map((s) =>
        s.id === storyId
          ? { ...s, likesCount: Math.max(0, s.likesCount + (alreadyLiked ? -1 : 1)) }
          : s
      )
    );
    if (story && !alreadyLiked) {
      recordAffinityBoost(story, 2);
    }
  };

  const handleToggleFollow = (creatorId: string) => {
    const alreadyFollowing = followedCreatorIds.includes(creatorId);
    setFollowedCreatorIds((prev) =>
      alreadyFollowing ? prev.filter((id) => id !== creatorId) : [...prev, creatorId]
    );
    if (!alreadyFollowing) {
      setAlgorithmProfile((prev) => ({
        ...prev,
        creatorAffinity: {
          ...prev.creatorAffinity,
          [creatorId]: (prev.creatorAffinity[creatorId] || 0) + 3,
        },
      }));
    }
  };

  const handleAddComment = (storyId: string, text: string) => {
    const cleanText = text.trim();
    if (!cleanText) return;

    const newComment: StoryComment = {
      id: `comm_${Date.now()}`,
      storyId,
      userName: user.name,
      userAvatar: user.avatar,
      text: cleanText,
      createdAt: new Date().toISOString(),
    };
    setCommentsByStory((prev) => ({
      ...prev,
      [storyId]: [newComment, ...(prev[storyId] || [])],
    }));

    const story = stories.find((s) => s.id === storyId);
    if (story) {
      recordAffinityBoost(story, 2);
    }
  };

  const handleTipRequest = (story: AudioStory, amount: number) => {
    if (user.id === 'guest_listener') {
      setIsAuthModalOpen(true);
      showToast('Mag-log in o mag-sign up muna bago magpadala ng tip.');
      return;
    }

    if (!isValidWholePhp(amount, 1, 500)) {
      showToast('Hindi balidong tip amount.');
      return;
    }

    if (user.id === story.creatorId) {
      showToast('Hindi maaaring mag-tip sa sarili mong post.');
      return;
    }

    if (user.isAdmin || user.credits >= amount) {
      // Only non-admin paid credits generate withdrawable creator earnings
      const creatorShare = !user.isAdmin ? Math.floor(amount * 0.5) : 0;

      if (!user.isAdmin) {
        setUser((prev) => ({
          ...prev,
          credits: prev.credits - amount,
        }));
      }
      setUsersList((prev) =>
        prev.map((u) => {
          if (!user.isAdmin && u.id === user.id) {
            return { ...u, credits: u.credits - amount };
          }
          if (creatorShare > 0 && u.id === story.creatorId) {
            return { ...u, earnings: (u.earnings ?? 0) + creatorShare };
          }
          return u;
        })
      );
      if (!user.isAdmin) {
        setStories((prev) =>
          prev.map((s) => (s.id === story.id ? { ...s, tipsTotal: s.tipsTotal + amount } : s))
        );
      }
      recordAffinityBoost(story, 3);
      showToast(
        `Matagumpay na naipadala ang tip na ${amount} Credits kay ${getPublicCreatorName(
          story.creatorName,
          story.creatorId
        )}!`
      );
    } else {
      setRequiredCredits(amount);
      setIsNoCreditsModalOpen(true);
    }
  };

  const handleUpgradeFreeCreator = async () => {
    if (user.id === 'guest_listener') {
      setIsAuthModalOpen(true);
      showToast('Mag-log in o mag-sign up muna bago maging Creator.', 5000, 'error');
      return;
    }
    setUser((prev) => ({ ...prev, isCreator: true, creatorStatus: 'approved' as const }));
    setUsersList((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, isCreator: true, creatorStatus: 'approved' as const } : u))
    );
    const updated: UserProfile = { ...user, isCreator: true, creatorStatus: 'approved' };
    await upsertSupabaseProfile(updated);
    showToast('Libre at matagumpay kang naging Creator! Pwede ka nang mag-post at mag-upload ng mga kwento.');
  };

  const handleSubmitCreditRequest = async (
    type: 'topup' | 'creator_pass',
    amount: number,
    senderName: string,
    refNumber: string,
    receiptUrl?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (user.id === 'guest_listener') {
      setIsAuthModalOpen(true);
      const err = 'Mag-log in o mag-sign up muna bago mag-request ng Credit o Creator Pass.';
      showToast(err, 5000, 'error');
      return { success: false, error: err };
    }

    const cleanSender = senderName.trim();
    const cleanRef = normalizeGcashRef(refNumber);
    const finalAmount = type === 'creator_pass' ? 100 : Math.floor(Number(amount));

    if (!cleanSender || !isValidGcashRef(cleanRef)) {
      const err = 'Ilagay ang pangalan ng nagpadala at 9–15 digit Checkout Reference Number.';
      showToast(err, 5000, 'error');
      return { success: false, error: err };
    }

    if (type === 'topup' && !isValidWholePhp(finalAmount, 50, 5000)) {
      const err = 'Minimum top-up ay ₱50.00 hanggang ₱5,000.00.';
      showToast(err, 5000, 'error');
      return { success: false, error: err };
    }

    const duplicateRef =
      creditRequests.some(
        (r) => r.status !== 'Rejected' && r.status !== 'rejected' && normalizeGcashRef(r.gcashRefNumber) === cleanRef
      ) ||
      payoutRequests.some((p) => p.status !== 'Rejected' && normalizeGcashRef(p.referenceNumber) === cleanRef);

    if (duplicateRef) {
      const err = 'Nagamit na ang Reference Number na ito. Bawal ang duplicate request.';
      showToast(err, 5000, 'error');
      return { success: false, error: err };
    }

    setUsersList((prev) => (prev.some((u) => u.id === user.id) ? prev : [...prev, user]));
    await upsertSupabaseProfile(user);

    const newReq: CreditRequest = {
      id: `req_${Date.now()}`,
      userId: user.id,
      userName: user.name,
      type,
      amountPhp: finalAmount,
      creditsRequested: type === 'creator_pass' ? 0 : finalAmount,
      senderName: cleanSender,
      gcashRefNumber: cleanRef,
      receiptUrl: receiptUrl || undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const res = await insertSupabaseCreditRequest(newReq);
    if (!res.success) {
      const exactError = res.error || 'Hindi na-save sa Supabase credit_requests.';
      showToast(`Supabase Error: ${exactError}`, 8000, 'error');
      return { success: false, error: exactError };
    }

    const savedReq: CreditRequest = {
      ...newReq,
      receiptUrl: res.receiptUrl || newReq.receiptUrl,
    };
    setCreditRequests((prev) => [savedReq, ...prev]);
    syncWithSupabase();
    showToast('Naipadala na sa Supabase ang iyong request! Naghihintay ng approval ng Admin.');
    return { success: true };
  };

  const handleApproveRequest = async (requestId: string) => {
    if (!user.isAdmin) {
      showToast('Admin lamang ang may pahintulot mag-approve.', 5000, 'error');
      return;
    }

    const req = creditRequests.find((r) => r.id === requestId);
    if (!req || (req.status !== 'pending' && req.status !== 'Waiting Approval')) return;

    const res = await approveSupabaseCreditRequest(req, user.id);
    if (!res.success) {
      showToast(`Supabase Error: ${res.error || 'Hindi ma-approve sa Supabase.'}`, 8000, 'error');
      return;
    }

    setCreditRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'approved' } : r))
    );

    if (req.type === 'topup') {
      const nextCredits = res.updatedCredits;
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === req.userId
            ? { ...u, credits: nextCredits ?? u.credits + req.creditsRequested }
            : u
        )
      );
      if (user.id === req.userId) {
        setUser((prev) => ({ ...prev, credits: nextCredits ?? prev.credits + req.creditsRequested }));
      }
      pushNotification(
        req.userId,
        'Na-approve ang Credit Payment!',
        `Na-approve na ang iyong web credit checkout na ₱${req.amountPhp}.00 (Ref: ${req.gcashRefNumber}). Pumasok na ang ${req.creditsRequested} Credits sa iyong wallet!`,
        'credit_approved'
      );
      showToast(`Na-approve sa Supabase! Pumasok ang ${req.creditsRequested} Credits kay ${req.userName}.`);
    } else if (req.type === 'creator_pass') {
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === req.userId ? { ...u, isCreator: true, creatorStatus: 'approved' as const } : u
        )
      );
      if (user.id === req.userId) {
        setUser((prev) => ({ ...prev, isCreator: true, creatorStatus: 'approved' }));
      }
      pushNotification(
        req.userId,
        'Na-approve ang Creator Upgrade Pass!',
        `Active Creator ka na ngayon! Maaari ka nang mag-post, kumita ng 70/30 revenue share, at mag-submit ng Payout Request (manual scheduled review).`,
        'creator_approved'
      );
      showToast(`Na-approve sa Supabase ang Creator Upgrade Pass ni ${req.userName}!`);
    }

    syncWithSupabase();
  };

  const handleRejectRequest = async (requestId: string) => {
    if (!user.isAdmin) {
      showToast('Admin lamang ang may pahintulot mag-reject.', 5000, 'error');
      return;
    }

    const req = creditRequests.find((r) => r.id === requestId);
    if (!req || (req.status !== 'pending' && req.status !== 'Waiting Approval')) return;

    const res = await rejectSupabaseCreditRequest(requestId, user.id);
    if (!res.success) {
      showToast(`Supabase Error: ${res.error || 'Hindi ma-reject sa Supabase.'}`, 8000, 'error');
      return;
    }

    setCreditRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'rejected' } : r))
    );
    pushNotification(
      req.userId,
      'Na-reject ang Request',
      `Hindi na-verify ang iyong Checkout Ref: ${req.gcashRefNumber} (₱${req.amountPhp}.00). Makipag-ugnayan sa Admin Inquiries.`,
      'rejected'
    );
    showToast('Na-reject na sa Supabase ang credit request.');
  };

  const handleSubmitPayout = (data: {
    gcashName: string;
    gcashNumber: string;
    amountPhp: number;
    processingFeePhp: number;
    referenceNumber: string;
  }) => {
    if (user.id === 'guest_listener' || (!user.isCreator && !user.isAdmin)) {
      showToast('Mga verified Creator lamang ang maaaring mag-request ng payout.');
      return;
    }

    const cleanName = data.gcashName.trim();
    const cleanPhone = data.gcashNumber.replace(/[\s-]/g, '').trim();
    const cleanRef = normalizeGcashRef(data.referenceNumber);
    const requestedPhp = Math.floor(Number(data.amountPhp));
    const availableEarnings = Math.floor(user.earnings ?? 0);

    if (!cleanName || !isValidPhMobile(cleanPhone) || !isValidGcashRef(cleanRef)) {
      showToast('Ilagay ang totoong GCash Name, 11-digit GCash Number, at 9–15 digit Reference No.');
      return;
    }

    if (!isValidWholePhp(requestedPhp, 50, 100000)) {
      showToast('Minimum payout ay ₱50.00 pataas.');
      return;
    }

    if (requestedPhp > availableEarnings) {
      showToast('Not enough balance! Kulang ang iyong Creator Earnings.');
      return;
    }

    const duplicateRef =
      payoutRequests.some((p) => p.status !== 'Rejected' && normalizeGcashRef(p.referenceNumber) === cleanRef) ||
      creditRequests.some((r) => r.status !== 'Rejected' && normalizeGcashRef(r.gcashRefNumber) === cleanRef);

    if (duplicateRef) {
      showToast('Nagamit na ang Reference Number na ito. Bawal ang duplicate payout request.');
      return;
    }

    setUsersList((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      const updatedUser = { ...user, earnings: availableEarnings - requestedPhp };
      return exists
        ? prev.map((u) => (u.id === user.id ? { ...u, earnings: Math.max(0, (u.earnings ?? 0) - requestedPhp) } : u))
        : [...prev, updatedUser];
    });
    setUser((prev) => ({ ...prev, earnings: Math.max(0, (prev.earnings ?? 0) - requestedPhp) }));

    const newPayout: PayoutRequest = {
      id: `payout_${Date.now()}`,
      userId: user.id,
      userName: user.name,
      gcashName: cleanName,
      gcashNumber: cleanPhone,
      amountPhp: requestedPhp,
      processingFeePhp: 5,
      referenceNumber: cleanRef,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    setPayoutRequests((prev) => [newPayout, ...prev]);
    insertSupabasePayoutRequest(newPayout);
    showToast(`Naipadala na ang Payout Request na ₱${requestedPhp}.00 (Pending Admin Approval).`);
  };

  const handleApprovePayout = (payoutId: string) => {
    if (!user.isAdmin) {
      showToast('Admin lamang ang may pahintulot mag-approve ng payout.');
      return;
    }

    const payout = payoutRequests.find((p) => p.id === payoutId);
    if (!payout || payout.status !== 'Pending') return;

    setPayoutRequests((prev) =>
      prev.map((p) =>
        p.id === payoutId ? { ...p, status: 'Approved', approvedAt: new Date().toISOString() } : p
      )
    );
    approveSupabasePayoutRequest(payoutId, user.id);
    pushNotification(
      payout.userId,
      'Na-approve ang Payout Request!',
      `Na-approve na ni Admin ang iyong payout na ₱${payout.amountPhp}.00 sa GCash ${payout.gcashNumber} (Ref: ${payout.referenceNumber}).`,
      'payout_approved'
    );
    showToast(`Na-approve ang payout ni ${payout.gcashName} (₱${payout.amountPhp}.00)!`);
  };

  const handleSetPayoutPending = (payoutId: string) => {
    if (!user.isAdmin) return;
    // Never revert an already Approved or Rejected payout to prevent duplicate refunds
    setPayoutRequests((prev) =>
      prev.map((p) => (p.id === payoutId && p.status === 'Pending' ? { ...p, status: 'Pending' } : p))
    );
  };

  const handleRejectPayout = (payoutId: string) => {
    if (!user.isAdmin) {
      showToast('Admin lamang ang may pahintulot mag-reject ng payout.');
      return;
    }

    const payout = payoutRequests.find((p) => p.id === payoutId);
    if (!payout || payout.status !== 'Pending') return;

    setPayoutRequests((prev) =>
      prev.map((p) => (p.id === payoutId ? { ...p, status: 'Rejected' } : p))
    );
    rejectSupabasePayoutRequest(payoutId, user.id);

    // Refund held earnings back to creator account (only from Pending status)
    setUsersList((prev) =>
      prev.map((u) => (u.id === payout.userId ? { ...u, earnings: (u.earnings ?? 0) + payout.amountPhp } : u))
    );
    if (user.id === payout.userId) {
      setUser((prev) => ({ ...prev, earnings: (prev.earnings ?? 0) + payout.amountPhp }));
    }

    pushNotification(
      payout.userId,
      'Na-reject ang Payout Request',
      `Ibinalik ang ₱${payout.amountPhp}.00 sa iyong Creator Earnings. Suriin ang Ref No: ${payout.referenceNumber} o mag-message sa Admin Inquiries.`,
      'rejected'
    );
  };

  const handleMarkNotificationsRead = () => {
    setNotifications((prev) =>
      prev.map((n) => (n.userId === user.id ? { ...n, isRead: true } : n))
    );
  };

  const handleDeleteStory = async (storyId: string) => {
    const target = stories.find((s) => s.id === storyId);
    if (!target) return;

    const isAuthorized = user.isAdmin || target.creatorId === user.id;
    if (!isAuthorized) {
      showToast('Ang may-ari ng post at ang Admin lamang ang pwedeng mag-delete nito.', 5000, 'error');
      return;
    }

    setStories((prev) => prev.filter((s) => s.id !== storyId));
    const res = await deleteSupabaseStory(storyId, user.id);
    if (!res.success && res.error) {
      showToast(`Supabase Error sa pag-delete: ${res.error}`, 7000, 'error');
    } else {
      showToast('Matagumpay na natanggal ang post.');
    }
    if (currentStory?.id === storyId) {
      setCurrentStory(null);
      setIsPlaying(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!user.isAdmin) {
      showToast('Admin lamang ang pwedeng magtanggal ng account.', 5000, 'error');
      return;
    }
    setUsersList((prev) => prev.filter((u) => u.id !== userId));
    const res = await deleteSupabaseProfile(userId, user.id);
    if (!res.success && res.error) {
      showToast(`Supabase Error sa pag-delete ng account: ${res.error}`, 6000, 'error');
    } else {
      showToast('Natanggal na ang account sa Supabase.');
    }
  };

  const handlePostStory = async (newStory: Partial<AudioStory>): Promise<boolean> => {
    if (!user.isCreator && !user.isAdmin) {
      showToast('Creator account lang ang pwedeng mag-post.', 5000, 'error');
      return false;
    }

    const rawAudio = newStory.audioUrl;
    const safeAudioUrl = sanitizeMediaUrl(
      rawAudio && !rawAudio.startsWith('blob:') ? rawAudio : undefined,
      'audio'
    );
    if (!safeAudioUrl) {
      showToast('Hindi balido ang napiling audio/video format. Paki-upload muli ang totoong sound file.', 6000, 'error');
      return false;
    }
    const safeCoverUrl = sanitizeMediaUrl(newStory.coverImageUrl, 'image');
    const safeCreditPrice = Math.min(200, Math.max(0, Math.floor(Number(newStory.creditPrice) || 0)));

    const fullStory: AudioStory = {
      id: `story_${Date.now()}`,
      title: (newStory.title || 'Bagong Kwento').trim(),
      creatorId: user.id,
      creatorName: user.isAdmin ? PUBLIC_ADMIN_DISPLAY_NAME : user.name,
      creatorAvatar: user.avatar,
      category: newStory.category || 'Confessions',
      isMature: !!newStory.isMature,
      creditPrice: safeCreditPrice,
      duration: newStory.duration || '05:00',
      audioUrl: safeAudioUrl,
      coverImageUrl: safeCoverUrl,
      script: newStory.script || '[00:00] Kwentong Gabi Audio Narration...',
      playsCount: 0,
      likesCount: 0,
      tipsTotal: 0,
      createdAt: new Date().toISOString(),
    };

    await upsertSupabaseProfile(user);
    const res = await insertSupabaseStory(fullStory);
    if (res.success) {
      setStories((prev) => [res.story, ...prev]);
      navigateToTab(fullStory.isMature ? 'mature' : 'feed');
      syncWithSupabase();
      showToast('Nai-upload sa R2 at naka-sync na sa Supabase para makita sa lahat ng device!');
      return true;
    } else {
      showToast(
        `Supabase Error sa pag-post: ${res.error || 'Hindi ma-insert sa public.stories.'}`,
        9000,
        'error'
      );
      return false;
    }
  };

  const handleUpdateProfileMedia = async (updates: {
    avatar: string;
    backgroundUrl?: string;
  }): Promise<boolean> => {
    const safeAvatar = sanitizeMediaUrl(updates.avatar, 'image') || user.avatar;
    const rawBg = (updates.backgroundUrl || '').trim();
    const safeBg = rawBg ? sanitizeMediaUrl(rawBg, 'image') : undefined;

    if (rawBg && !safeBg) {
      showToast('Hindi balido ang background image URL o format.', 4500, 'error');
      return false;
    }

    const updatedUser: UserProfile = {
      ...user,
      avatar: safeAvatar,
      backgroundUrl: safeBg,
    };

    saveProfileBackground(user.id, safeBg);
    setUser(updatedUser);
    setUsersList((prev) => {
      const idx = prev.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], avatar: safeAvatar, backgroundUrl: safeBg };
        return next;
      }
      return prev;
    });
    setStories((prev) =>
      prev.map((s) => (s.creatorId === user.id ? { ...s, creatorAvatar: safeAvatar } : s))
    );

    if (user.id !== 'guest_listener') {
      const syncRes = await upsertSupabaseProfile(updatedUser);
      if (!syncRes.success) {
        showToast(
          `Na-save locally ang profile, pero may babala sa cloud sync: ${syncRes.error || ''}`,
          6000,
          'error'
        );
        return true;
      }
    }

    showToast('Na-update na ang iyong Profile Avatar at Background!');
    return true;
  };

  const unreadApprovalsCount =
    creditRequests.filter((r) => r.status === 'pending' || r.status === 'Waiting Approval').length +
    payoutRequests.filter((p) => p.status === 'Pending').length;

  const userNotifications = notifications.filter((n) => n.userId === user.id);
  const unreadNotificationsCount = userNotifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navigation
        currentTab={activeTab}
        setCurrentTab={navigateToTab}
        showBackBar={activeTab !== 'feed'}
        backTitle="Bumalik sa KwentongGabi Feed"
        onBack={handleBackNavigation}
        unreadApprovalsCount={unreadApprovalsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        user={user}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onOpenAdminChat={() => setIsAdminChatOpen(true)}
        onOpenNotifications={() => setIsNotificationsModalOpen(true)}
        onFocusSearch={handleFocusSearch}
      />

      <main className="flex-1 pb-32">
        <ErrorBoundary key={activeTab} onRecoverToFeed={recoverToFeed}>
        {activeTab === 'feed' && (
          <FeedView
            stories={stories}
            usersList={usersList}
            user={user}
            searchFocusSignal={searchFocusSignal}
            currentStoryId={currentStory?.id || null}
            highlightedStoryId={highlightedStoryId}
            isPlaying={isPlaying}
            playbackTime={playbackTime}
            playbackDuration={playbackDuration}
            playbackError={playbackError}
            storyProgressMap={storyProgressMap}
            onSeekAudio={handleSeekAudio}
            sleepMode={sleepMode}
            sleepRemainingSec={sleepRemainingSec}
            onSelectSleepMode={handleSelectSleepMode}
            ambienceEnabled={ambienceEnabled}
            ambienceVolume={ambienceVolume}
            onToggleAmbience={handleToggleAmbience}
            onChangeAmbienceVolume={handleChangeAmbienceVolume}
            likedStoryIds={likedStoryIds}
            followedCreatorIds={followedCreatorIds}
            commentsCountByStory={commentsCountByStory}
            algorithmProfile={algorithmProfile}
            onTogglePlay={handleTogglePlay}
            onStopPlaying={handleStopPlaying}
            onUnlockStory={handleUnlockRequest}
            onOpenTip={(story) => setActiveTipStory(story)}
            onDeleteStory={handleDeleteStory}
            onToggleLike={handleToggleLike}
            onToggleFollow={handleToggleFollow}
            onOpenCreatorProfile={(id, name, avatar) => setSelectedCreator({ id, name, avatar })}
            onOpenComments={(story) => setActiveCommentStory(story)}
            onOpenShare={(story) => setActiveShareStory(story)}
            onDownloadVideo={user.isAdmin ? handleAdminDownloadVideo : undefined}
            exportingStoryId={exportingStoryId}
            midRollBreak={midRollBreak}
            onContinueAfterAdBreak={handleContinueAfterAdBreak}
            onOpenPost={() => {
              navigateToTab('post');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenMatureVault={() => {
              navigateToTab('mature');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRefresh={() => syncWithSupabase(true)}
            isSyncing={isSyncing}
          />
        )}

        {/* Admin YouTube-Ready Video Export Live Rendering Modal */}
      {user.isAdmin && exportingStoryId && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="max-w-md w-full bg-[#160a0f] border border-amber-500/50 rounded-3xl p-6 shadow-2xl space-y-4 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-rose-600 via-rose-500 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-950/70 animate-pulse">
              <Film className="w-7 h-7 text-white" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold text-zinc-100">
                YouTube Video Export (1280x720)
              </h2>
              <p className="text-xs text-amber-300/90 font-mono">
                {exportStatusText || 'Nagre-render ng 16:9 video frame at audio track...'}
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400 px-1">
                <span>Progress</span>
                <span className="tabular-nums font-bold text-amber-300">{exportPercent}%</span>
              </div>
              <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-400 transition-[width] duration-150"
                  style={{ width: `${exportPercent}%` }}
                />
              </div>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Huwag isara ang tab na ito habang ginagawa ang video para mabilis at perpektong mai-render ang mga frames.
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  exportAbortRef.current?.abort();
                } catch {}
              }}
              className="w-full min-h-[44px] px-4 py-2.5 bg-zinc-900 hover:bg-rose-600/20 border border-zinc-700 text-zinc-300 hover:text-rose-200 rounded-xl text-xs font-bold transition-colors"
            >
              Cancel Video Export
            </button>
          </div>
        </div>
      )}

      {activeTab === 'messenger' && (
          <DirectMessengerView
            currentUser={user}
            usersList={usersList}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}

        {activeTab === 'mature' && (
          <MatureVaultView
            stories={stories}
            user={user}
            currentStoryId={currentStory?.id || null}
            highlightedStoryId={highlightedStoryId}
            isPlaying={isPlaying}
            playbackTime={playbackTime}
            playbackDuration={playbackDuration}
            playbackError={playbackError}
            storyProgressMap={storyProgressMap}
            onSeekAudio={handleSeekAudio}
            sleepMode={sleepMode}
            sleepRemainingSec={sleepRemainingSec}
            onSelectSleepMode={handleSelectSleepMode}
            ambienceEnabled={ambienceEnabled}
            ambienceVolume={ambienceVolume}
            onToggleAmbience={handleToggleAmbience}
            onChangeAmbienceVolume={handleChangeAmbienceVolume}
            likedStoryIds={likedStoryIds}
            followedCreatorIds={followedCreatorIds}
            commentsCountByStory={commentsCountByStory}
            algorithmProfile={algorithmProfile}
            onTogglePlay={handleTogglePlay}
            onStopPlaying={handleStopPlaying}
            onUnlockStory={handleUnlockRequest}
            onOpenTip={(story) => setActiveTipStory(story)}
            onDeleteStory={handleDeleteStory}
            onToggleLike={handleToggleLike}
            onToggleFollow={handleToggleFollow}
            onOpenCreatorProfile={(id, name, avatar) => setSelectedCreator({ id, name, avatar })}
            onOpenComments={(story) => setActiveCommentStory(story)}
            onOpenShare={(story) => setActiveShareStory(story)}
            onDownloadVideo={user.isAdmin ? handleAdminDownloadVideo : undefined}
            exportingStoryId={exportingStoryId}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletView
            user={user}
            creditRequests={creditRequests}
            payoutRequests={payoutRequests}
            notifications={notifications}
            onOpenGCashModal={(type = 'topup') => {
              setGcashModalType(type);
              setIsGCashModalOpen(true);
            }}
            onOpenPayoutModal={() => setIsPayoutModalOpen(true)}
            onMarkNotificationsRead={handleMarkNotificationsRead}
            onUpgradeFreeCreator={handleUpgradeFreeCreator}
          />
        )}

        {activeTab === 'post' && (
          <CreatorStudioView
            user={user}
            onPostStory={handlePostStory}
            onRequestCreatorPass={handleUpgradeFreeCreator}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileDashboardView
            user={user}
            stories={stories}
            onPlayStory={handlePlayStory}
            onDeleteStory={handleDeleteStory}
            onOpenEditor={() => {
              navigateToTab('post');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenWallet={() => {
              navigateToTab('wallet');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRefresh={() => syncWithSupabase(true)}
            isSyncing={isSyncing}
            onUpdateProfileMedia={handleUpdateProfileMedia}
          />
        )}

        {activeTab === 'admin' && user.isAdmin && (
          <AdminDashboardView
            creditRequests={creditRequests}
            onApproveRequest={handleApproveRequest}
            onRejectRequest={handleRejectRequest}
            payoutRequests={payoutRequests}
            onApprovePayout={handleApprovePayout}
            onSetPayoutPending={handleSetPayoutPending}
            onRejectPayout={handleRejectPayout}
            stories={stories}
            onDeleteStory={handleDeleteStory}
            usersList={usersList}
            onDeleteUser={handleDeleteUser}
            adminId={user.id}
            isAdmin={user.isAdmin}
            onDownloadVideo={handleAdminDownloadVideo}
            exportingStoryId={exportingStoryId}
            onOpenAdminChat={() => setIsAdminChatOpen(true)}
            onOpenMyPosts={() => {
              navigateToTab('profile');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSyncNow={() => syncWithSupabase(true)}
          />
        )}
        </ErrorBoundary>
      </main>

      <FooterView onOpenPromoDemo={() => setIsPromoModalOpen(true)} />

      {/* Admin Single Video Export Progress Pill */}
      {user.isAdmin && exportingStoryId && exportStatusText && (
        <div className="fixed top-24 right-4 z-50 w-72 p-3.5 bg-zinc-950/95 backdrop-blur-xl border border-amber-500/40 rounded-2xl shadow-2xl space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-300">
            <span className="truncate">{exportStatusText}</span>
            <span className="font-mono tabular-nums shrink-0">{exportPercent}%</span>
          </div>
          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-[width] duration-150"
              style={{ width: `${exportPercent}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => exportAbortRef.current?.abort()}
            className="w-full py-1.5 bg-zinc-900 hover:bg-rose-600/20 border border-zinc-700 text-zinc-300 hover:text-rose-200 rounded-lg text-[11px] font-semibold transition-colors"
          >
            Cancel Video Export
          </button>
        </div>
      )}

      <AudioPlayer
        currentStory={currentStory}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        resumeTime={resumeTime}
        seekRequest={seekRequest}
        sleepMode={sleepMode}
        sleepRemainingSec={sleepRemainingSec}
        setSleepMode={setSleepMode}
        setSleepRemainingSec={setSleepRemainingSec}
        ambienceEnabled={ambienceEnabled}
        ambienceVolume={ambienceVolume}
        onPlaybackError={setPlaybackError}
        onTimeProgress={(ct, dur) => {
          setPlaybackTime(ct);
          if (dur > 0) setPlaybackDuration(dur);

          if (!currentStory) return;
          const now = Date.now();
          if (now - lastProgressSaveRef.current >= 1500) {
            lastProgressSaveRef.current = now;
            setStoryProgressMap(saveStoryProgress(currentStory.id, ct, dur));
          }

          // YouTube-style Scheduled Mid-Roll Ad Break Check:
          // - Free public story >= 5 min (300s)
          // - Non-admin user & non-admin/editor tab
          // - Each scheduled marker triggers at most once per story
          // - 90-second global cooldown across stories/sessions
          const effectiveDur = dur > 0 ? dur : parseDurationToSeconds(currentStory.duration);
          const markers = getStoryAdMarkers(currentStory, effectiveDur, user.isAdmin);

          if (
            isPlaying &&
            !midRollBreak &&
            !isHandlingPopStateRef.current &&
            activeTab !== 'admin' &&
            activeTab !== 'post' &&
            markers.length > 0 &&
            now - lastMidRollAtRef.current >= MIDROLL_GLOBAL_COOLDOWN_MS
          ) {
            const hitMarker = markers.find((m) => {
              const key = `${currentStory.id}:${m.index}`;
              if (midRollTriggeredKeysRef.current.has(key)) return false;
              return ct >= m.timeSec && ct <= m.timeSec + 14;
            });

            if (hitMarker) {
              midRollTriggeredKeysRef.current.add(`${currentStory.id}:${hitMarker.index}`);
              lastMidRollAtRef.current = now;
              setIsPlaying(false);
              setMidRollBreak({
                storyId: currentStory.id,
                markerIndex: hitMarker.index,
                totalMarkers: markers.length,
                pausedAtSec: ct,
              });
            }
          }
        }}
        onSleepTimerTriggered={() => {
          showToast('Sleep timer: Dahan-dahang pinatay ang audio.');
        }}
        onEnded={(endedBySleepTimer) => {
          setAdTriggerSignal((prev) => prev + 1);
          if (!currentStory) return;
          setStoryProgressMap(clearStoryProgress(currentStory.id));
          setPlaybackTime(0);

          if (endedBySleepTimer) {
            setIsPlaying(false);
            return;
          }

          const sameTierList = stories.filter((s) => s.isMature === currentStory.isMature);
          const currentIndex = sameTierList.findIndex((s) => s.id === currentStory.id);
          const nextUnlocked = sameTierList
            .slice(currentIndex + 1)
            .find(
              (s) =>
                Boolean(s.audioUrl) &&
                (user.isAdmin ||
                  s.creditPrice === 0 ||
                  s.isEpisodeOne ||
                  user.unlockedStoryIds.includes(s.id))
            );
          if (nextUnlocked) {
            handlePlayStory(nextUnlocked);
            showToast(`Auto Next: Nagpe-play na ang "${nextUnlocked.title}"`);
          } else {
            setIsPlaying(false);
            showToast('Tapos na ang listahan ng mga libreng/unlocked na kwento.');
          }
        }}
      />

      <TimedAudioAdToast
        isPlaying={isPlaying}
        hasActiveAudio={Boolean(currentStory)}
        currentTab={activeTab}
        isAdmin={user.isAdmin || Boolean(midRollBreak)}
        triggerSignal={adTriggerSignal}
      />

      {/* Tip Modal */}
      <TipModal
        isOpen={!!activeTipStory}
        onClose={() => setActiveTipStory(null)}
        story={activeTipStory}
        onSendTip={handleTipRequest}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md px-5 py-3 text-white text-xs font-semibold rounded-xl shadow-2xl text-center ${
            toastVariant === 'error'
              ? 'bg-rose-600 border border-rose-400/50'
              : 'bg-emerald-600 border border-emerald-400/40'
          }`}
        >
          {toastMessage}
        </div>
      )}

      {/* Creator Profile Modal */}
      {selectedCreator && (
        <CreatorProfileModal
          isOpen={!!selectedCreator}
          onClose={() => setSelectedCreator(null)}
          creatorName={selectedCreator.name}
          creatorAvatar={selectedCreator.avatar}
          creatorId={selectedCreator.id}
          currentUser={user}
          stories={stories}
          onPlayStory={handlePlayStory}
          onDeleteStory={handleDeleteStory}
        />
      )}

      {/* Comments Modal */}
      {activeCommentStory && (
        <CommentsModal
          isOpen={!!activeCommentStory}
          onClose={() => setActiveCommentStory(null)}
          story={activeCommentStory}
          comments={commentsByStory[activeCommentStory.id] || []}
          onAddComment={handleAddComment}
        />
      )}

      {/* Share Modal */}
      {activeShareStory && (
        <ShareModal
          isOpen={!!activeShareStory}
          onClose={() => setActiveShareStory(null)}
          story={activeShareStory}
        />
      )}

      {/* Admin Inquiries Chat Modal */}
      <AdminChatModal
        isOpen={isAdminChatOpen}
        onClose={() => setIsAdminChatOpen(false)}
        currentUser={user}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={user}
        usersList={usersList}
        onOpenAdminDashboard={() => {
          navigateToTab('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogin={(loggedInUser) => {
          const { passwordHash: _ph, passwordSalt: _ps, ...cleanUser } = loggedInUser;
          const mergedCleanUser: UserProfile = {
            ...cleanUser,
            backgroundUrl:
              cleanUser.backgroundUrl || loadSavedProfileBackground(cleanUser.id),
          };
          setUser(mergedCleanUser);
          setUsersList((prev) => {
            const filtered = cleanUser.isAdmin
              ? prev.filter(
                  (u) => u.id === cleanUser.id || u.name.trim().toLowerCase() !== 'derfflim'
                )
              : prev;
            const index = filtered.findIndex((u) => u.id === cleanUser.id);
            if (index >= 0) {
              const updated = [...filtered];
              updated[index] = { ...updated[index], ...cleanUser };
              return updated;
            }
            return [cleanUser, ...filtered];
          });
          if (cleanUser.isAdmin) {
            navigateToTab('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          showToast(
            cleanUser.isAdmin
              ? 'Naka-log in bilang Owner/Admin!'
              : `Naka-log in bilang ${cleanUser.name}!`
          );
        }}
        onLogout={() => {
          setUser(INITIAL_USER);
          safeRemoveItem(CURRENT_USER_STORAGE_KEY);
          if (activeTab === 'admin') {
            navigateToTab('feed');
          }
          showToast('Naka-log out na.');
        }}
      />

      <NoCreditsModal
        isOpen={isNoCreditsModalOpen}
        onClose={() => setIsNoCreditsModalOpen(false)}
        onOpenGCashModal={() => {
          setGcashModalType('topup');
          setIsGCashModalOpen(true);
        }}
        requiredCredits={requiredCredits}
        currentCredits={user.credits}
      />

      <GCashModal
        isOpen={isGCashModalOpen}
        onClose={() => setIsGCashModalOpen(false)}
        onSubmitRequest={handleSubmitCreditRequest}
        initialType={gcashModalType}
      />

      <PayoutModal
        isOpen={isPayoutModalOpen}
        onClose={() => setIsPayoutModalOpen(false)}
        userEarnings={user.earnings ?? 0}
        defaultName={user.name}
        onSubmitPayout={handleSubmitPayout}
      />

      <NotificationsModal
        isOpen={isNotificationsModalOpen}
        onClose={() => setIsNotificationsModalOpen(false)}
        notifications={userNotifications}
        onMarkAllRead={handleMarkNotificationsRead}
      />

      <PromoDemoModal
        isOpen={isPromoModalOpen}
        onClose={() => setIsPromoModalOpen(false)}
      />
    </div>
  );
}
