import { useEffect, useRef, useState } from 'react';
import { Bug, Check, Lightbulb, MessageCircle, Send, X, type LucideIcon } from 'lucide-react';
import { sendFeedback, type FeedbackKind } from '../../services/supabase';

interface FeedbackModalProps {
  isOpen: boolean;
  userId?: string;
  email?: string;
  /** The screen the user was on, sent with the report. */
  page: string;
  onClose: () => void;
}

const KINDS: { value: FeedbackKind; label: string; icon: LucideIcon; prompt: string }[] = [
  {
    value: 'problem',
    label: 'Problem',
    icon: Bug,
    prompt: 'What happened, and what did you expect to happen?',
  },
  { value: 'idea', label: 'Idea', icon: Lightbulb, prompt: 'What would make Candence better for you?' },
  { value: 'other', label: 'Other', icon: MessageCircle, prompt: 'What would you like to tell us?' },
];

const MAX = 2000;

/** Short description of the browser and device, to help reproduce problems. */
const deviceSummary = () => {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad|iPod/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Other';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /CriOS|Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox|FxiOS/.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Other';
  const installed = window.matchMedia?.('(display-mode: standalone)').matches ? ', Home Screen app' : '';
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? ', dark mode' : '';
  return `${os}, ${browser}, ${window.innerWidth}x${window.innerHeight}${installed}${dark}`;
};

export const FeedbackModal = ({ isOpen, userId, email, page, onClose }: FeedbackModalProps) => {
  const [kind, setKind] = useState<FeedbackKind>('problem');
  const [message, setMessage] = useState('');
  const [includeDevice, setIncludeDevice] = useState(true);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setKind('problem');
    setMessage('');
    setIncludeDevice(true);
    setStatus('idle');
    setError(null);
    window.setTimeout(() => textRef.current?.focus(), 50);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const current = KINDS.find((k) => k.value === kind)!;
  const trimmed = message.trim();

  const submit = async () => {
    if (trimmed.length < 3 || status === 'sending') return;
    if (!userId) {
      setError('Please sign in to send feedback.');
      return;
    }
    setStatus('sending');
    setError(null);
    const result = await sendFeedback(userId, {
      kind,
      message: trimmed,
      email,
      page,
      device: includeDevice ? deviceSummary() : undefined,
    });
    if (result === 'sent') {
      setStatus('sent');
      return;
    }
    setStatus('idle');
    setError(
      result === 'rate-limited'
        ? "You've sent a lot of feedback in the last hour. Please try again a bit later."
        : result === 'unavailable'
          ? "Feedback isn't switched on yet. Please try again later."
          : "Couldn't send your feedback. Check your connection and try again.",
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        className="relative w-full sm:max-w-md bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 space-y-5 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="feedback-title" className="text-xl font-bold text-ink">
              Send feedback
            </h2>
            <p className="text-xs text-stone mt-1">Report a problem or share an idea. We read every message.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-1 w-11 h-11 flex items-center justify-center rounded-full text-stone hover:text-ink hover:bg-parchment"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {status === 'sent' ? (
          <div className="py-6 text-center space-y-3">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#34c759] dark:bg-[#30d158] flex items-center justify-center">
              <Check className="w-7 h-7 text-white" strokeWidth={3} />
            </div>
            <h3 className="text-lg font-semibold text-ink">Thanks for your feedback</h3>
            <p className="text-sm text-stone">
              {kind === 'problem'
                ? "We'll look into it and work on a fix."
                : 'It helps us decide what to build next.'}
            </p>
            <button
              onClick={onClose}
              className="mt-2 px-6 py-2.5 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div
              role="radiogroup"
              aria-label="Type of feedback"
              className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[9px] bg-mist/70"
            >
              {KINDS.map(({ value, label, icon: Icon }) => {
                const active = kind === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setKind(value)}
                    className={`min-h-[36px] flex items-center justify-center gap-1.5 rounded-[7px] text-xs font-medium transition-all ${
                      active ? 'bg-paper text-ink shadow-xs' : 'text-stone hover:text-ink'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="feedback-message" className="text-xs font-medium text-ink">
                {current.prompt}
              </label>
              <textarea
                id="feedback-message"
                ref={textRef}
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, MAX))}
                rows={5}
                placeholder={
                  kind === 'problem'
                    ? 'e.g. The evening reflection did not save when I tapped Save.'
                    : kind === 'idea'
                      ? 'e.g. Let me set a different wake-up time for weekends.'
                      : 'Type your message...'
                }
                className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink resize-none focus:outline-none focus:border-wine transition-colors"
              />
              <div className="flex justify-between text-[12px] text-stone">
                <span>Please don't include passwords or other private details.</span>
                <span aria-live="polite">
                  {message.length}/{MAX}
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={includeDevice}
                onChange={(e) => setIncludeDevice(e.target.checked)}
                className="mt-0.5 w-4 h-4"
              />
              <span>
                Include device details
                <span className="block text-[12px] text-stone">
                  Your device type, browser and screen size. This helps us fix problems faster.
                </span>
              </span>
            </label>

            {error && (
              <p role="alert" className="text-xs text-[#d70015] dark:text-[#ff6961]">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={submit}
              disabled={trimmed.length < 3 || status === 'sending'}
              className="w-full min-h-[44px] rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90 transition-all inline-flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
              {status === 'sending' ? 'Sending...' : 'Send Feedback'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
