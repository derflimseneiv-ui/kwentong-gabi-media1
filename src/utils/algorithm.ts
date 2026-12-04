import { AudioStory, FeedSortMode, UserAlgorithmProfile } from '../types';

interface RankStoriesParams {
  stories: AudioStory[];
  mode: FeedSortMode;
  followedCreatorIds: string[];
  likedStoryIds: string[];
  commentsCountByStory: Record<string, number>;
  algorithmProfile: UserAlgorithmProfile;
}

function getAgeHours(createdAt: string): number {
  const ts = new Date(createdAt).getTime();
  if (isNaN(ts)) return 48;
  return Math.max(0, (Date.now() - ts) / (1000 * 60 * 60));
}

export function computeEngagementScore(
  story: AudioStory,
  commentsCount: number
): number {
  const playsScore = story.playsCount * 0.04;
  const likesScore = story.likesCount * 0.5;
  const commentsScore = commentsCount * 2.5;
  const tipsScore = story.tipsTotal * 0.35;
  return playsScore + likesScore + commentsScore + tipsScore;
}

export function computeTrendingScore(
  story: AudioStory,
  commentsCount: number
): number {
  const engagement = computeEngagementScore(story, commentsCount);
  const ageHours = getAgeHours(story.createdAt);
  // Gravity time-decay so fresh active posts rise quickly
  return (engagement + 20) / Math.pow(ageHours + 2, 0.85);
}

export function computeForYouScore(
  story: AudioStory,
  params: Omit<RankStoriesParams, 'stories' | 'mode'>
): number {
  const commentsCount = params.commentsCountByStory[story.id] || 0;
  const engagement = computeEngagementScore(story, commentsCount);
  const ageHours = getAgeHours(story.createdAt);

  // Recency boost: brand new creator uploads surface right away
  const recencyBoost = 160 / Math.pow(ageHours + 2, 1.05);

  // Personalization signals from user's listening, liking & tipping behavior
  const catAffinity = (params.algorithmProfile.categoryAffinity[story.category] || 0) * 12;
  const creatorAffinity = (params.algorithmProfile.creatorAffinity[story.creatorId] || 0) * 15;
  const followBoost = params.followedCreatorIds.includes(story.creatorId) ? 65 : 0;

  // Discovery boost for unplayed content; slight penalty if already played & liked
  const hasPlayed = params.algorithmProfile.playedStoryIds.includes(story.id);
  const hasLiked = params.likedStoryIds.includes(story.id);
  const discoveryAdjustment = !hasPlayed ? 22 : hasLiked ? -12 : -5;

  // Free Episode 1 gentle onboarding boost for new listeners
  const freeIntroBoost = story.creditPrice === 0 || story.isEpisodeOne ? 10 : 0;

  return (
    engagement * 0.35 +
    recencyBoost +
    catAffinity +
    creatorAffinity +
    followBoost +
    discoveryAdjustment +
    freeIntroBoost
  );
}

export function rankStories({
  stories,
  mode,
  followedCreatorIds,
  likedStoryIds,
  commentsCountByStory,
  algorithmProfile,
}: RankStoriesParams): AudioStory[] {
  const list = [...stories];

  if (mode === 'latest') {
    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  if (mode === 'trending') {
    return list.sort((a, b) => {
      const scoreB = computeTrendingScore(b, commentsCountByStory[b.id] || 0);
      const scoreA = computeTrendingScore(a, commentsCountByStory[a.id] || 0);
      return scoreB - scoreA;
    });
  }

  if (mode === 'following') {
    const followedOnly = list.filter((s) => followedCreatorIds.includes(s.creatorId));
    return followedOnly.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  // Default: 'for_you' personalized ranking algorithm
  return list.sort((a, b) => {
    const scoreB = computeForYouScore(b, {
      followedCreatorIds,
      likedStoryIds,
      commentsCountByStory,
      algorithmProfile,
    });
    const scoreA = computeForYouScore(a, {
      followedCreatorIds,
      likedStoryIds,
      commentsCountByStory,
      algorithmProfile,
    });
    return scoreB - scoreA;
  });
}
