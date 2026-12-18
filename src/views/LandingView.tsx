import { ArrowRight, BatteryFull, BatteryLow, BatteryMedium, Lock, type LucideIcon } from 'lucide-react';
import type { ViewId } from '../types';
import { MascotAvatar } from '../components/common/MascotAvatar';
import { AppIcon } from '../components/common/AppIcon';

interface LandingViewProps {
  onLaunchApp: () => void;
  onNavigate?: (view: ViewId) => void;
}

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

const SHOWCASE: { title: string; text: string; points: string[]; src: string; alt: string; coach?: boolean }[] = [
  {
    title: 'Plan your day in seconds',
    text: 'Type what\'s on your mind, like "exam on Friday, group project due, early night". Candence suggests a plan with times that fit your energy.',
    points: ['You see every task before anything is saved', 'Keep the ones you want, skip the rest'],
    src: '/screens/plan-phone-light.webp',
    alt: 'The Plan with AI sheet showing four suggested tasks for the day, ready to review',
  },
  {
    title: 'Big goals, small steps',
    text: 'Pick something you want to achieve and break it into steps you can actually do. The progress bar fills as you tick them off.',
    points: ['Link tasks to a goal so they count', 'See how close you are at a glance'],
    src: '/screens/goals-phone-light.webp',
    alt: 'The Goals screen showing "Pass my biology exam" at 50%, with its tasks and steps',
  },
  {
    title: 'Habits that stick',
    text: 'Tap each day you did it. Your streak grows, and Today reminds you what\'s left.',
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

const ENERGY: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: BatteryFull, title: 'High energy', text: 'Do the hard things first, while you have the focus for them.' },
  { icon: BatteryMedium, title: 'Steady', text: 'Work through your list one thing at a time.' },
  { icon: BatteryLow, title: 'Low energy', text: 'Start with small, easy tasks and go easy on yourself.' },
];

export const LandingView = ({ onLaunchApp, onNavigate }: LandingViewProps) => (
  <div className="bg-parchment min-h-screen overflow-x-hidden">
    {/* Hero */}
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-12 lg:gap-10 items-center">
        <div className="space-y-6 text-center lg:text-left">
          <p className="text-sm font-semibold text-wine">A daily planner with an AI coach</p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink leading-[1.05]">
            Know exactly what to do today.
          </h1>
          <p className="text-stone text-lg leading-relaxed max-w-xl mx-auto lg:mx-0">
            Candence puts your tasks, goals and habits in one simple plan for the day, arranged around
            your energy. When it all feels like too much, the coach helps you pick the next step.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
            <button
              onClick={onLaunchApp}
              className="inline-flex items-center justify-center gap-2 min-h-[50px] px-7 rounded-2xl font-semibold text-base text-white bg-wine hover:opacity-90 transition-all"
            >
              <span>Get started free</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center min-h-[50px] px-7 rounded-2xl font-semibold text-base text-ink bg-paper border border-mist hover:border-wine transition-all"
            >
              See how it works
            </a>
          </div>
          <p className="text-stone text-xs">
            Free to use. Works on your phone and computer, in light or dark mode.
          </p>
        </div>

        <div className="flex justify-center lg:justify-end">
          <Phone
            src="/screens/today-phone-light.webp"
            darkSrc="/screens/today-phone-dark.webp"
            alt="The Today screen: a greeting, the next task with a Mark as done button, and the day's tasks by morning, afternoon and evening"
            eager
          />
        </div>
      </div>
    </section>

    {/* Today, on a bigger screen */}
    <section id="how-it-works" className="border-t border-mist py-16 lg:py-24 scroll-mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">Your whole day, at a glance</h2>
          <p className="text-stone text-lg">
            Open Candence and the next thing to do is right at the top. Below it, your day in order:
            morning, afternoon, evening. Habits and goals sit alongside.
          </p>
        </div>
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
            <div className="space-y-4 text-center md:text-left">
              {f.coach && (
                <div className="flex justify-center md:justify-start">
                  <MascotAvatar size="md" glow={false} />
                </div>
              )}
              <h2 className="text-3xl font-bold tracking-tight text-ink">{f.title}</h2>
              <p className="text-stone text-lg leading-relaxed">{f.text}</p>
              <ul className="space-y-2 pt-1 inline-block text-left">
                {f.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-ink">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-wine shrink-0" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex justify-center">
              <Phone src={f.src} alt={f.alt} />
            </div>
          </div>
        ))}
      </div>
    </section>

    {/* Energy */}
    <section className="border-t border-mist py-16 lg:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink">Planned around how you feel</h2>
          <p className="text-stone text-lg">
            Some days you're full of energy, some days you're not. Tell Candence which kind of day it is
            and it suggests what to do first.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ENERGY.map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-6 bg-paper rounded-3xl border border-mist space-y-3">
              <div className="w-10 h-10 rounded-xl bg-lilac flex items-center justify-center text-violet">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-ink">{title}</h3>
              <p className="text-stone text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Who it's for + privacy */}
    <section className="border-t border-mist py-16 lg:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-7 bg-paper rounded-3xl border border-mist space-y-3">
          <h2 className="text-xl font-semibold text-ink">Made for busy people</h2>
          <p className="text-stone leading-relaxed">
            Students with exams and assignments, people starting their first job, anyone building
            something on the side, or just trying to keep life in order. If your to-do list lives in
            five places, Candence puts it in one.
          </p>
        </div>
        <div className="p-7 bg-paper rounded-3xl border border-mist space-y-3">
          <h2 className="text-xl font-semibold text-ink flex items-center gap-2">
            <Lock className="w-5 h-5 text-wine" />
            Your plans stay yours
          </h2>
          <p className="text-stone leading-relaxed">
            Your data is private to your account and syncs between your devices. AI plans are only
            added when you say yes, and you can delete your account and everything in it from Settings.
          </p>
          <button onClick={() => onNavigate?.('privacy')} className="text-sm font-semibold text-wine hover:opacity-80">
            Read the privacy policy
          </button>
        </div>
      </div>
    </section>

    {/* CTA */}
    <section className="bg-lagoon py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">Make tomorrow a clear day.</h2>
        <p className="text-white/80 max-w-lg mx-auto">
          Create your account, tell Candence one goal, and get your first plan in about a minute.
        </p>
        <button
          onClick={onLaunchApp}
          className="inline-flex items-center gap-2 min-h-[50px] px-8 rounded-2xl bg-white text-lagoon font-semibold text-base hover:opacity-90 transition-all"
        >
          <span>Get started free</span>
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
