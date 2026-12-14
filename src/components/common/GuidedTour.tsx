import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

export interface TourStep {
  /** data-tour values to highlight; the first visible one is used. Empty for a centred card. */
  targets: string[];
  title: string;
  body: string;
}

interface GuidedTourProps {
  isOpen: boolean;
  steps: TourStep[];
  onFinish: () => void;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
const CARD_W = 320;

const findTarget = (targets: string[]): HTMLElement | null => {
  for (const t of targets) {
    const els = document.querySelectorAll<HTMLElement>(`[data-tour="${t}"]`);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
    }
  }
  return null;
};

export const GuidedTour = ({ isOpen, steps, onFinish }: GuidedTourProps) => {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    if (isOpen) setIndex(0);
  }, [isOpen]);

  const step = steps[index];

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (!step || step.targets.length === 0) return setRect(null);
    const el = findTarget(step.targets);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      const r2 = el.getBoundingClientRect();
      return setRect({ top: r2.top, left: r2.left, width: r2.width, height: r2.height });
    }
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measure();
    // Re-measure after lazy views finish rendering.
    const late = window.setTimeout(measure, 250);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(late);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, measure]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFinish();
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, steps.length - 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onFinish, steps.length]);

  if (!isOpen || !step) return null;

  const last = index === steps.length - 1;
  const cardW = Math.min(CARD_W, viewport.w - 24);

  // Card position: below the target if there's room, otherwise above; centred if no target.
  let cardStyle: React.CSSProperties;
  if (rect) {
    const below = rect.top + rect.height + PAD + 12;
    const fitsBelow = below + 190 < viewport.h;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), viewport.w - cardW - 12);
    cardStyle = fitsBelow
      ? { top: below, left, width: cardW }
      : { bottom: viewport.h - rect.top + PAD + 12, left, width: cardW };
  } else {
    cardStyle = { top: '50%', left: '50%', width: cardW, transform: 'translate(-50%, -50%)' };
  }

  return (
    <div className="fixed inset-0 z-[60]" aria-live="polite">
      {/* Blocks clicks on the app while the tour is open. */}
      <div className={`absolute inset-0 ${rect ? '' : 'bg-black/40'}`} onClick={() => undefined} />
      {rect && (
        <div
          className="absolute rounded-2xl ring-2 ring-lilac transition-all duration-300 pointer-events-none"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
          }}
        />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="absolute bg-paper rounded-2xl border border-mist shadow-xl p-5 space-y-3"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-wine">
            {index + 1} of {steps.length}
          </span>
          <button
            onClick={onFinish}
            aria-label="Close the tour"
            className="-mt-1 -mr-1 p-1 rounded-lg text-stone hover:text-ink hover:bg-parchment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <h3 id="tour-title" className="text-base font-semibold text-ink leading-snug">
          {step.title}
        </h3>
        <p className="text-xs text-stone leading-relaxed">{step.body}</p>
        <div className="flex items-center justify-between pt-1">
          {index > 0 ? (
            <button
              onClick={() => setIndex(index - 1)}
              className="inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
          ) : (
            <button onClick={onFinish} className="text-xs font-medium text-stone hover:text-ink">
              Skip tour
            </button>
          )}
          <button
            onClick={() => (last ? onFinish() : setIndex(index + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90"
          >
            {last ? "Let's go" : 'Next'}
            {!last && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
        <div className="flex justify-center gap-1 pt-1" aria-hidden="true">
          {steps.map((_, i) => (
            <span key={i} className={`h-1 rounded-full transition-all ${i === index ? 'w-4 bg-wine' : 'w-1.5 bg-mist'}`} />
          ))}
        </div>
      </div>
    </div>
  );
};

/** The tour shown after the welcome setup, and from Daily rhythm > Replay the app tour. */
export const buildTourSteps = (name: string, morningTime: string, morningOn: boolean): TourStep[] => [
  {
    targets: [],
    title: `Welcome to Candence, ${name}!`,
    body: "Here's a one-minute tour of your new workspace. You can replay it any time from Daily rhythm.",
  },
  {
    targets: ['ai-plan'],
    title: 'Plan with AI',
    body: 'Type a goal or describe your day. Candence proposes tasks, and nothing is saved until you approve them.',
  },
  {
    targets: ['nav-plan', 'menu'],
    title: 'Your Planner',
    body: 'Every task by day, plus Circadian Windows that sort your work by the energy it needs.',
  },
  {
    targets: ['nav-goals', 'menu'],
    title: 'Goals',
    body: 'Break big goals into steps. The progress bar fills as you finish the tasks linked to it.',
  },
  {
    targets: ['nav-habits', 'menu'],
    title: 'Habits',
    body: 'Check in each day and watch your streaks grow.',
  },
  {
    targets: ['energy'],
    title: 'Your energy',
    body: 'Tell Candence how you feel. Low energy? Deep work moves later. High energy? Tackle the hard things first.',
  },
  {
    targets: ['coach-widget'],
    title: 'Ask Candence',
    body: 'Your AI coach is always one tap away, for a quick plan or a nudge when you feel stuck.',
  },
  {
    targets: ['rhythm', 'menu'],
    title: 'Daily rhythm and Settings',
    body: 'Change your wake and sleep times, check-ins and phone notifications here. Settings also has Appearance (light or dark) and Send feedback.',
  },
  {
    targets: [],
    title: "You're all set",
    body: morningOn
      ? `Your morning check-in arrives at ${morningTime}. See you then!`
      : 'Start by adding a task or asking Candence to plan your day.',
  },
];
