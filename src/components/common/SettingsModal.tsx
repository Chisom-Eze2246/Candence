import { useEffect, useState, type ReactNode } from 'react';
import {
  Bell,
  ChevronRight,
  Compass,
  FileText,
  LogOut,
  Trash2,
  MessageSquareText,
  Monitor,
  Moon,
  Shield,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { getThemePref, setThemePref, type ThemePref } from '../../services/theme';

interface SettingsModalProps {
  isOpen: boolean;
  user: User | null;
  onClose: () => void;
  onOpenRhythm: () => void;
  onReplayTour: () => void;
  onOpenFeedback: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

const APPEARANCE: { value: ThemePref; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'Automatic', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

const Section = ({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) => (
  <section className="space-y-1.5">
    {title && <h3 className="px-4 text-[12px] font-medium uppercase tracking-wide text-stone">{title}</h3>}
    <div className="rounded-2xl bg-paper overflow-hidden divide-y divide-mist">{children}</div>
    {footer && <p className="px-4 text-[12px] text-stone">{footer}</p>}
  </section>
);

const Row = ({
  icon: Icon,
  tint,
  label,
  detail,
  onClick,
  destructive,
}: {
  icon: LucideIcon;
  tint: string;
  label: string;
  detail?: string;
  onClick: () => void;
  destructive?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[48px] flex items-center gap-3 px-4 py-2.5 text-left hover:bg-mist/40 active:bg-mist/60 transition-colors"
  >
    <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tint}`}>
      <Icon className="w-4 h-4 text-white" />
    </span>
    <span className={`flex-1 text-sm ${destructive ? 'text-danger font-medium' : 'text-ink'}`}>{label}</span>
    {detail && <span className="text-xs text-stone truncate max-w-[45%]">{detail}</span>}
    {!destructive && <ChevronRight className="w-4 h-4 text-stone/60 shrink-0" aria-hidden="true" />}
  </button>
);

export const SettingsModal = ({
  isOpen,
  user,
  onClose,
  onOpenRhythm,
  onReplayTour,
  onOpenFeedback,
  onOpenPrivacy,
  onOpenTerms,
  onSignOut,
  onDeleteAccount,
}: SettingsModalProps) => {
  const [theme, setTheme] = useState<ThemePref>(getThemePref);

  useEffect(() => {
    if (isOpen) setTheme(getThemePref());
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const chooseTheme = (value: ThemePref) => {
    setTheme(value);
    setThemePref(value);
  };

  // Close Settings first, then open the next sheet.
  const then = (fn: () => void) => () => {
    onClose();
    fn();
  };

  const version = import.meta.env.VITE_APP_VERSION;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="relative w-full sm:max-w-md bg-parchment rounded-t-3xl sm:rounded-3xl shadow-sheet p-5 space-y-6 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6"
      >
        <div className="sheet-grabber sm:hidden -mt-2 mb-1" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-2xl font-bold text-ink">
            Settings
          </h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full text-stone hover:text-ink hover:bg-mist/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <Section
          title="Appearance"
          footer={
            theme === 'system'
              ? 'Automatic matches your device, switching between light and dark with it.'
              : 'Saved on this device.'
          }
        >
          <div className="p-2">
            <div
              role="radiogroup"
              aria-label="Appearance"
              className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[9px] bg-mist/70"
            >
              {APPEARANCE.map(({ value, label, icon: Icon }) => {
                const active = theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => chooseTheme(value)}
                    className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-[7px] text-xs font-medium transition-all ${
                      active ? 'bg-paper text-ink shadow-xs' : 'text-stone hover:text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        {user && (
          <Section title="Your day">
            <Row icon={Bell} tint="bg-[#d70015]" label="Daily rhythm & notifications" onClick={then(onOpenRhythm)} />
            <Row icon={Compass} tint="bg-[#5856d6]" label="Replay the app tour" onClick={then(onReplayTour)} />
          </Section>
        )}

        <Section title="Help">
          {user && (
            <Row icon={MessageSquareText} tint="bg-[#248a3d]" label="Send feedback" onClick={then(onOpenFeedback)} />
          )}
          <Row icon={Shield} tint="bg-[#636366]" label="Privacy Policy" onClick={then(onOpenPrivacy)} />
          <Row icon={FileText} tint="bg-[#636366]" label="Terms of Service" onClick={then(onOpenTerms)} />
        </Section>

        {user && (
          <Section title="Account" footer={user.email ? `Signed in as ${user.email}` : undefined}>
            <Row icon={LogOut} tint="bg-[#d70015]" label="Sign Out" onClick={then(onSignOut)} destructive />
            <Row icon={Trash2} tint="bg-[#d70015]" label="Delete Account" onClick={then(onDeleteAccount)} destructive />
          </Section>
        )}

        <p className="text-center text-[12px] text-stone">
          Candence{version && version !== 'dev' ? ` · version ${version}` : ''}
        </p>
      </div>
    </div>
  );
};
