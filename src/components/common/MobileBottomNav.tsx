import { Calendar, CircleCheck, LayoutDashboard, MessageSquare, Target, type LucideIcon } from 'lucide-react';
import type { ViewId } from '../../types';

interface MobileBottomNavProps {
  currentView: ViewId;
  onNavigate: (view: ViewId) => void;
}

const ITEMS: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'plan', label: 'Planner', icon: Calendar },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'habits', label: 'Habits', icon: CircleCheck },
  { id: 'coach', label: 'Coach', icon: MessageSquare },
];

/** Thumb-friendly tab bar for phones. Hidden from the sm breakpoint up. */
export const MobileBottomNav = ({ currentView, onNavigate }: MobileBottomNavProps) => (
  <nav
    aria-label="Main"
    className="sm:hidden fixed z-40 left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+8px)] w-[min(94vw,400px)] glass rounded-[28px] border border-mist/60 shadow-[0_8px_30px_rgba(0,0,0,0.12)] p-1"
  >
    <ul className="grid grid-cols-5">
      {ITEMS.map(({ id, label, icon: Icon }) => {
        const active = currentView === id;
        return (
          <li key={id}>
            <button
              data-tour={`nav-${id}`}
              onClick={() => onNavigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-medium transition-colors ${
                active ? 'text-wine bg-mist/70' : 'text-stone hover:text-ink'
              }`}
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.25 : 1.75} />
              <span>{label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  </nav>
);
