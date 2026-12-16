import { useEffect, useState, type FormEvent } from 'react';
import { CircleAlert, CircleCheck, Eye, EyeOff, Lock, X } from 'lucide-react';
import { updatePassword } from '../../services/supabase';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Opens after someone follows the password reset link from their email. */
export const ResetPasswordModal = ({ isOpen, onClose }: ResetPasswordModalProps) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setConfirm('');
      setError(null);
      setDone(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.trim().length < 8) {
      setError('Please use a password of at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { error: err } = await updatePassword(password);
      if (err) throw err;
      setDone(true);
    } catch (err) {
      const message = ((err as Error).message || '').toLowerCase();
      if (message.includes('different from the old')) {
        setError('Please choose a password you have not used before.');
      } else if (message.includes('session') || message.includes('expired') || message.includes('jwt')) {
        setError('This reset link has expired. Please ask for a new one from the Sign In screen.');
      } else {
        setError('We could not update your password. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full pl-4 pr-11 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors';

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        className="relative w-full max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-8 space-y-5 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {done ? (
          <div className="text-center space-y-4 py-4">
            <div className="mx-auto w-14 h-14 rounded-full bg-success flex items-center justify-center">
              <CircleCheck className="w-7 h-7 text-white" />
            </div>
            <h3 id="reset-title" className="text-2xl font-bold tracking-tight text-ink">
              Password updated
            </h3>
            <p className="text-sm text-stone">You are signed in. Use your new password next time.</p>
            <button
              onClick={onClose}
              className="w-full py-3 rounded-xl font-semibold text-sm text-white bg-wine hover:opacity-90"
            >
              Continue
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2 pr-8">
              <h3 id="reset-title" className="text-2xl font-bold tracking-tight text-ink">
                Choose a new password
              </h3>
              <p className="text-sm text-stone">Use at least 8 characters.</p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-danger/10 border border-danger/20 flex items-start gap-2.5 text-xs text-danger"
              >
                <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="new-password" className="text-xs text-stone flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>New password</span>
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={show ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone hover:text-ink rounded-lg"
                  >
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="confirm-password" className="text-xs text-stone flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Confirm new password</span>
                </label>
                <input
                  id="confirm-password"
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-white bg-wine hover:opacity-90 transition-all disabled:opacity-50"
              >
                {loading ? <span className="animate-pulse">Saving...</span> : 'Save New Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
