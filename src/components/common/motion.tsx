import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react';

/** A checkmark that draws itself in when `animate` is true, else appears at once. */
export const DrawCheck = ({ animate, className = 'w-3.5 h-3.5' }: { animate: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M5 12.5l4.5 4.5L19 7.5"
      stroke="currentColor"
      strokeWidth={3.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={animate ? 'check-draw' : undefined}
    />
  </svg>
);

const SPARK_COLORS = ['bg-wine', 'bg-violet', 'bg-success', 'bg-wine', 'bg-violet', 'bg-success', 'bg-wine', 'bg-violet'];

/** Eight short sparks that burst out once from the middle of the parent (which must be relative). */
export const Burst = ({ distance = 22 }: { distance?: number }) => (
  <span className="pointer-events-none absolute inset-0" aria-hidden="true">
    {SPARK_COLORS.map((color, i) => (
      <span
        key={i}
        className={`spark ${color}`}
        style={{ '--a': `${i * 45 + 22}deg`, '--d': `${distance}px` } as CSSProperties}
      />
    ))}
  </span>
);

/** Plays a short "bump" on its content whenever `value` changes (not on first show). */
export const Bump = ({ value, children }: { value: number | string; children: ReactNode }) => {
  const first = useRef(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setTick((t) => t + 1);
  }, [value]);
  return (
    <span key={tick} className={tick ? 'bump' : undefined}>
      {children}
    </span>
  );
};

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Smoothly slides children to their new place when the list reorders (for example a finished
 * task sinking below the open ones). Children opt in with a `data-flip="<id>"` attribute.
 * The container should be `relative`, so positions don't change when the page scrolls.
 */
export const useFlip = (ref: RefObject<HTMLElement | null>) => {
  const last = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const next = new Map<string, number>();
    const skip = reducedMotion();
    el.querySelectorAll<HTMLElement>('[data-flip]').forEach((child) => {
      const id = child.dataset.flip!;
      const top = child.offsetTop;
      next.set(id, top);
      const before = last.current.get(id);
      if (!skip && before !== undefined && Math.abs(before - top) > 1 && child.animate) {
        child.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], {
          duration: 420,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        });
      }
    });
    last.current = next;
  });
};

/** How far a row must be swiped to the right before letting go checks it. */
const SWIPE_COMMIT = 72;

/**
 * Swipe right on a touch screen to check something off. Vertical scrolling still works:
 * the row only follows the finger once the movement is clearly sideways.
 */
export const useSwipeRight = (onCommit: () => void) => {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const locked = useRef(false);
  const swiped = useRef(false);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);

  const end = () => {
    if (locked.current && dx >= SWIPE_COMMIT) onCommit();
    start.current = null;
    locked.current = false;
    setDragging(false);
    setDx(0);
  };

  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'touch') return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
      locked.current = false;
      swiped.current = false;
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s || s.id !== e.pointerId) return;
      const mx = e.clientX - s.x;
      const my = e.clientY - s.y;
      if (!locked.current) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) {
          start.current = null; // a scroll, not a swipe
          return;
        }
        if (mx > 10 && mx > Math.abs(my)) {
          locked.current = true;
          swiped.current = true;
          setDragging(true);
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } else return;
      }
      // Follow the finger, with resistance past the commit point.
      const x = Math.max(0, mx);
      setDx(x > SWIPE_COMMIT ? SWIPE_COMMIT + (x - SWIPE_COMMIT) * 0.35 : x);
    },
    onPointerUp: end,
    onPointerCancel: () => {
      start.current = null;
      locked.current = false;
      setDragging(false);
      setDx(0);
    },
    // A swipe should not also count as a tap on the buttons inside the row.
    onClickCapture: (e: ReactMouseEvent) => {
      if (swiped.current) {
        e.preventDefault();
        e.stopPropagation();
        swiped.current = false;
      }
    },
  };

  return { dx, dragging, armed: dx >= SWIPE_COMMIT, handlers };
};

/** True only the first time this is called in a page load, for one-off entrance animations. */
const shown = new Set<string>();
export const useFirstShow = (name: string) => {
  const [first] = useState(() => !shown.has(name));
  useEffect(() => {
    shown.add(name);
  }, [name]);
  return first;
};
