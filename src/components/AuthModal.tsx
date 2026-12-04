import React, { useState } from 'react';
import { User, Lock, Mail, X, LogIn, UserPlus, AlertCircle, ShieldCheck } from 'lucide-react';
import { UserProfile } from '../types';
import { OWNER_PROFILE } from '../data/mockData';
import { generateSalt, hashPassword } from '../utils/security';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  usersList: UserProfile[];
  onLogin: (user: UserProfile) => void;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  usersList,
  onLogin,
  onLogout,
}) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const isGuest = currentUser.id === 'guest_listener';

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('Paki-lagay ang pangalan.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Ang password ay dapat hindi bababa sa 6 na characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const isOwnerLoginAttempt =
        cleanName.toLowerCase() === 'flimzkie' || cleanEmail === 'derflimseneiv@gmail.com';

      if (isSignUp) {
        if (isOwnerLoginAttempt) {
          setErrorMsg('Nakareserba ang Owner account. Gamitin ang Log In tab.');
          return;
        }

        const duplicate = usersList.some(
          (u) => !u.isAdmin && u.name.trim().toLowerCase() === cleanName.toLowerCase()
        );
        if (duplicate) {
          setErrorMsg('May nakagawa na ng account gamit ang pangalang ito. Mag-log in na lang.');
          return;
        }

        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);

        const newUser: UserProfile = {
          id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          credits: 0,
          earnings: 0,
          isCreator: false,
          creatorStatus: 'none',
          referralCode: cleanName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) + Math.floor(1000 + Math.random() * 9000),
          referralCount: 0,
          unlockedStoryIds: ['story_01'],
          isAdmin: false,
          passwordHash,
          passwordSalt: salt,
        };

        onLogin(newUser);
        setName('');
        setEmail('');
        setPassword('');
        onClose();
        return;
      }

      // Log In Flow
      if (isOwnerLoginAttempt) {
        if (cleanName.toLowerCase() !== 'flimzkie' || cleanEmail !== 'derflimseneiv@gmail.com') {
          setErrorMsg('Ilagay ang eksaktong Owner username (flimzkie) at email (derflimseneiv@gmail.com).');
          return;
        }

        const existingOwner = usersList.find((u) => u.id === OWNER_PROFILE.id || u.isAdmin) || OWNER_PROFILE;

        if (existingOwner.passwordHash && existingOwner.passwordSalt) {
          const attemptedHash = await hashPassword(password, existingOwner.passwordSalt);
          if (attemptedHash !== existingOwner.passwordHash) {
            setErrorMsg('Maling Owner password. Hindi pinayagan ang pag-access.');
            return;
          }
          onLogin(existingOwner);
        } else {
          // First-run Owner password claim so Owner sets their real password once
          const salt = generateSalt();
          const passwordHash = await hashPassword(password, salt);
          const claimedOwner: UserProfile = {
            ...OWNER_PROFILE,
            ...existingOwner,
            isAdmin: true,
            isCreator: true,
            creatorStatus: 'approved',
            passwordHash,
            passwordSalt: salt,
          };
          onLogin(claimedOwner);
        }

        setName('');
        setEmail('');
        setPassword('');
        onClose();
        return;
      }

      const existingAccount = usersList.find(
        (u) => !u.isAdmin && u.name.trim().toLowerCase() === cleanName.toLowerCase()
      );

      if (!existingAccount) {
        setErrorMsg('Walang nahanap na account na ganyan. Mag-sign up muna.');
        return;
      }

      if (existingAccount.passwordHash && existingAccount.passwordSalt) {
        const attemptedHash = await hashPassword(password, existingAccount.passwordSalt);
        if (attemptedHash !== existingAccount.passwordHash) {
          setErrorMsg('Maling password. Pakisubukan muli.');
          return;
        }
        onLogin(existingAccount);
      } else {
        // Legacy account without stored password hash: bind password on first sign-in
        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);
        onLogin({ ...existingAccount, passwordHash, passwordSalt: salt });
      }

      setName('');
      setEmail('');
      setPassword('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md p-6 bg-zinc-900 border border-rose-500/30 rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-zinc-100">
              {isSignUp ? 'Mag-sign Up sa KwentongGabi' : 'Log In sa Account'}
            </h3>
            <p className="text-xs text-zinc-400">
              {isSignUp ? 'Gumawa ng bagong listener o creator account (walang email confirmation)' : 'I-access ang iyong profile at wallet'}
            </p>
          </div>
        </div>

        {/* Current logged in status */}
        <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-xl mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={currentUser.avatar} alt={currentUser.name} className="w-10 h-10 rounded-full object-cover border border-rose-500/30" />
            <div>
              <div className="text-sm font-bold text-zinc-100 flex items-center gap-1.5">
                {currentUser.name}
                {currentUser.isAdmin && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-300 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Owner
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">
                {isGuest
                  ? 'Hindi pa naka-log in (Guest Mode)'
                  : `Credits: ${currentUser.credits} • Earnings: ₱${currentUser.earnings ?? 0}${currentUser.isCreator ? ' • Creator' : ''}`}
              </div>
            </div>
          </div>
          {!isGuest && (
            <button
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-lg text-xs font-semibold transition-colors"
            >
              Log Out
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-500/20 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Pangalan / Username</label>
            <div className="relative">
              <User className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                required
                placeholder="Hal. flimzkie o Juan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
              <input
                type="email"
                required
                placeholder="Hal. derflimseneiv@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
              <input
                type="password"
                required
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-sm focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setErrorMsg(null);
              }}
              className="text-rose-400 hover:underline"
            >
              {isSignUp ? 'May account na? Mag-log in' : 'Wala pang account? Mag-sign up'}
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
          >
            {isSignUp ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
            {isSubmitting ? 'Sinusuri...' : isSignUp ? 'Gumawa ng Bagong Account (Sign Up)' : 'Mag-log In'}
          </button>
        </form>
      </div>
    </div>
  );
};
