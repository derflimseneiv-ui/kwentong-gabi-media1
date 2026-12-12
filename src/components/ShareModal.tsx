import React, { useState } from 'react';
import { Share2, Copy, Check, X, ExternalLink } from 'lucide-react';
import { AudioStory } from '../types';
import { buildStoryShareUrl } from '../utils/storage';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  story: AudioStory | null;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  story,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const isRestricted =
    Boolean(story?.isMature) ||
    story?.category === 'Mature' ||
    (Boolean(story && story.creditPrice > 0 && !story.isEpisodeOne));

  const shareTitle = !story
    ? 'KwentongGabi - Pinoy Late-Night Audio Stories & Voice Confessions'
    : story.isMature || story.category === 'Mature'
    ? 'Pakinggan ang eksklusibong pang-gabi na kwento sa KwentongGabi!'
    : `Pakinggan ang kwentong "${story.title}" sa KwentongGabi!`;
  const shareUrl = buildStoryShareUrl(story?.id);
  const isPreviewHost = shareUrl.includes('run.app');

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleNativeShare = () => {
    if (navigator.share) {
      navigator.share({
        title: 'KwentongGabi Midnight Radio',
        text: shareTitle,
        url: shareUrl,
      }).catch(() => {});
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md p-6 bg-zinc-900 border border-rose-500/30 rounded-3xl shadow-2xl space-y-5">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-400">
            <Share2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-zinc-100">I-share sa Social Media</h3>
            <p className="text-xs text-zinc-400">
              {isRestricted
                ? 'Safe preview link na naka-protect ang restricted details'
                : 'Ibahagi ang kwentong ito sa Facebook Page o kaibigan'}
            </p>
          </div>
        </div>

        {/* Copy Link Box */}
        <div className="flex items-center justify-between bg-zinc-950 px-4 py-3 rounded-2xl border border-zinc-800">
          <span className="text-xs font-mono text-zinc-300 truncate max-w-[260px]">{shareUrl}</span>
          <button
            onClick={handleCopyLink}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-medium flex items-center gap-1 transition-colors shrink-0 ml-2"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Kopya na!' : 'Kopyahin'}
          </button>
        </div>

        {isPreviewHost && (
          <div className="p-3 bg-amber-950/40 border border-amber-500/30 rounded-2xl text-[11px] text-amber-200 leading-relaxed flex items-start gap-2">
            <ExternalLink className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>Tip sa Messenger:</strong> Kung humingi ng Cookie Check sa Messenger browser, i-tap ang <strong>⋮ -&gt; Open in Chrome/Safari</strong>, o i-deploy ang app sa <strong>Netlify</strong> para diretso bukas kahit sa Messenger.
            </div>
          </div>
        )}

        {/* Social Platforms */}
        <div className="grid grid-cols-2 gap-3">
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 py-3 px-4 bg-blue-600/25 hover:bg-blue-600/35 border border-blue-500/50 text-blue-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Share to Facebook Page</span>
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-4 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            Twitter / X
          </a>
          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareTitle + ' ' + shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-4 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all"
          >
            WhatsApp
          </a>
          <button
            onClick={handleNativeShare}
            className="py-3 px-4 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow transition-all"
          >
            <Share2 className="w-4 h-4" /> Iba pang Apps
          </button>
        </div>
      </div>
    </div>
  );
};
