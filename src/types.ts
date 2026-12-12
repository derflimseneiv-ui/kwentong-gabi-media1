export type Category = 'All' | 'Confessions' | 'Horror' | 'Romance' | 'Mature' | 'Podcasts';

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  avatar: string;
  backgroundUrl?: string;
  credits: number;
  earnings: number;
  isCreator: boolean;
  creatorStatus: 'none' | 'pending' | 'approved';
  referralCode: string;
  referralCount: number;
  unlockedStoryIds: string[];
  isAdmin: boolean;
  passwordHash?: string;
  passwordSalt?: string;
}

export interface AudioStory {
  id: string;
  title: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar: string;
  category: 'Confessions' | 'Horror' | 'Romance' | 'Mature' | 'Podcasts';
  isMature: boolean;
  creditPrice: number; // 0 for free Ep 1
  duration: string; // e.g. "12:45"
  audioUrl: string; // object URL or uploaded url
  coverImageUrl?: string; // background picture for the post card
  script: string;
  playsCount: number;
  likesCount: number;
  tipsTotal: number;
  createdAt: string;
  isEpisodeOne?: boolean;
  dialect?: 'Tagalog' | 'Bisaya' | 'Bisaya/Cebuano' | 'Ilocano';
  mood?: string;
}

export interface CreditRequest {
  id: string;
  userId: string;
  userName: string;
  type: 'topup' | 'creator_pass';
  amountPhp: number;
  creditsRequested: number;
  senderName: string;
  gcashRefNumber: string;
  receiptUrl?: string;
  status: 'pending' | 'approved' | 'rejected' | 'Waiting Approval' | 'Approved' | 'Rejected';
  createdAt: string;
}

export interface PayoutRequest {
  id: string;
  userId: string;
  userName: string;
  gcashName: string;
  gcashNumber: string;
  amountPhp: number; // Min 50 PHP (₱50 pataas)
  processingFeePhp: number; // Creator pays processing fee
  referenceNumber: string; // Real GCash Reference No.
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
  approvedAt?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'credit_approved' | 'creator_approved' | 'payout_approved' | 'rejected';
  isRead: boolean;
  createdAt: string;
}

export interface StoryComment {
  id: string;
  storyId: string;
  userName: string;
  userAvatar: string;
  text: string;
  createdAt: string;
}

export type FeedSortMode = 'for_you' | 'trending' | 'following' | 'latest';

export interface UserAlgorithmProfile {
  categoryAffinity: Record<string, number>;
  creatorAffinity: Record<string, number>;
  playedStoryIds: string[];
}

export interface AdBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaText: string;
  url: string;
  bgColor: string;
}
