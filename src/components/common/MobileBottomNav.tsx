import { Calendar, CircleCheck, MessageSquare, Sun, Target, type LucideIcon } from 'lucide-react';
import type { ViewId } from '../../types';

interface MobileBottomNavProps {
  currentView: ViewId;
  onNavigate: (view: ViewId) => void;
}

const ITEMS: { id: ViewId; label: string; icon: LucideIcon }[] = [
  { id: 'dashboard', label: 'Today', icon: Sun },
  { id: 'plan', label: 'Planner', icon: Calendar },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'habits', label: 'Habits', icon: CircleCheck },
  { id: 'coach', label: 'Coach', icon: MessageSquare },
];

/** Thumb-friendly tab bar for phones. Hidden from the md breakpoint up. */
export const MobileBottomNav = ({ currentView, onNavigate }: MobileBottomNavProps) => (
  <nav
    aria-label="Main"
    className="md:hidden fixed z-40 left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom)+8px)] w-[min(94vw,400px)] glass glass-float rounded-[28px] p-1"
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
              className={`glass-press w-full min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-medium transition-colors ${
                active ? 'text-wine glass-lens' : 'text-stone hover:text-ink'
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
