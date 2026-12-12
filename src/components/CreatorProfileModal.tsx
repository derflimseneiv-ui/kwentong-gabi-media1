import React, { useState } from 'react';
import { Trash2, X, ShieldCheck } from 'lucide-react';
import { AudioStory, UserProfile } from '../types';
import { getPublicCreatorName } from '../utils/privacy';

interface CreatorProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  creatorName: string;
  creatorAvatar: string;
  creatorId: string;
  currentUser: UserProfile;
  stories: AudioStory[];
  onPlayStory: (story: AudioStory) => void;
  onDeleteStory: (storyId: string) => void;
}

export const CreatorProfileModal: React.FC<CreatorProfileModalProps> = ({
  isOpen,
  onClose,
  creatorName,
  creatorAvatar,
  creatorId,
  currentUser,
  stories,
  onPlayStory,
  onDeleteStory,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!isOpen) return null;

  const publicCreatorName = getPublicCreatorName(creatorName, creatorId);

  const creatorStories = stories.filter(
    (s) =>
      s.creatorId === creatorId ||
      getPublicCreatorName(s.creatorName, s.creatorId).toLowerCase() ===
        publicCreatorName.toLowerCase()
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-2xl p-6 bg-zinc-900 border border-rose-500/30 rounded-3xl shadow-2xl max-h-[90vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Creator Header */}
        <div className="flex items-center gap-4 mb-6 border-b border-zinc-800 pb-4">
          <img
            src={creatorAvatar}
            alt={publicCreatorName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border-2 border-rose-500 shadow-lg"
          />
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
              {publicCreatorName}
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-[10px] font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Verified Creator
              </span>
            </h2>
            <p className="text-xs text-zinc-400 font-mono">
              {creatorStories.length} Audio Stories Published
            </p>
          </div>
        </div>

        {/* Stories List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider mb-2">
            Mga Kwento ni {publicCreatorName}
          </h3>

          {creatorStories.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              Wala pang nailathalang kwento ang creator na ito.
            </div>
          ) : (
            creatorStories.map((story) => (
              <div
                key={story.id}
                className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-between gap-4 group hover:border-rose-500/40 transition-all"
              >
                <div className="space-y-1 overflow-hidden">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-zinc-900 text-rose-400 rounded text-[9px] font-semibold">
                      {story.category}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">{story.duration}</span>
                  </div>
                  <h4 className="text-sm font-bold text-zinc-100 truncate">{story.title}</h4>
                  <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-mono">
                    <span>🎧 {story.playsCount} plays</span>
                    <span>❤️ {story.likesCount} likes</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      onPlayStory(story);
                      onClose();
                    }}
                    className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow flex items-center gap-1"
                  >
                    Makinig
                  </button>

                  {(currentUser.isAdmin || story.creatorId === currentUser.id) && (
                    confirmDeleteId === story.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            onDeleteStory(story.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors"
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
                        className="p-2 bg-zinc-900 hover:bg-rose-600 text-zinc-400 hover:text-white rounded-xl transition-colors"
                        title="Tanggalin ang Post"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
