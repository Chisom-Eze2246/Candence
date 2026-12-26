import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  Check,
  Flame,
  ListChecks,
  Lock,
  MessageSquareText,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { EnergyLevel, ViewId } from '../types';
import { MascotAvatar } from '../components/common/MascotAvatar';
import { AppIcon } from '../components/common/AppIcon';

interface LandingViewProps {
  onLaunchApp: () => void;
  onNavigate?: (view: ViewId) => void;
}

/** Fades and lifts its content in the first time it scrolls into view. */
const Reveal = ({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setShown(true);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${shown ? 'reveal-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
};

/** A real screenshot of the app in a simple phone frame. */
const Phone = ({
  src,
  darkSrc,
  alt,
  eager = false,
  className = '',
}: {
  src: string;
  darkSrc?: string;
  alt: string;
  eager?: boolean;
  className?: string;
}) => (
  <div
    className={`relative w-full max-w-[300px] rounded-[2.6rem] bg-[#1c1c1e] p-[9px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.35)] ${className}`}
  >
    <img
      src={src}
      alt={alt}
      width={585}
      height={1266}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`block w-full h-auto rounded-[2.1rem] ${darkSrc ? 'only-light' : ''}`}
    />
    {darkSrc && (
      <img
        src={darkSrc}
        alt={alt}
        width={585}
        height={1266}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="only-dark w-full h-auto rounded-[2.1rem]"
      />
    )}
  </div>
);

/** Small card that floats beside the hero phone, showing a moment from the app. */
const FloatCard = ({ icon: Icon, tint, title, sub, className }: { icon: LucideIcon; tint: string; title: string; sub: string; className: string }) => (
  <div
    aria-hidden="true"
    className={`absolute flex items-center gap-2.5 pl-2.5 pr-3.5 py-2.5 rounded-2xl bg-paper border border-mist shadow-[0_12px_30px_-10px_rgba(0,0,0,0.25)] ${className}`}
  >
    <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 ${tint}`}>
      <Icon className="w-4 h-4" strokeWidth={2.5} />
    </span>
    <span className="leading-tight">
      <span className="block text-xs font-semibold text-ink whitespace-nowrap">{title}</span>
      <span className="block text-[11px] text-stone whitespace-nowrap">{sub}</span>
    </span>
  </div>
);

/* ---------- "Try it" demo: example plans, no AI call, clearly labelled ---------- */

interface DemoTask {
  time: string;
  title: string;
  tag: string;
}
const DEMOS: { label: string; prompt: string; tasks: DemoTask[] }[] = [
  {
    label: 'Exam week',
    prompt: 'Biology exam on Friday, gym after class, and I want an early night',
    tasks: [
      { time: '09:00', title: 'Past questions: cell biology', tag: 'Hard task' },
      { time: '11:00', title: 'Make a one-page summary sheet', tag: 'Everyday' },
      { time: '16:30', title: 'Gym: upper body', tag: 'Everyday' },
      { time: '21:30', title: 'Light review, then lights out', tag: 'Easy' },
    ],
  },
  {
    label: 'New job',
    prompt: 'First week at my new job, need to learn the tools and still cook dinner',
    tasks: [
      { time: '08:30', title: 'Write 3 questions for my manager', tag: 'Hard task' },
      { time: '13:30', title: 'Watch the tool walkthrough videos', tag: 'Everyday' },
      { time: '17:30', title: 'Shop for the week on the way home', tag: 'Easy' },
      { time: '19:00', title: 'Cook something simple, no screens', tag: 'Easy' },
    ],
  },
  {
    label: 'Side project',
    prompt: 'Launch my small online shop this month around my 9 to 5',
    tasks: [
      { time: '07:00', title: 'Write the product descriptions', tag: 'Hard task' },
      { time: '12:30', title: 'Take 5 product photos at lunch', tag: 'Everyday' },
      { time: '20:00', title: 'Post a sneak peek for friends', tag: 'Everyday' },
      { time: '21:00', title: 'Plan tomorrow in 5 minutes', tag: 'Easy' },
    ],
  },
];

const TryIt = ({ onLaunchApp }: { onLaunchApp: () => void }) => {
  const [pick, setPick] = useState(0);
  const [typed, setTyped] = useState('');
  const [started, setStarted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const demo = DEMOS[pick];
  const done = typed.length >= demo.prompt.length;

  // Start typing the first time the demo is on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setStarted(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setStarted(true), io.disconnect()), {
      threshold: 0.4,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return setTyped(demo.prompt);
    setTyped('');
    let i = 0;
    const t = window.setInterval(() => {
      i += 2;
      setTyped(demo.prompt.slice(0, i));
      if (i >= demo.prompt.length) window.clearInterval(t);
    }, 28);
    return () => window.clearInterval(t);
  }, [pick, started, demo.prompt]);

  return (
    <div ref={ref} className="bg-paper rounded-3xl border border-mist p-5 sm:p-7 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)] space-y-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Example days">
        {DEMOS.map((d, i) => (
          <button
            key={d.label}
            role="tab"
            aria-selected={pick === i}
            onClick={() => setPick(i)}
            className={`min-h-[36px] px-4 rounded-pill text-sm font-semibold transition-colors ${
              pick === i ? 'bg-wine text-white' : 'bg-parchment text-ink border border-mist hover:border-wine'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-parchment border border-mist p-4 min-h-[76px]">
        <p className="text-xs text-stone mb-1">What's on your mind?</p>
        <p className="text-base text-ink">
          {typed}
          {!done && <span className="caret inline-block w-[2px] h-[1.1em] align-[-0.15em] bg-wine ml-0.5" />}
        </p>
      </div>

      <div className="space-y-2" aria-live="polite">
        <div className="flex items-center gap-2 text-xs font-semibold text-wine">
          <Sparkles className="w-4 h-4" />
          {done ? 'Your plan' : 'Making your plan...'}
        </div>
        {done ? (
          demo.tasks.map((t, i) => (
            <div
              key={`${pick}-${t.title}`}
              className="rise-in flex items-center gap-3 p-3 rounded-2xl border border-mist bg-paper"
              style={{ animationDelay: `${i * 110}ms` }}
            >
              <span className="w-[22px] h-[22px] rounded-full border-2 border-stone/40 shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium text-ink truncate">{t.title}</span>
                <span className="block text-xs text-stone">
                  {t.time} · {t.tag}
                </span>
              </span>
            </div>
          ))
        ) : (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[58px] rounded-2xl bg-mist/60 animate-pulse" />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <p className="text-xs text-stone">Example plan. Sign up to get one made for your own day.</p>
        <button
          onClick={onLaunchApp}
          className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-wine text-white text-sm font-semibold hover:opacity-90"
        >
          Make my real plan
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ---------- Energy: the same day, reordered by how you feel ---------- */

const DAY_TASKS: { title: string; load: EnergyLevel }[] = [
  { title: 'Write the essay introduction', load: 'high' },
  { title: 'Reply to the group chat', load: 'medium' },
  { title: 'Tidy your desk', load: 'low' },
  { title: 'Practice for the presentation', load: 'high' },
  { title: 'Water the plants', load: 'low' },
];
const ORDER: Record<EnergyLevel, EnergyLevel[]> = {
  high: ['high', 'medium', 'low'],
  medium: ['medium', 'high', 'low'],
  low: ['low', 'medium', 'high'],
};
const ENERGY_COPY: Record<EnergyLevel, { label: string; icon: LucideIcon; line: string }> = {
  high: { label: 'High', icon: BatteryFull, line: 'Hard things first, while you have the focus.' },
  medium: { label: 'Steady', icon: BatteryMedium, line: 'One thing at a time, easy wins in between.' },
  low: { label: 'Low', icon: BatteryLow, line: 'Start small. The hard stuff can wait for later.' },
};
const LOAD_TAG: Record<EnergyLevel, string> = { high: 'Hard', medium: 'Everyday', low: 'Easy' };

const EnergyDemo = () => {
  const [energy, setEnergy] = useState<EnergyLevel>('high');
  const sorted = [...DAY_TASKS].sort((a, b) => ORDER[energy].indexOf(a.load) - ORDER[energy].indexOf(b.load));
  return (
    <div className="bg-paper rounded-3xl border border-mist p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-sm font-semibold text-ink">How's your energy?</span>
        <div role="radiogroup" aria-label="Energy" className="grid grid-cols-3 p-0.5 rounded-xl bg-mist/70">
          {(Object.keys(ENERGY_COPY) as EnergyLevel[]).map((lvl) => (
            <button
              key={lvl}
              role="radio"
              aria-checked={energy === lvl}
              onClick={() => setEnergy(lvl)}
              className={`px-4 min-h-[36px] rounded-[10px] text-xs font-semibold transition-all ${
                energy === lvl ? 'bg-paper text-ink shadow-xs' : 'text-stone hover:text-ink'
              }`}
            >
              {ENERGY_COPY[lvl].label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-stone" aria-live="polite">
        {ENERGY_COPY[energy].line}
      </p>
      <ol className="space-y-2">
        {sorted.map((t, i) => (
          <li
            key={`${energy}-${t.title}`}
            className="rise-in flex items-center gap-3 p-3 rounded-2xl bg-parchment border border-mist"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="w-6 text-xs font-semibold text-stone tabular-nums">{i + 1}</span>
            <span className="flex-1 text-sm text-ink">{t.title}</span>
            <span className="text-[11px] font-semibold text-stone">{LOAD_TAG[t.load]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: MessageSquareText, title: 'Say what\'s on your plate', text: 'Type it like a text to a friend. Exams, work, gym, errands.' },
  { icon: ListChecks, title: 'Check the plan', text: 'Candence suggests times. Keep what you like, skip the rest.' },
  { icon: Check, title: 'Tick things off', text: 'Today shows what\'s next. Your goals and streaks grow as you go.' },
];

const SHOWCASE: { title: string; text: string; points: string[]; src: string; alt: string; coach?: boolean }[] = [
  {
    title: 'Big goals, small steps',
    text: 'Pick something you want to achieve and break it into steps you can actually do. The progress bar fills as you tick them off.',
    points: ['Link tasks to a goal so they count', 'See how close you are at a glance'],
    src: '/screens/goals-phone-light.webp',
    alt: 'The Goals screen showing "Pass my biology exam" at 50%, with its tasks and steps',
  },
  {
    title: 'Habits that stick',
    text: "Tap each day you did it. Your streak grows, and Today reminds you what's left.",
    points: ['Every day, weekdays, or a few times a week', 'Log a day you forgot, any time that week'],
    src: '/screens/habits-phone-light.webp',
    alt: 'The Habits screen with a 7-day grid for reading, drinking water and no phone after 11pm',
  },
  {
    title: 'A coach for the hard days',
    text: 'Feeling behind or stuck? Ask the coach. It knows your tasks and goals, and gives you one clear next step instead of a lecture.',
    points: ['Morning check-in and evening reflection', 'Optional reminders on your phone'],
    src: '/screens/coach-phone-light.webp',
    alt: 'The Coach screen answering "My biology exam is on Friday and I feel behind" with one focused suggestion',
    coach: true,
  },
];

export const LandingView = ({ onLaunchApp, onNavigate }: LandingViewProps) => (
  <div className="bg-parchment min-h-screen overflow-x-hidden">
    {/* Hero */}
    <section className="relative">
      {/* Soft color glow behind the hero (decorative). */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 right-[-10%] w-[620px] h-[620px] rounded-full bg-wine/10 sm:bg-wine/20 blur-[120px]" />
        <div className="absolute top-40 left-[-15%] w-[520px] h-[520px] rounded-full bg-violet/10 sm:bg-violet/15 blur-[120px]" />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-14 lg:gap-10 items-center">
          <div className="space-y-6 text-center lg:text-left">
            <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-pill bg-paper border border-mist text-xs font-semibold text-ink">
              <Sparkles className="w-3.5 h-3.5 text-violet" />
              A daily planner with an AI coach
            </p>
            <h1 className="text-[2.6rem] leading-[1.04] sm:text-6xl lg:text-7xl font-bold tracking-tight text-ink">
              Know exactly what to do{' '}
              <span className="bg-gradient-to-r from-wine to-violet bg-clip-text text-transparent">today.</span>
            </h1>
            <p className="text-stone text-lg sm:text-xl leading-relaxed max-w-xl mx-auto lg:mx-0">
              Tell Candence what's on your plate. It turns your tasks, goals and habits into one calm plan for the
              day, arranged around your energy.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
              <button
                onClick={onLaunchApp}
                className="group inline-flex items-center justify-center gap-2 min-h-[52px] px-7 rounded-2xl font-semibold text-base text-white bg-wine hover:opacity-90 transition-all shadow-[0_10px_30px_-10px_rgb(var(--c-wine))]"
              >
                <span>Plan my first day free</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <a
                href="#try-it"
                className="inline-flex items-center justify-center min-h-[52px] px-7 rounded-2xl font-semibold text-base text-ink bg-paper border border-mist hover:border-wine transition-all"
              >
                Try it without signing up
              </a>
            </div>
            <ul className="flex flex-wrap justify-center lg:justify-start gap-x-5 gap-y-1.5 text-sm text-stone">
              {['Free to use', 'Phone and computer', 'Your data stays yours'].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-wine" strokeWidth={3} />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative flex justify-center lg:justify-end">
            <div className="relative">
              <Phone
                src="/screens/today-phone-light.webp"
                darkSrc="/screens/today-phone-dark.webp"
                alt="The Today screen: a greeting, the next task with a Mark as done button, and the day's tasks by morning, afternoon and evening"
                eager
              />
              <FloatCard
                icon={Check}
                tint="bg-success"
                title="Revise cell biology notes"
                sub="Done at 10:12"
                className="float-slow -left-6 sm:-left-20 top-[38%]"
              />
              <FloatCard
                icon={Flame}
                tint="bg-[#ff9500]"
                title="5 days in a row"
                sub="Read 20 pages"
                className="float-slower -right-4 sm:-right-14 top-[14%]"
              />
              <FloatCard
                icon={Sparkles}
                tint="bg-violet"
                title="Plan ready"
                sub="4 tasks, nothing saved yet"
                className="float-slow hidden sm:flex -right-10 bottom-[12%]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>

    {/* How it works */}
    <section className="border-t border-mist py-14 lg:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <Reveal key={title} delay={i * 90}>
            <div className="h-full p-6 bg-paper rounded-3xl border border-mist space-y-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-lilac flex items-center justify-center text-violet">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-xs font-semibold text-stone">Step {i + 1}</span>
              </div>
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="text-sm text-stone leading-relaxed">{text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>

    {/* Try it */}
    <section id="try-it" className="border-t border-mist py-16 lg:py-24 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-10 lg:gap-16 items-center">
        <Reveal className="space-y-4 text-center lg:text-left">
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink">A plan in seconds, not an evening.</h2>
          <p className="text-stone text-lg leading-relaxed">
            Pick a day below and watch it turn into a plan with times that fit. In the app, you type your own, and
            nothing is saved until you say yes.
          </p>
        </Reveal>
        <Reveal delay={100}>
          <TryIt onLaunchApp={onLaunchApp} />
        </Reveal>
      </div>
    </section>

    {/* Today, on a bigger screen */}
    <section id="how-it-works" className="border-t border-mist py-16 lg:py-24 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <Reveal className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink">Your whole day, at a glance</h2>
          <p className="text-stone text-lg">
            Open Candence and the next thing to do is right at the top. Below it, your day in order: morning,
            afternoon, evening. Habits and goals sit alongside.
          </p>
        </Reveal>
        <Reveal>
          <div className="rounded-2xl sm:rounded-3xl border border-mist overflow-hidden shadow-[0_30px_80px_-30px_rgba(0,0,0,0.3)] bg-paper">
            <img
              src="/screens/today-desktop-light.webp"
              alt="Candence on a computer: the Today screen with the next task, the day's schedule, habits and goal progress"
              width={1600}
              height={1000}
              loading="lazy"
              decoding="async"
              className="only-light block w-full h-auto"
            />
            <img
              src="/screens/today-desktop-dark.webp"
              alt="Candence on a computer in dark mode: the Today screen"
              width={1600}
              height={1000}
              loading="lazy"
              decoding="async"
              className="only-dark w-full h-auto"
            />
          </div>
        </Reveal>
      </div>
    </section>

    {/* Energy */}
    <section className="border-t border-mist py-16 lg:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <Reveal className="space-y-4 text-center lg:text-left">
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-ink">Planned around how you feel.</h2>
          <p className="text-stone text-lg leading-relaxed">
            Some days you're full of energy, some days you're running on empty. Tap one and see the same day
            reorder itself, so you always know where to start.
          </p>
        </Reveal>
        <Reveal delay={100}>
          <EnergyDemo />
        </Reveal>
      </div>
    </section>

    {/* Feature showcase with real screens */}
    <section className="border-t border-mist">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 space-y-20 lg:space-y-28">
        {SHOWCASE.map((f, i) => (
          <div
            key={f.title}
            className={`grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16 items-center ${i % 2 ? 'md:[&>*:first-child]:order-2' : ''}`}
          >
            <Reveal className="space-y-4 text-center md:text-left">
              {f.coach && (
                <div className="flex justify-center md:justify-start">
                  <MascotAvatar size="md" glow={false} />
                </div>
              )}
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">{f.title}</h2>
              <p className="text-stone text-lg leading-relaxed">{f.text}</p>
              <ul className="space-y-2 pt-1 inline-block text-left">
                {f.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-ink">
                    <Check className="mt-1 w-4 h-4 text-wine shrink-0" strokeWidth={3} aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120} className="flex justify-center">
              <Phone src={f.src} alt={f.alt} />
            </Reveal>
          </div>
        ))}
      </div>
    </section>

    {/* Who it's for + privacy */}
    <section className="border-t border-mist py-16 lg:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <Reveal className="h-full">
          <div className="h-full p-7 bg-paper rounded-3xl border border-mist space-y-3">
            <h2 className="text-xl font-semibold text-ink">Made for busy people</h2>
            <p className="text-stone leading-relaxed">
              Students with exams and assignments, people starting their first job, anyone building something on
              the side, or just trying to keep life in order. If your to-do list lives in five places, Candence
              puts it in one.
            </p>
          </div>
        </Reveal>
        <Reveal className="h-full" delay={90}>
          <div className="h-full p-7 bg-paper rounded-3xl border border-mist space-y-3">
            <h2 className="text-xl font-semibold text-ink flex items-center gap-2">
              <Lock className="w-5 h-5 text-wine" />
              Your plans stay yours
            </h2>
            <p className="text-stone leading-relaxed">
              Your data is private to your account and syncs between your devices. AI plans are only added when you
              say yes, and you can delete your account and everything in it from Settings.
            </p>
            <button onClick={() => onNavigate?.('privacy')} className="text-sm font-semibold text-wine hover:opacity-80">
              Read the privacy policy
            </button>
          </div>
        </Reveal>
      </div>
    </section>

    {/* CTA */}
    <section className="relative bg-lagoon py-20 overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[700px] h-[300px] rounded-full bg-wine/30 blur-[100px]" />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <div className="flex justify-center">
          <AppIcon size="md" />
        </div>
        <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">Make tomorrow a clear day.</h2>
        <p className="text-white/80 max-w-lg mx-auto text-lg">
          Create your account, tell Candence one goal, and get your first plan in about a minute.
        </p>
        <button
          onClick={onLaunchApp}
          className="inline-flex items-center gap-2 min-h-[52px] px-8 rounded-2xl bg-white text-lagoon font-semibold text-base hover:opacity-90 transition-all"
        >
          <span>Plan my first day free</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>

    <footer className="border-t border-mist py-10 bg-parchment">
      <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AppIcon size="xs" />
          <span className="font-semibold text-ink text-sm">Candence</span>
          <span className="text-stone text-xs">© 2026 Candence</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-stone">
          <button onClick={() => onNavigate?.('privacy')} className="hover:text-ink transition-colors">
            Privacy Policy
          </button>
          <button onClick={() => onNavigate?.('terms')} className="hover:text-ink transition-colors">
            Terms of Service
          </button>
          <button onClick={onLaunchApp} className="text-wine font-semibold hover:underline">
            Sign in
          </button>
        </div>
      </div>
    </footer>
  </div>
);
