import React, { useState } from 'react';
import { MessageSquare, Send, X, ShieldAlert, User } from 'lucide-react';
import { UserProfile } from '../types';

interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  isAdmin: boolean;
  createdAt: string;
}

interface AdminChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
}

export const AdminChatModal: React.FC<AdminChatModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      senderName: 'KwentongGabi Admin',
      text: 'Mabuting gabi! May katanungan ka ba tungkol sa Creator Upgrade Pass (₱100) o web credit top-up (merchant checkout)? Mag-mensahe lamang dito.',
      isAdmin: true,
      createdAt: '2026-03-01T20:00:00Z',
    },
  ]);
  const [inputMsg, setInputMsg] = useState('');

  if (!isOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      senderName: currentUser.isAdmin ? 'KwentongGabi Admin' : currentUser.name,
      text: inputMsg.trim(),
      isAdmin: currentUser.isAdmin,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMsg('');

    // Simulate auto reply from admin after 1 second if sent by regular user
    if (!currentUser.isAdmin) {
      setTimeout(() => {
        const adminReply: ChatMessage = {
          id: `admin_reply_${Date.now()}`,
          senderName: 'KwentongGabi Admin',
          text: `Salamat sa mensahe, ${currentUser.name}! Natanggap na namin ang iyong katanungan at susuriin ito sandali.`,
          isAdmin: true,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, adminReply]);
      }, 1200);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg p-6 bg-zinc-900 border border-amber-500/30 rounded-3xl shadow-2xl max-h-[85vh] flex flex-col">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 border-b border-zinc-800 pb-3">
          <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-zinc-100">Direct Chat sa Admin (Inquiries)</h3>
            <p className="text-xs text-zinc-400">Makipag-ugnayan sa KwentongGabi Admin para sa Creator Upgrade Pass at merchant checkout</p>
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`p-3.5 rounded-2xl max-w-[85%] space-y-1 ${
                m.isAdmin
                  ? 'bg-amber-950/40 border border-amber-500/30 text-amber-200 ml-0'
                  : 'bg-zinc-800 text-zinc-100 ml-auto'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                <span className="font-bold text-zinc-300">{m.senderName}</span>
                <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <p className="text-xs leading-relaxed">{m.text}</p>
            </div>
          ))}
        </div>

        {/* Input Form */}
        <form onSubmit={handleSend} className="flex gap-2 shrink-0 pt-2 border-t border-zinc-800">
          <input
            type="text"
            placeholder="I-type ang iyong katanungan sa admin..."
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            className="flex-1 px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white rounded-xl text-xs font-semibold shadow flex items-center gap-1 transition-colors"
          >
            <Send className="w-3.5 h-3.5" /> Ipadala
          </button>
        </form>
      </div>
    </div>
  );
};
