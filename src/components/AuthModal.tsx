import React, { useState } from 'react';
import {
  User,
  Lock,
  Mail,
  X,
  LogIn,
  UserPlus,
  AlertCircle,
  ShieldCheck,
  Check,
  Sparkles,
  Tag,
  Eye,
  EyeOff,
  ShieldAlert,
} from 'lucide-react';
import { UserProfile } from '../types';
import { OWNER_PROFILE } from '../data/mockData';
import { generateSalt, hashPassword } from '../utils/security';
import {
  loginSupabaseProfile,
  lookupSupabaseProfile,
  registerSupabaseProfile,
  upsertSupabaseProfile,
} from '../services/supabase';

const OWNER_ALIASES = new Set([
  'derfflim',
  'derflim',
  'flimzkie',
  'derflimsenein@gmaill.com',
  'derflimsenein@gmail.com',
  'derflimseneiv@gmail.com',
  'derflimseneiv@gmaill.com',
]);

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  usersList: UserProfile[];
  onLogin: (user: UserProfile) => void;
  onLogout: () => void;
  onOpenAdminDashboard?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  usersList,
  onLogin,
  onLogout,
  onOpenAdminDashboard,
}) => {
  const [isSignUp, setIsSignUp] = useState(false);
  // Log In fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  // Sign Up fields
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [signUpReferral, setSignUpReferral] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const isGuest = currentUser.id === 'guest_listener';

  const resetForm = () => {
    setLoginIdentifier('');
    setLoginPassword('');
    setShowLoginPassword(false);
    setSignUpName('');
    setSignUpEmail('');
    setSignUpPassword('');
    setShowSignUpPassword(false);
    setSignUpReferral('');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const identifier = loginIdentifier.trim();
    const password = loginPassword;

    if (!identifier) {
      setErrorMsg('Ilagay ang iyong Username o Email.');
      return;
    }
    if (!password) {
      setErrorMsg('Ilagay ang iyong Password.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Primary path: verify credentials securely on the backend server
      const serverLogin = await loginSupabaseProfile(identifier, password);
      if (serverLogin.success && serverLogin.profile) {
        onLogin(serverLogin.profile);
        resetForm();
        onClose();
        return;
      }

      if (!serverLogin.fallbackRequired) {
        setErrorMsg(serverLogin.error || 'Maling username/email o password.');
        return;
      }

      // 2. Fallback path (only when server service-role route returns 503/unavailable)
      const lower = identifier.toLowerCase();
      const isOwnerAttempt = OWNER_ALIASES.has(lower);

      if (isOwnerAttempt) {
        const cloudOwner =
          (await lookupSupabaseProfile('derfflim')) ||
          (await lookupSupabaseProfile('flimzkie'));

        const saltToUse = cloudOwner?.passwordSalt || OWNER_PROFILE.passwordSalt || '';
        const hashToUse = cloudOwner?.passwordHash || OWNER_PROFILE.passwordHash || '';
        const attemptedHash = saltToUse ? await hashPassword(password, saltToUse) : '';
        const matchesCanonical =
          OWNER_PROFILE.passwordSalt && OWNER_PROFILE.passwordHash
            ? (await hashPassword(password, OWNER_PROFILE.passwordSalt)) === OWNER_PROFILE.passwordHash
            : false;

        if (attemptedHash !== hashToUse && !matchesCanonical) {
          setErrorMsg('Maling Owner password. Pakisubukang muli.');
          return;
        }

        const validOwner: UserProfile = {
          ...OWNER_PROFILE,
          ...(cloudOwner || {}),
          id: OWNER_PROFILE.id,
          name: 'derfflim',
          email: 'derflimsenein@gmaill.com',
          isAdmin: true,
          isCreator: true,
          creatorStatus: 'approved',
          credits: Math.max(9999, cloudOwner?.credits || 9999),
          passwordHash: OWNER_PROFILE.passwordHash,
          passwordSalt: OWNER_PROFILE.passwordSalt,
        };
        await upsertSupabaseProfile(validOwner);
        const { passwordHash: _ph, passwordSalt: _ps, ...cleanOwner } = validOwner;
        onLogin(cleanOwner);
        resetForm();
        onClose();
        return;
      }

      // Normal user fallback login
      let matchedUser = usersList.find(
        (u) =>
          !u.isAdmin &&
          (u.name.trim().toLowerCase() === lower || (u.email && u.email.trim().toLowerCase() === lower))
      );

      if (!matchedUser) {
        matchedUser = (await lookupSupabaseProfile(identifier)) || undefined;
      }

      if (!matchedUser) {
        setErrorMsg(
          `Walang nahanap na account para sa "${identifier}". Pindutin ang "Sign Up (Gumawa)" tab sa itaas para makagawa ng bagong account.`
        );
        return;
      }

      if (matchedUser.passwordHash && matchedUser.passwordSalt) {
        const attemptedHash = await hashPassword(password, matchedUser.passwordSalt);
        if (attemptedHash !== matchedUser.passwordHash) {
          setErrorMsg('Maling password. Pakisuri at subukang muli.');
          return;
        }
        const { passwordHash: _ph, passwordSalt: _ps, ...cleanMatched } = matchedUser;
        onLogin(cleanMatched);
      } else {
        if (matchedUser.isAdmin) {
          setErrorMsg('Maling Admin password.');
          return;
        }
        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);
        const updated = { ...matchedUser, passwordHash, passwordSalt: salt };
        await upsertSupabaseProfile(updated);
        const { passwordHash: _ph, passwordSalt: _ps, ...cleanUpdated } = updated;
        onLogin(cleanUpdated);
      }

      resetForm();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Nagkaroon ng problema sa pag-log in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = signUpName.trim();
    const cleanEmail = signUpEmail.trim().toLowerCase();
    const password = signUpPassword;

    if (!cleanName || cleanName.length < 2) {
      setErrorMsg('Pangalan ay dapat hindi bababa sa 2 characters.');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMsg('Maglagay ng balidong Email Address (hal. juan@gmail.com).');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Ang password ay dapat 6 na characters pataas.');
      return;
    }

    if (OWNER_ALIASES.has(cleanName.toLowerCase()) || OWNER_ALIASES.has(cleanEmail)) {
      setErrorMsg('Nakareserba ang Owner account. Gamitin ang Log In tab.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Check local duplicates
      const localDup = usersList.some(
        (u) =>
          !u.isAdmin &&
          (u.name.trim().toLowerCase() === cleanName.toLowerCase() ||
            (u.email && u.email.trim().toLowerCase() === cleanEmail))
      );
      if (localDup) {
        setErrorMsg('May nakarehistro nang account gamit ang pangalan o email na ito. Mag-Log In na lamang.');
        return;
      }

      // 2. Check live Supabase duplicates
      const liveNameDup = await lookupSupabaseProfile(cleanName);
      if (liveNameDup) {
        setErrorMsg('May gumagamit na ng username na ito sa database. Pumili ng iba o mag-Log In.');
        return;
      }

      const liveEmailDup = await lookupSupabaseProfile(cleanEmail);
      if (liveEmailDup) {
        setErrorMsg('May nakarehistro nang account gamit ang email na ito. Mag-Log In na lamang.');
        return;
      }

      // 3. Prepare new user profile (server hashes password; client hash included only for 503 fallback)
      const salt = generateSalt();
      const passwordHash = await hashPassword(password, salt);

      const cleanLetters = cleanName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'USER';
      const referralCode = `${cleanLetters}${Math.floor(1000 + Math.random() * 9000)}`;

      const newUser: UserProfile = {
        id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        email: cleanEmail,
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        credits: 0,
        earnings: 0,
        isCreator: false,
        creatorStatus: 'none',
        referralCode,
        referralCount: 0,
        unlockedStoryIds: ['story_01'],
        isAdmin: false,
        passwordHash,
        passwordSalt: salt,
      };

      // 4. Register to Supabase database
      const regRes = await registerSupabaseProfile(newUser, password);
      if (!regRes.success) {
        setErrorMsg(regRes.error || 'Hindi ma-save ang account sa Supabase. Pakisubukan muli.');
        return;
      }

      const { passwordHash: _ph, passwordSalt: _ps, ...fallbackClean } = newUser;
      const createdProfile = regRes.profile || fallbackClean;
      setSuccessMsg(`Matagumpay na nagawa ang account ni ${cleanName}!`);

      onLogin(createdProfile);
      setTimeout(() => {
        resetForm();
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Nagkaroon ng problema sa paggawa ng account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md p-5 sm:p-6 bg-zinc-900 border border-rose-500/30 rounded-3xl shadow-2xl max-h-[92vh] overflow-y-auto space-y-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-zinc-400 hover:text-zinc-100 rounded-xl hover:bg-zinc-800 transition-colors"
          title="Isara"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon & Title */}
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-rose-600/20 to-amber-600/20 border border-rose-500/30 rounded-2xl text-rose-400 shrink-0">
            {isSignUp ? <UserPlus className="w-6 h-6" /> : <LogIn className="w-6 h-6" />}
          </div>
          <div>
            <h3 className="text-lg font-bold text-zinc-100">
              {isSignUp ? 'Gumawa ng Bagong Account' : 'Mag-Log In sa KwentongGabi'}
            </h3>
            <p className="text-xs text-zinc-400">
              {isSignUp
                ? 'Makinig, mag-unlock ng kwento, o maging creator'
                : 'I-access ang iyong profile, wallet, at mga kwento'}
            </p>
          </div>
        </div>

        {/* Current logged in status badge */}
        <div className="p-3.5 bg-zinc-950 border border-zinc-800 rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-9 h-9 rounded-xl object-cover border border-rose-500/40 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-100 flex items-center gap-1.5 truncate">
                  <span>{currentUser.isAdmin ? 'KwentongGabi Admin' : currentUser.name}</span>
                  {currentUser.isAdmin && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-300 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                      <ShieldCheck className="w-3 h-3 text-amber-400" /> Owner
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400 font-mono truncate">
                  {isGuest
                    ? 'Hindi pa naka-log in (Guest Listener)'
                    : `Credits: ${currentUser.credits} • Earnings: ₱${currentUser.earnings ?? 0}${
                        currentUser.isCreator ? ' • Creator' : ''
                      }`}
                </div>
              </div>
            </div>
            {!isGuest && (
              <button
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 border border-rose-500/30 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-all shrink-0"
              >
                Log Out
              </button>
            )}
          </div>

          {!isGuest && currentUser.isAdmin && onOpenAdminDashboard && (
            <button
              type="button"
              onClick={() => {
                onOpenAdminDashboard();
                onClose();
              }}
              className="w-full py-2 px-3 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Buksan ang Admin Dashboard</span>
            </button>
          )}
        </div>

        {/* Clear Tab Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-950 border border-zinc-800 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(false);
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              !isSignUp
                ? 'bg-rose-600 text-white shadow-md shadow-rose-950/60'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Mag-Log In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(true);
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              isSignUp
                ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-md shadow-rose-950/60'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Sign Up (Gumawa)</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3 bg-rose-950/50 border border-rose-500/50 rounded-2xl text-xs text-rose-200 flex items-start gap-2.5 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMsg && (
          <div className="p-3 bg-emerald-950/50 border border-emerald-500/50 rounded-2xl text-xs text-emerald-200 flex items-start gap-2.5 animate-fade-in">
            <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed font-semibold">{successMsg}</span>
          </div>
        )}

        {/* Form Content */}
        {!isSignUp ? (
          /* ============================================================ */
          /* LOG IN FORM                                                  */
          /* ============================================================ */
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Pangalan / Username o Email
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Hal. juan_creator o juan@gmail.com"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-rose-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-rose-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 p-0.5 text-zinc-500 hover:text-zinc-200 transition-colors"
                  title={showLoginPassword ? 'Itago ang password' : 'Ipakita ang password'}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-rose-950/60 transition-all flex items-center justify-center gap-2 mt-2"
            >
              <LogIn className="w-4 h-4" />
              <span>{isSubmitting ? 'Sinusuri ang account...' : 'Mag-Log In'}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(true);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="text-xs text-rose-400 hover:underline inline-flex items-center gap-1 font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Wala pang account? Gumawa dito (Sign Up)</span>
              </button>
            </div>
          </form>
        ) : (
          /* ============================================================ */
          /* SIGN UP FORM                                                 */
          /* ============================================================ */
          <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Pangalan / Display Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  required
                  placeholder="Hal. Juan Dela Cruz o ListenerGirl"
                  value={signUpName}
                  onChange={(e) => setSignUpName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-rose-500 transition-colors"
                />
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">Ito ang makikita ng iba sa iyong profile at comment.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type="email"
                  required
                  placeholder="Hal. juan@gmail.com"
                  value={signUpEmail}
                  onChange={(e) => setSignUpEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-rose-500 transition-colors"
                />
              </div>
              <p className="text-[11px] text-zinc-500 mt-1">Gagamitin mo rin ito sa pag-log in.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type={showSignUpPassword ? 'text' : 'password'}
                  required
                  placeholder="Hindi bababa sa 6 na characters"
                  value={signUpPassword}
                  onChange={(e) => setSignUpPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-rose-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowSignUpPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 p-0.5 text-zinc-500 hover:text-zinc-200 transition-colors"
                  title={showSignUpPassword ? 'Itago ang password' : 'Ipakita ang password'}
                >
                  {showSignUpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Referral Code (Opsyonal)
              </label>
              <div className="relative">
                <Tag className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Hal. KWENTO2026"
                  value={signUpReferral}
                  onChange={(e) => setSignUpReferral(e.target.value.toUpperCase())}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-rose-500 transition-colors font-mono uppercase"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-500 hover:to-amber-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-rose-950/60 transition-all flex items-center justify-center gap-2 mt-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Ginagawa ang account...' : 'Gumawa ng Bagong Account'}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(false);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className="text-xs text-rose-400 hover:underline inline-flex items-center gap-1 font-semibold"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>May account na? Mag-Log In dito</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
