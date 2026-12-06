import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { PenSquare, MessageCircle } from 'lucide-react';
import {
  UserProfile,
  AudioStory,
  CreditRequest,
  PayoutRequest,
  AppNotification,
  StoryComment,
  UserAlgorithmProfile,
} from './types';
import { INITIAL_USER, OWNER_PROFILE, INITIAL_STORIES, MOCK_AD_BANNERS } from './data/mockData';
import { Navigation } from './components/Navigation';
import { FeedView } from './components/FeedView';
import { MatureVaultView } from './components/MatureVaultView';
import { WalletView } from './components/WalletView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ProfileDashboardView } from './components/ProfileDashboardView';
import { AudioPlayer } from './components/AudioPlayer';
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
import { safeGetItem, safeSetItem, safeRemoveItem } from './utils/storage';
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
            credits: parsed.credits ?? (parsed.isAdmin ? 9999 : 0),
            earnings: parsed.earnings ?? 0,
            unlockedStoryIds: parsed.unlockedStoryIds || ['story_01'],
          };
        }
      } catch (e) {
        return INITIAL_USER;
      }
    }
    return INITIAL_USER;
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

  useEffect(() => {
    syncWithSupabase();
  }, [currentTab, syncWithSupabase]);
  const [currentStory, setCurrentStory] = useState<AudioStory | null>(() => {
    if (typeof window !== 'undefined') {
      const storyParam = new URLSearchParams(window.location.search).get('story');
      if (storyParam) {
        const match = stories.find((s) => s.id === storyParam);
        if (match) return match;
      }
    }
    return null;
  });
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [adTriggerSignal, setAdTriggerSignal] = useState<number>(0);

  const [isNoCreditsModalOpen, setIsNoCreditsModalOpen] = useState(false);
  const [requiredCredits, setRequiredCredits] = useState(0);
  const [isGCashModalOpen, setIsGCashModalOpen] = useState(false);
  const [gcashModalType, setGcashModalType] = useState<'topup' | 'creator_pass'>('topup');
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] = useState(false);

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
    setCurrentStory(story);
    setIsPlaying(true);
    setStories((prev) =>
      prev.map((s) => (s.id === story.id ? { ...s, playsCount: s.playsCount + 1 } : s))
    );
    incrementSupabasePlay(story.id);
    recordAffinityBoost(story, 1, true);
  };

  const handleStopPlaying = useCallback(() => {
    setIsPlaying(false);
  }, []);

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
      showToast(`Matagumpay na naipadala ang tip na ${amount} Credits kay ${story.creatorName}!`);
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
      const err = 'Ilagay ang totoong GCash Sender Name at 9–15 digit Reference Number.';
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
      const err = 'Nagamit na ang GCash Reference Number na ito. Bawal ang duplicate request.';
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
        `Na-approve na ni Admin ang iyong GCash payment na ₱${req.amountPhp}.00 (Ref: ${req.gcashRefNumber}). Pumasok na ang ${req.creditsRequested} Credits sa iyong wallet!`,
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
        'Na-approve ang Creator Pass!',
        `Active Creator ka na ngayon! Maaari ka nang mag-post, kumita ng 50/50 split, at mag-request ng payout.`,
        'creator_approved'
      );
      showToast(`Na-approve sa Supabase ang Creator Pass ni ${req.userName}!`);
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
      `Hindi na-verify ang iyong GCash Ref: ${req.gcashRefNumber} (₱${req.amountPhp}.00). Makipag-ugnayan sa Admin Inquiries.`,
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
      creatorName: user.name,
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
      setCurrentTab(fullStory.isMature ? 'mature' : 'feed');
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

  const unreadApprovalsCount =
    creditRequests.filter((r) => r.status === 'pending' || r.status === 'Waiting Approval').length +
    payoutRequests.filter((p) => p.status === 'Pending').length;

  const userNotifications = notifications.filter((n) => n.userId === user.id);
  const unreadNotificationsCount = userNotifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navigation
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        unreadApprovalsCount={unreadApprovalsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        user={user}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onOpenAdminChat={() => setIsAdminChatOpen(true)}
        onOpenNotifications={() => setIsNotificationsModalOpen(true)}
      />

      <main className="flex-1 pb-16">
        {currentTab === 'feed' && (
          <FeedView
            stories={stories}
            usersList={usersList}
            user={user}
            currentStoryId={currentStory?.id || null}
            isPlaying={isPlaying}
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
            adBanners={MOCK_AD_BANNERS}
            onRefresh={() => syncWithSupabase(true)}
            isSyncing={isSyncing}
          />
        )}

        {currentTab === 'messenger' && (
          <DirectMessengerView
            currentUser={user}
            usersList={usersList}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}

        {currentTab === 'mature' && (
          <MatureVaultView
            stories={stories}
            user={user}
            currentStoryId={currentStory?.id || null}
            isPlaying={isPlaying}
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
          />
        )}

        {currentTab === 'wallet' && (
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

        {currentTab === 'post' && (
          <CreatorStudioView
            user={user}
            onPostStory={handlePostStory}
            onRequestCreatorPass={handleUpgradeFreeCreator}
          />
        )}

        {currentTab === 'profile' && (
          <ProfileDashboardView
            user={user}
            stories={stories}
            onPlayStory={handlePlayStory}
            onDeleteStory={handleDeleteStory}
            onOpenEditor={() => {
              setCurrentTab('post');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenWallet={() => {
              setCurrentTab('wallet');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRefresh={() => syncWithSupabase(true)}
            isSyncing={isSyncing}
          />
        )}

        {currentTab === 'admin' && user.isAdmin && (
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
            onOpenAdminChat={() => setIsAdminChatOpen(true)}
            onOpenMyPosts={() => {
              setCurrentTab('profile');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSyncNow={() => syncWithSupabase(true)}
          />
        )}
      </main>

      <FooterView onOpenPromoDemo={() => setIsPromoModalOpen(true)} />

      <AudioPlayer
        currentStory={currentStory}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        onEnded={() => {
          setAdTriggerSignal((prev) => prev + 1);
          if (!currentStory) return;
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
        onBack={() => {
          setIsPlaying(false);
          setCurrentStory(null);
          setCurrentTab('feed');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onClose={() => {
          setIsPlaying(false);
          setCurrentStory(null);
        }}
      />

      <TimedAudioAdToast
        isPlaying={isPlaying}
        hasActiveAudio={Boolean(currentStory)}
        currentTab={currentTab}
        triggerSignal={adTriggerSignal}
      />

      {/* Single Bottom Center Red Editor Button */}
      <button
        onClick={() => {
          setCurrentTab('post');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-6 py-3.5 bg-red-600 hover:bg-red-500 text-white rounded-full font-bold text-sm shadow-2xl shadow-red-950/80 flex items-center gap-2 transition-all hover:scale-105 active:scale-95 ${
          currentTab === 'post' ? 'ring-4 ring-red-400/50' : ''
        }`}
        title="Buksan ang Editor"
      >
        <PenSquare className="w-5 h-5" />
        <span>Editor</span>
      </button>

      {/* Fixed Bottom-Left Chat Inquiries & Profile Avatar Buttons */}
      <div className="fixed bottom-5 left-5 z-40 flex flex-col gap-2 items-start">
        <button
          onClick={() => setIsAdminChatOpen(true)}
          className="p-2.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 rounded-2xl shadow-xl shadow-amber-950/50 flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 text-xs font-semibold"
          title="Direct Chat sa Admin (Inquiries)"
        >
          <MessageCircle className="w-4 h-4 text-amber-400" />
          <span className="hidden sm:inline">Inquiries</span>
        </button>

        <button
          onClick={() => {
            setCurrentTab('profile');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="p-1.5 bg-zinc-900/90 hover:bg-zinc-800 border-2 border-rose-500/60 rounded-2xl shadow-2xl shadow-rose-950/60 flex items-center gap-2 group transition-all hover:scale-105 active:scale-95"
          title="Pumunta sa Sariling Dashboard (Mga Original Post Ko)"
        >
          <img
            src={user.avatar}
            alt={user.name}
            className="w-8 h-8 rounded-xl object-cover"
          />
          <span className="hidden sm:inline text-xs font-bold text-zinc-200 pr-2 group-hover:text-white">
            {user.name}
          </span>
        </button>
      </div>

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
          setCurrentTab('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogin={(loggedInUser) => {
          const { passwordHash: _ph, passwordSalt: _ps, ...cleanUser } = loggedInUser;
          setUser(cleanUser);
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
            setCurrentTab('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          showToast(
            cleanUser.isAdmin
              ? `Naka-log in bilang Owner/Admin (${cleanUser.name})!`
              : `Naka-log in bilang ${cleanUser.name}!`
          );
        }}
        onLogout={() => {
          setUser(INITIAL_USER);
          safeRemoveItem(CURRENT_USER_STORAGE_KEY);
          if (currentTab === 'admin') {
            setCurrentTab('feed');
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
