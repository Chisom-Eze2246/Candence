import { CloudOff, RefreshCw } from 'lucide-react';

interface SyncStatusProps {
  /** Changes waiting to reach the cloud. */
  pending: number;
  online: boolean;
  onRetry: () => void;
  /** Sit above the phone tab bar. */
  raised: boolean;
}

/** A small notice while changes are only saved on this device. Hidden when all is synced. */
export const SyncStatus = ({ pending, online, onRetry, raised }: SyncStatusProps) => {
  if (pending === 0 && online) return null;

  const changes = pending === 1 ? '1 change' : `${pending} changes`;
  const text = !online
    ? pending > 0
      ? `You're offline. ${changes} saved on this device will sync when you reconnect.`
      : "You're offline. New changes will be saved on this device and synced later."
    : `${changes} not synced yet. Retrying automatically.`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed z-40 left-1/2 -translate-x-1/2 w-[min(92vw,440px)] md:bottom-6 ${
        raised ? 'bottom-[calc(env(safe-area-inset-bottom)+84px)]' : 'bottom-[calc(env(safe-area-inset-bottom)+16px)]'
      }`}
    >
      <div className="glass border border-mist/60 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] px-4 py-3 flex items-center gap-3">
        <CloudOff className="w-4 h-4 text-stone shrink-0" aria-hidden="true" />
        <p className="flex-1 text-xs text-ink leading-snug">{text}</p>
        {online && pending > 0 && (
          <button
            onClick={onRetry}
            className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-wine hover:opacity-80"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
};
