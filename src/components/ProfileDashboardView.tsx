import React, { useState } from 'react';
import {
  User,
  Play,
  Trash2,
  Mic,
  Wallet,
  Heart,
  Headphones,
  Coins,
  ShieldCheck,
  Sparkles,
  Flame,
  RefreshCw,
} from 'lucide-react';
import { AudioStory, UserProfile } from '../types';
import defaultStoryCover from '../assets/images/default_story_reader_1796286475267.jpg';

interface ProfileDashboardViewProps {
  user: UserProfile;
  stories: AudioStory[];
  onPlayStory: (story: AudioStory) => void;
  onDeleteStory: (storyId: string) => void;
  onOpenEditor: () => void;
  onOpenWallet: () => void;
  onRefresh?: () => void;
  isSyncing?: boolean;
}

export const ProfileDashboardView: React.FC<ProfileDashboardViewProps> = ({
  user,
  stories,
  onPlayStory,
  onDeleteStory,
  onOpenEditor,
  onOpenWallet,
  onRefresh,
  isSyncing = false,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Strictly show ONLY original posts created by the logged-in user
  const myOriginalPosts = stories.filter(
    (s) =>
      s.creatorId === user.id ||
      s.creatorName.trim().toLowerCase() === user.name.trim().toLowerCase()
  );

  const totalPlays = myOriginalPosts.reduce((sum, s) => sum + (s.playsCount || 0), 0);
  const totalLikes = myOriginalPosts.reduce((sum, s) => sum + (s.likesCount || 0), 0);
  const totalTips = myOriginalPosts.reduce((sum, s) => sum + (s.tipsTotal || 0), 0);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-32 space-y-6 animate-fade-in">
      {/* Personal Profile Banner */}
      <div className="p-6 md:p-8 bg-gradient-to-br from-zinc-900 via-zinc-900 to-rose-950/30 border border-rose-500/30 rounded-3xl shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-56 h-56 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <img
              src={user.avatar}
              alt={user.isAdmin ? 'KwentongGabi Admin' : user.name}
              className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-cover border-2 border-rose-500 shadow-lg shrink-0"
            />
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl md:text-2xl font-black text-zinc-100">
                  {user.isAdmin ? 'KwentongGabi Admin' : user.name}
                </h1>
                {user.isAdmin ? (
                  <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Owner
                  </span>
                ) : user.isCreator ? (
                  <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Creator
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 bg-zinc-800 text-zinc-300 rounded-full text-[11px] font-medium flex items-center gap-1">
                    <User className="w-3 h-3" /> Listener
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Sariling Dashboard • Mga Original Post Mo Lamang ({myOriginalPosts.length})
              </p>
              <div className="flex items-center gap-3 text-xs font-mono">
                <span className="text-rose-300">Credits: {user.credits}</span>
                <span className="text-zinc-600">•</span>
                <span className="text-emerald-400 font-bold">Earnings: ₱{user.earnings ?? 0}.00</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenEditor}
              className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-1.5 transition-all"
            >
              <Mic className="w-4 h-4" /> Mag-post ng Bago
            </button>
            <button
              onClick={onOpenWallet}
              className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <Wallet className="w-4 h-4 text-emerald-400" /> Wallet
            </button>
          </div>
        </div>
      </div>

      {/* Personal Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-[11px] text-zinc-400">Original Posts</div>
          <div className="text-xl font-black text-zinc-100 mt-0.5">{myOriginalPosts.length}</div>
        </div>
        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Headphones className="w-3.5 h-3.5 text-rose-400" /> Total Plays
          </div>
          <div className="text-xl font-black text-zinc-100 mt-0.5">{totalPlays}</div>
        </div>
        <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-2xl">
          <div className="text-[11px] text-zinc-400 flex items-center gap-1">
            <Heart className="w-3.5 h-3.5 text-rose-400" /> Total Likes
          </div>
          <div className="text-xl font-black text-zinc-100 mt-0.5">{totalLikes}</div>
        </div>
        <div className="p-4 bg-zinc-900 border border-emerald-500/20 rounded-2xl">
          <div className="text-[11px] text-emerald-400 flex items-center gap-1">
            <Coins className="w-3.5 h-3.5" /> Tips Received
          </div>
          <div className="text-xl font-black text-emerald-300 mt-0.5">{totalTips} Cr</div>
        </div>
      </div>

      {/* Original Posts List (ONLY user's own posts) */}
      <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
            <Mic className="w-4 h-4 text-rose-500" /> Mga Original Post Ko
          </h2>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isSyncing}
                className="px-2.5 py-1 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title="I-refresh ang iyong mga posts mula sa cloud"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-rose-400' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
            <span className="text-xs text-zinc-400 font-mono">{myOriginalPosts.length} posts</span>
          </div>
        </div>

        {myOriginalPosts.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-zinc-300">Wala ka pang original post.</p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              I-click ang "Mag-post ng Bago" o ang pulang Editor button sa baba para gumawa ng sarili mong audio story.
            </p>
            <button
              onClick={onOpenEditor}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-lg transition-colors"
            >
              <Mic className="w-4 h-4" /> Gumawa ng Unang Post
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {myOriginalPosts.map((story) => (
              <div
                key={story.id}
                className="p-4 bg-zinc-950 border border-zinc-800 hover:border-rose-500/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={story.coverImageUrl || defaultStoryCover}
                    alt={story.title}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover border border-zinc-800 shrink-0"
                  />

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 bg-zinc-900 text-rose-400 rounded text-[10px] font-semibold">
                        {story.category}
                      </span>
                      {story.isMature && (
                        <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded text-[10px] font-bold flex items-center gap-0.5">
                          <Flame className="w-2.5 h-2.5" /> 18+
                        </span>
                      )}
                      <span className="text-[11px] text-zinc-400 font-mono">{story.duration}</span>
                      <span className="text-[11px] text-amber-400 font-mono">
                        {story.creditPrice === 0 ? 'Free' : `${story.creditPrice} Cr`}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-zinc-100 truncate">{story.title}</h3>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-mono">
                      <span>🎧 {story.playsCount} plays</span>
                      <span>❤️ {story.likesCount} likes</span>
                      <span>💰 {story.tipsTotal} Cr tips</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => onPlayStory(story)}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Pakinggan
                  </button>

                  {confirmDeleteId === story.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          onDeleteStory(story.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors"
                      >
                        Sigurado? Delete
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs transition-colors"
                      >
                        Hindi
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(story.id)}
                      className="p-2 bg-zinc-900 hover:bg-rose-600 text-zinc-400 hover:text-white rounded-xl border border-zinc-800 transition-colors"
                      title="Tanggalin ang Original Post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
