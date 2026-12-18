import { useState } from 'react';
import {
  Bell,
  MessageSquareText,
  Settings,
  Calendar,
  CircleCheck,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Sparkles,
  Target,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { EnergyLevel, ViewId } from '../../types';
import { AppIcon } from './AppIcon';

interface NavbarProps {
  currentView: ViewId;
  onNavigate: (view: ViewId) => void;
  currentEnergy: EnergyLevel;
  onEnergyChange: (energy: EnergyLevel) => void;
  currentUser: User | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenRhythm?: () => void;
  onOpenFeedback?: () => void;
  onOpenSettings?: () => void;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: 'landing', label: 'Home', icon: Sparkles },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'plan', label: 'Planner', icon: Calendar },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'habits', label: 'Habits', icon: CircleCheck },
  { id: 'coach', label: 'AI Coach', icon: MessageSquare },
];

const ENERGY_LABELS: Record<EnergyLevel, string> = {
  high: 'High',
  medium: 'Balanced',
  low: 'Recharge',
};

const ENERGY_LEVELS: EnergyLevel[] = ['high', 'medium', 'low'];

export const Navbar = ({
  currentView,
  onNavigate,
  currentEnergy,
  onEnergyChange,
  currentUser,
  onOpenAuth,
  onSignOut,
  onOpenRhythm,
  onOpenFeedback,
  onOpenSettings,
}: NavbarProps) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (view: ViewId) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full glass border-b border-mist/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => go('landing')}
          aria-label="Candence home"
          className="flex items-center gap-2.5 cursor-pointer group select-none text-left rounded-xl"
        >
          <AppIcon size="sm" />
          <div>
            <span className="font-semibold text-base tracking-tight text-ink group-hover:text-wine transition-colors">
              Candence
            </span>
            <p className="text-[12px] text-stone hidden sm:block leading-none">
              Your Personal Life OS
            </p>
          </div>
        </button>

        <nav className="hidden lg:flex items-center gap-0.5 p-1 rounded-pill bg-mist/70">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              data-tour={`nav-${id}`}
              onClick={() => go(id)}
              aria-current={currentView === id ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-medium transition-all ${
                currentView === id ? 'bg-paper text-ink shadow-xs' : 'text-stone hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="relative group">
            <button
              data-tour="energy"
              aria-label="Tune circadian energy level"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-pill border border-mist bg-paper text-xs font-medium text-stone hover:border-wine hover:text-wine transition-all"
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{ENERGY_LABELS[currentEnergy]}</span>
              <span
                className={`w-2 h-2 rounded-full ${
                  currentEnergy === 'high'
                    ? 'bg-wine'
                    : currentEnergy === 'medium'
                      ? 'bg-violet'
                      : 'bg-stone'
                }`}
              />
            </button>
            <div className="absolute right-0 mt-1 w-44 p-1.5 rounded-xl bg-paper border border-mist shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-opacity z-50">
              <p className="text-[11px] text-stone px-2 py-1 uppercase tracking-wide">Tune Energy</p>
              {ENERGY_LEVELS.map((level) => (
                <button
                  key={level}
                  onClick={() => onEnergyChange(level)}
                  className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                    currentEnergy === level ? 'bg-wine text-white' : 'text-ink hover:bg-parchment'
                  }`}
                >
                  <span className="capitalize">{ENERGY_LABELS[level]}</span>
                  {currentEnergy === level && (
                    <span className="text-[11px] opacity-70">Active</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {currentUser && onOpenRhythm && (
            <button
              data-tour="rhythm"
              onClick={onOpenRhythm}
              title="Daily rhythm & alerts"
              aria-label="Daily rhythm and notifications"
              className="hidden lg:inline-flex p-2 rounded-lg bg-paper border border-mist text-stone hover:text-wine hover:border-wine transition-all"
            >
              <Bell className="w-3.5 h-3.5" />
            </button>
          )}
          {onOpenSettings && (
            <button
              data-tour="settings"
              onClick={onOpenSettings}
              title="Settings"
              aria-label="Settings"
              className="hidden lg:inline-flex p-2 rounded-lg bg-paper border border-mist text-stone hover:text-wine hover:border-wine transition-all"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}

          {currentUser ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-paper border border-mist text-xs">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-ink hidden sm:inline max-w-[100px] truncate">
                {currentUser.email?.split('@')[0]}
              </span>
              <button
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out of account"
                className="p-0.5 text-stone hover:text-wine transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink bg-paper border border-mist hover:border-wine hover:text-wine transition-all"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          <button
            data-tour="menu"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg bg-paper border border-mist text-stone hover:text-ink"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-mist/70 p-3 space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                currentView === id
                  ? 'bg-lilac text-wine'
                  : 'text-ink hover:bg-parchment'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
          {currentUser && onOpenRhythm && (
            <button
              onClick={() => {
                onOpenRhythm();
                setMobileOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink hover:bg-parchment transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span>Daily rhythm & alerts</span>
            </button>
          )}
          {currentUser && onOpenFeedback && (
            <button
              onClick={() => {
                onOpenFeedback();
                setMobileOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink hover:bg-parchment transition-colors"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Send feedback</span>
            </button>
          )}
          {onOpenSettings && (
            <button
              onClick={() => {
                onOpenSettings();
                setMobileOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink hover:bg-parchment transition-colors"
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          )}
          <div className="pt-3 border-t border-mist mt-2">
            {currentUser ? (
              <div className="flex items-center justify-between p-2 rounded-xl bg-parchment">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-500" />
                  <span className="text-xs text-ink font-medium truncate max-w-[160px]">
                    {currentUser.email}
                  </span>
                </div>
                <button
                  onClick={() => {
                    onSignOut();
                    setMobileOpen(false);
                  }}
                  className="px-3 py-1 rounded-lg bg-paper border border-mist text-xs text-wine font-medium hover:bg-mist transition-colors"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  onOpenAuth();
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 rounded-xl bg-wine text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In / Create Account</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
