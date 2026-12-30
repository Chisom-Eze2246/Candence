import { useEffect, useState } from 'react';
import { Compass, X } from 'lucide-react';
import type { DailyRhythm, UserState } from '../../types';
import { browserTimezone } from '../../services/storage';
import { RhythmFields } from './RhythmFields';

interface DailyRhythmModalProps {
  isOpen: boolean;
  state: UserState;
  userId?: string;
  onClose: () => void;
  onSave: (rhythm: DailyRhythm) => void;
  onReplayTour: () => void;
}

export const pickRhythm = (s: DailyRhythm): DailyRhythm => ({
  wakeTime: s.wakeTime,
  sleepTime: s.sleepTime,
  morningCheckinTime: s.morningCheckinTime,
  eveningReflectionTime: s.eveningReflectionTime,
  morningCheckinEnabled: s.morningCheckinEnabled,
  eveningReflectionEnabled: s.eveningReflectionEnabled,
  taskRemindersEnabled: s.taskRemindersEnabled !== false,
  timezone: s.timezone,
});

export const DailyRhythmModal = ({ isOpen, state, userId, onClose, onSave, onReplayTour }: DailyRhythmModalProps) => {
  const [rhythm, setRhythm] = useState<DailyRhythm>(() => pickRhythm(state));

  useEffect(() => {
    if (isOpen) setRhythm(pickRhythm(state));
    // Reset only when it opens.
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rhythm-title"
        className="relative w-full sm:max-w-lg bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-7 space-y-5 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          aria-label="Close daily rhythm settings"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="pr-8">
          <h3 id="rhythm-title" className="text-xl font-semibold text-ink">
            Reminders and check-ins
          </h3>
          <p className="text-xs text-stone mt-1">
            Candence times your check-ins around when you wake and sleep.
          </p>
        </div>

        <RhythmFields value={rhythm} onChange={setRhythm} userId={userId} />

        <div className="pt-3 border-t border-mist flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onReplayTour}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-parchment border border-mist text-xs font-medium text-stone hover:text-ink"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Replay the app tour</span>
          </button>
          <button
            type="button"
            onClick={() => onSave({ ...rhythm, timezone: browserTimezone() })}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
