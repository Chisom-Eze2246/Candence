import { useState, type FormEvent } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, Eye, EyeOff, Lock, Mail, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { User } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../../services/supabase';
import { MascotAvatar } from './MascotAvatar';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: User) => void;
}

const GoogleLogo = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

export const AuthModal = ({ isOpen, onClose, onAuthSuccess }: AuthModalProps) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState(false);

  if (!isOpen) return null;
  const configured = isSupabaseConfigured();

  const switchMode = (signUp: boolean) => {
    setIsSignUp(signUp);
    setResetMode(false);
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!configured) {
      setError('Cloud database not connected. Add your Supabase keys to enable live accounts.');
      return;
    }
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    // New accounts need 8+ characters; existing accounts made with 6 or 7 can still sign in.
    if (isSignUp && password.trim().length < 8) {
      setError('Please use a password of at least 8 characters.');
      return;
    }
    if (!isSignUp && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const { data, error: err } = await signUpWithEmail(email.trim(), password.trim());
        if (err) throw err;
        if (data?.session && data?.user) {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
          setSuccess('Account created successfully! Welcome to Candence.');
          onAuthSuccess(data.user);
          setTimeout(onClose, 1200);
        } else if (data?.user) {
          confetti({ particleCount: 30, spread: 40, origin: { y: 0.6 } });
          setSuccess(
            'Account created! Please check your email to confirm your account, then sign in.',
          );
          setIsSignUp(false);
        }
      } else {
        const { data, error: err } = await signInWithEmail(email.trim(), password.trim());
        if (err) throw err;
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        setSuccess('Welcome back to Candence!');
        if (data?.user) {
          onAuthSuccess(data.user);
          setTimeout(onClose, 1200);
        }
      }
    } catch (err) {
      const message = (err as Error).message || '';
      const lower = message.toLowerCase();
      if (lower.includes('email not confirmed')) {
        setError('Please verify your email before signing in. Check your inbox and spam folder.');
      } else if (lower.includes('invalid login credentials')) {
        setError('Incorrect email or password. Please double check and try again.');
      } else if (lower.includes('already registered')) {
        setError('An account with this email already exists. Switching you to Sign In.');
        setIsSignUp(false);
      } else {
        setError(message || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!configured) {
      setError('Cloud database not connected. Add your Supabase keys to enable live accounts.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter the email address you signed up with.');
      return;
    }
    setLoading(true);
    try {
      const { error: err } = await sendPasswordReset(email.trim());
      if (err) throw err;
      setSuccess(
        'If there is an account for that email, a reset link is on its way. Check your inbox and spam folder.',
      );
    } catch (err) {
      const message = ((err as Error).message || '').toLowerCase();
      setError(
        message.includes('rate') || message.includes('seconds')
          ? 'Too many reset emails in a short time. Please wait a minute and try again.'
          : 'We could not send the reset email. Please try again in a moment.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const { error: err } = await signInWithGoogle();
      if (err) throw err;
    } catch (err) {
      console.warn('Google sign-in error:', err);
      const message = (err as Error).message || '';
      if (
        message.includes('provider is not enabled') ||
        message.includes('disabled') ||
        message.includes('unsupported')
      ) {
        setError(
          'Google login is being configured in Supabase. You can sign up with email and password right now!',
        );
      } else {
        setError(message || 'Google sign-in failed. Please use email and password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const tabClass = (active: boolean) =>
    `py-2 text-xs font-semibold rounded-lg transition-all ${
      active ? 'bg-wine text-white shadow-sm' : 'text-stone hover:text-ink'
    }`;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
      <div className="relative w-full max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-8 space-y-6 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          aria-label="Close authentication dialog"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <MascotAvatar size="md" />
          </div>
          <h3 className="text-2xl font-bold tracking-tight text-ink">
            {resetMode ? 'Reset your password' : isSignUp ? 'Create your account' : 'Welcome to Candence'}
          </h3>
          <p className="text-xs text-stone max-w-xs mx-auto">
            {resetMode
              ? 'Enter your email and we will send you a link to choose a new password.'
              : isSignUp
              ? 'Save your habits, routines, and AI coach history across devices.'
              : 'Sign in to access your personal life operating system.'}
          </p>
        </div>

        {!resetMode && (
        <div className="grid grid-cols-2 p-1 rounded-xl bg-parchment border border-mist">
          <button type="button" onClick={() => switchMode(false)} className={tabClass(!isSignUp)}>
            Sign In
          </button>
          <button type="button" onClick={() => switchMode(true)} className={tabClass(isSignUp)}>
            Create Account
          </button>
        </div>
        )}

        {error && (
          <div role="alert" className="p-3.5 rounded-xl bg-danger/10 border border-danger/20 flex items-start gap-2.5 text-xs text-danger">
            <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}
        {success && (
          <div role="status" className="p-3.5 rounded-xl bg-success/10 border border-success/30 flex items-start gap-2.5 text-xs text-ink">
            <CircleCheck className="w-4 h-4 shrink-0 mt-0.5 text-success" />
            <span className="leading-relaxed">{success}</span>
          </div>
        )}

        {resetMode ? (
          <form onSubmit={handleReset} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="auth-reset-email" className="text-xs text-stone flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>Email Address</span>
              </label>
              <input
                id="auth-reset-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-white bg-wine hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? <span className="animate-pulse">Sending...</span> : <span>Send Reset Link</span>}
            </button>
            <button
              type="button"
              onClick={() => switchMode(false)}
              className="w-full text-sm font-semibold text-wine hover:opacity-80"
            >
              Back to Sign In
            </button>
          </form>
        ) : (
        <>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="auth-email-input" className="text-xs text-stone flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" />
              <span>Email Address</span>
            </label>
            <input
              id="auth-email-input"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="auth-password-input"
              className="text-xs text-stone flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Password</span>
            </label>
            <div className="relative">
              <input
                id="auth-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignUp ? "At least 8 characters" : "Your password"}
                className="w-full pl-4 pr-11 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone hover:text-ink transition-colors rounded-lg focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {!isSignUp && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true);
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-xs font-semibold text-wine hover:opacity-80"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-white bg-wine hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <span className="animate-pulse">Processing...</span>
            ) : (
              <>
                <span>{isSignUp ? 'Create Account' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-mist w-full" />
          <span className="bg-paper px-3 text-[11px] text-stone uppercase tracking-wider absolute">
            or continue with
          </span>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl border border-mist bg-paper hover:bg-parchment text-ink text-xs font-semibold flex items-center justify-center gap-2.5 transition-all shadow-2xs hover:border-wine"
        >
          <GoogleLogo />
          <span>Continue with Google</span>
        </button>
        </>
        )}

        <div className="pt-2 text-center border-t border-mist">
          <p className="text-[12px] text-stone inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-wine/70" />
            <span>Your personal data and plans are encrypted and isolated to your account.</span>
          </p>
        </div>
      </div>
    </div>
  );
};
