import { Bell, Calendar, CircleCheck, MessageSquare, Settings, Sun, Target, type LucideIcon } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { ViewId } from '../../types';
import { AppIcon } from './AppIcon';

interface NavbarProps {
  currentView: ViewId;
  onNavigate: (view: ViewId) => void;
  currentUser: User | null;
  onOpenAuth: () => void;
  onOpenRhythm?: () => void;
  onOpenSettings?: () => void;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Today', icon: Sun },
  { id: 'plan', label: 'Planner', icon: Calendar },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'habits', label: 'Habits', icon: CircleCheck },
  { id: 'coach', label: 'Coach', icon: MessageSquare },
];

const iconButton =
  'w-11 h-11 inline-flex items-center justify-center rounded-full text-ink glass glass-float glass-press';

/**
 * Top bar. Signed in: logo, the five sections (from tablet width up; phones use the
 * bottom tab bar), reminders and Settings. Signed out: logo and the sign-in button.
 * Sign out and feedback live in Settings. The bar itself is a soft scroll edge, with the
 * buttons on Liquid Glass.
 */
export const Navbar = ({ currentView, onNavigate, currentUser, onOpenAuth, onOpenRhythm, onOpenSettings }: NavbarProps) => (
  <header className="scroll-edge-top top-0 z-50 w-full">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={() => onNavigate(currentUser ? 'dashboard' : 'landing')}
        aria-label={currentUser ? 'Candence, go to Today' : 'Candence home'}
        className="flex items-center gap-2.5 cursor-pointer group select-none text-left rounded-xl shrink-0"
      >
        <AppIcon size="sm" />
        <span className="font-semibold text-base tracking-tight text-ink group-hover:text-wine transition-colors">
          Candence
        </span>
      </button>

      {currentUser && (
        <nav aria-label="Sections" className="hidden md:flex items-center gap-0.5 p-1 rounded-pill glass glass-float">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              data-tour={`nav-${id}`}
              onClick={() => onNavigate(id)}
              aria-current={currentView === id ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 lg:px-3.5 min-h-[34px] rounded-pill text-xs font-medium transition-all ${
                currentView === id ? 'glass-lens text-ink' : 'text-ink/80 hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="flex items-center gap-2 shrink-0">
        {currentUser ? (
          <>
            {onOpenRhythm && (
              <button
                data-tour="rhythm"
                onClick={onOpenRhythm}
                title="Reminders and check-ins"
                aria-label="Reminders and check-ins"
                className={`hidden md:inline-flex ${iconButton}`}
              >
                <Bell className="w-[18px] h-[18px]" />
              </button>
            )}
            {onOpenSettings && (
              <button
                data-tour="settings"
                onClick={onOpenSettings}
                title="Settings"
                aria-label="Settings"
                className={iconButton}
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
          </>
        ) : (
          <>
            {onOpenSettings && (
              <button
                onClick={onOpenSettings}
                title="Settings"
                aria-label="Settings"
                className={`hidden sm:inline-flex ${iconButton}`}
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={onOpenAuth}
              className="min-h-[36px] px-4 rounded-pill text-xs font-semibold text-white bg-wine hover:opacity-90 transition-opacity"
            >
              Sign in
            </button>
          </>
        )}
      </div>
    </div>
  </header>
);
