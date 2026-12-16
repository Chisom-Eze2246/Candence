import { useEffect, useState } from 'react';
import { CircleAlert, Trash2, X } from 'lucide-react';

export type DeleteResult = 'deleted' | 'unavailable' | 'failed';

interface DeleteAccountModalProps {
  isOpen: boolean;
  email?: string;
  onClose: () => void;
  onConfirm: () => Promise<DeleteResult>;
}

/** Confirms a permanent account deletion: the person types DELETE first. */
export const DeleteAccountModal = ({ isOpen, email, onClose, onConfirm }: DeleteAccountModalProps) => {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setTyped('');
      setError(null);
      setBusy(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;
  const ready = typed.trim().toUpperCase() === 'DELETE';

  const confirm = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const result = await onConfirm();
    if (result === 'deleted') return; // App signs out and closes this sheet.
    setBusy(false);
    setError(
      result === 'unavailable'
        ? 'Account deletion is not available yet. Please send us a request through Send feedback and we will delete your account for you.'
        : 'We could not delete your account. Check your connection and try again.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        className="relative w-full max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-8 space-y-5 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-3 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-danger/10 flex items-center justify-center">
            <Trash2 className="w-6 h-6 text-danger" />
          </div>
          <h3 id="delete-title" className="text-2xl font-bold tracking-tight text-ink">
            Delete your account?
          </h3>
          <p className="text-sm text-stone leading-relaxed">
            This permanently deletes {email ? <strong className="text-ink">{email}</strong> : 'your account'}{' '}
            and everything in it: tasks, goals, habits, check-ins, reflections, coach chats and
            settings. This cannot be undone.
          </p>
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

        <div className="space-y-1">
          <label htmlFor="delete-confirm" className="text-xs text-stone">
            Type <strong className="text-ink">DELETE</strong> to confirm
          </label>
          <input
            id="delete-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirm();
            }}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-danger transition-colors"
          />
        </div>

        <div className="space-y-2">
          <button
            onClick={confirm}
            disabled={!ready || busy}
            className="w-full py-3 rounded-xl font-semibold text-sm text-white bg-danger hover:opacity-90 transition-all disabled:opacity-40"
          >
            {busy ? <span className="animate-pulse">Deleting...</span> : 'Delete My Account'}
          </button>
          <button
            onClick={onClose}
            disabled={busy}
            className="w-full py-3 rounded-xl font-semibold text-sm text-wine hover:bg-parchment transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
