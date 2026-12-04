import React, { useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { AudioStory, StoryComment } from '../types';

interface CommentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  story: AudioStory;
  comments: StoryComment[];
  onAddComment: (storyId: string, text: string) => void;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  isOpen,
  onClose,
  story,
  comments,
  onAddComment,
}) => {
  const [newComment, setNewComment] = useState('');

  if (!isOpen) return null;

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    onAddComment(story.id, newComment.trim());
    setNewComment('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg p-6 bg-zinc-900 border border-rose-500/30 rounded-3xl shadow-2xl max-h-[85vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 border-b border-zinc-800 pb-3">
          <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-100">Mga Komento ({comments.length})</h3>
            <p className="text-xs text-zinc-400 truncate max-w-xs">{story.title}</p>
          </div>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
          {comments.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              Wala pang komento. Ikaw ang mauna!
            </div>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="p-3 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-start gap-3">
                <img
                  src={c.userAvatar}
                  alt={c.userName}
                  className="w-8 h-8 rounded-full object-cover border border-rose-500/30 shrink-0"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-200">{c.userName}</span>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{c.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add Comment Input */}
        <form onSubmit={handleAddComment} className="flex gap-2 shrink-0 pt-2 border-t border-zinc-800">
          <input
            type="text"
            placeholder="Mag-iwan ng komento..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className="flex-1 px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow flex items-center gap-1 transition-colors"
          >
            <Send className="w-3.5 h-3.5" /> Isulat
          </button>
        </form>
      </div>
    </div>
  );
};
