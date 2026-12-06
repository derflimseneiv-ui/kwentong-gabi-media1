import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, X, ArrowLeft, Search, User, ShieldAlert, Sparkles, Check } from 'lucide-react';
import { UserProfile } from '../types';
import { safeGetItem, safeSetItem } from '../utils/storage';

interface DirectMessage {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
}

interface DirectMessengerViewProps {
  currentUser: UserProfile;
  usersList: UserProfile[];
  onOpenAuth: () => void;
}

const DIRECT_MESSAGES_STORAGE_KEY = 'kwentong_gabi_direct_messages_v1';

export const DirectMessengerView: React.FC<DirectMessengerViewProps> = ({
  currentUser,
  usersList,
  onOpenAuth,
}) => {
  const [messages, setMessages] = useState<DirectMessage[]>(() => {
    const saved = safeGetItem(DIRECT_MESSAGES_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [
      {
        id: 'msg_welcome',
        senderId: '00000000-0000-4000-a000-000000000001',
        recipientId: currentUser.id,
        text: 'Kumusta! Maligayang pagdating sa KwentongGabi Messenger. Dito pwede kayong mag-chat nang direkta sa bawat isa!',
        createdAt: new Date().toISOString(),
      },
    ];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    safeSetItem(DIRECT_MESSAGES_STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  const otherUsers = usersList.filter((u) => u.id !== currentUser.id);
  const filteredUsers = otherUsers.filter((u) =>
    u.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedPeer = usersList.find((u) => u.id === selectedPeerId);

  const currentChatMessages = messages.filter(
    (m) =>
      (m.senderId === currentUser.id && m.recipientId === selectedPeerId) ||
      (m.senderId === selectedPeerId && m.recipientId === currentUser.id)
  ).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  useEffect(() => {
    if (selectedPeerId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentChatMessages.length, selectedPeerId]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean || !selectedPeerId) return;

    if (currentUser.id === 'guest_listener') {
      onOpenAuth();
      return;
    }

    const newMsg: DirectMessage = {
      id: `dm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: currentUser.id,
      recipientId: selectedPeerId,
      text: clean,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
  };

  if (currentUser.id === 'guest_listener') {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-6 animate-fade-in">
        <div className="w-20 h-20 bg-rose-500/10 border border-rose-500/30 rounded-full flex items-center justify-center mx-auto text-rose-400">
          <MessageSquare className="w-10 h-10" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-zinc-100">Messenger Login Required</h2>
          <p className="text-xs text-zinc-400">
            Mag-log in o mag-sign up muna para magsimulang mag-chat sa mga paborito mong creators at listeners.
          </p>
        </div>
        <button
          onClick={onOpenAuth}
          className="px-6 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
        >
          Mag-log in / Mag-sign up
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-2 sm:px-4 py-4 pb-28 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-12 bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl h-[72vh] min-h-[500px]">
        {/* Left Sidebar: Conversations List */}
        <div
          className={`${
            selectedPeerId ? 'hidden md:flex' : 'flex'
          } md:col-span-5 flex-col bg-zinc-950/60 border-r border-zinc-800`}
        >
          <div className="p-4 border-b border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-rose-500" /> Messenger
              </h2>
              <span className="text-[10px] font-mono text-emerald-400 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 rounded-full">
                Online
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Hanapin ang user o creator..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/50">
            {filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">Walang nahanap na user.</div>
            ) : (
              filteredUsers.map((peer) => {
                const peerMessages = messages.filter(
                  (m) =>
                    (m.senderId === currentUser.id && m.recipientId === peer.id) ||
                    (m.senderId === peer.id && m.recipientId === currentUser.id)
                );
                const lastMsg = peerMessages[peerMessages.length - 1];
                const isSelected = selectedPeerId === peer.id;

                return (
                  <div
                    key={peer.id}
                    onClick={() => setSelectedPeerId(peer.id)}
                    className={`p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-rose-600/15 border-l-4 border-rose-500' : 'hover:bg-zinc-900/80'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={peer.avatar}
                        alt={peer.name}
                        className="w-11 h-11 rounded-2xl object-cover border border-zinc-700"
                      />
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-zinc-950 rounded-full" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-zinc-100 truncate flex items-center gap-1.5">
                          <span>{peer.name}</span>
                          {peer.isCreator && (
                            <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 text-[9px] rounded font-semibold">
                              Creator
                            </span>
                          )}
                          {peer.isAdmin && (
                            <span className="px-1.5 py-0.2 bg-rose-500/20 text-rose-300 text-[9px] rounded font-semibold">
                              Admin
                            </span>
                          )}
                        </div>
                        {lastMsg && (
                          <span className="text-[10px] text-zinc-500 shrink-0">
                            {new Date(lastMsg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {lastMsg ? lastMsg.text : 'I-click para magsimulang mag-chat...'}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Chat Room */}
        <div
          className={`${
            !selectedPeerId ? 'hidden md:flex' : 'flex'
          } md:col-span-7 flex-col bg-zinc-900/90 relative`}
        >
          {selectedPeer ? (
            <>
              {/* Chat Header */}
              <div className="p-3.5 bg-zinc-950/80 border-b border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedPeerId(null)}
                    className="md:hidden p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <img
                    src={selectedPeer.avatar}
                    alt={selectedPeer.name}
                    className="w-9 h-9 rounded-xl object-cover border border-rose-500/40"
                  />
                  <div>
                    <div className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                      <span>{selectedPeer.name}</span>
                      {selectedPeer.isCreator && (
                        <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 text-[9px] rounded font-semibold">
                          Creator
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-emerald-400 font-mono">Active ngayon</div>
                  </div>
                </div>
              </div>

              {/* Messages Body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-zinc-950/40 to-transparent">
                {currentChatMessages.length === 0 ? (
                  <div className="py-16 text-center space-y-2">
                    <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/30 rounded-full flex items-center justify-center mx-auto text-rose-400">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div className="text-xs font-medium text-zinc-300">
                      Wala pang mensahe sa pagitan ninyo ni {selectedPeer.name}.
                    </div>
                    <p className="text-[11px] text-zinc-500">Magsimula nang mag-chat sa ibaba!</p>
                  </div>
                ) : (
                  currentChatMessages.map((msg) => {
                    const isMe = msg.senderId === currentUser.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1`}
                      >
                        <div
                          className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-md ${
                            isMe
                              ? 'bg-rose-600 text-white rounded-br-none'
                              : 'bg-zinc-800 text-zinc-100 rounded-bl-none border border-zinc-700/60'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="text-[9px] font-mono text-zinc-500 px-1">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input Bar */}
              <form onSubmit={handleSendMessage} className="p-3 bg-zinc-950 border-t border-zinc-800 flex items-center gap-2">
                <input
                  type="text"
                  placeholder={`Mag-mensahe kay ${selectedPeer.name}...`}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 focus:outline-none focus:border-rose-500"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="p-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl shadow-lg transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-16 h-16 bg-zinc-800/80 border border-zinc-700 rounded-2xl flex items-center justify-center text-rose-400 shadow-inner">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h3 className="text-sm font-bold text-zinc-200">Pumili ng ka-chat sa kaliwa</h3>
              <p className="text-xs text-zinc-500 max-w-xs">
                Maaari kang makipag-usap nang direkta sa sinumang user o creator na parang Facebook Messenger!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
