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
    className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-paper/95 backdrop-blur-sm border-t border-mist pb-[env(safe-area-inset-bottom)]"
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
              className={`w-full flex flex-col items-center gap-1 pt-2.5 pb-2 text-[10px] font-medium transition-colors ${
                active ? 'text-wine' : 'text-stone hover:text-ink'
              }`}
            >
              <span
                className={`flex items-center justify-center w-10 h-7 rounded-pill transition-colors ${
                  active ? 'bg-wine/10' : ''
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <span>{label}</span>
            </button>
          </li>
        );
      })}
    </ul>
  </nav>
);
