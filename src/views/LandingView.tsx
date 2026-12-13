import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Brain,
  CircleCheck,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  Target,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import type { EnergyLevel, ViewId } from '../types';
import { MascotAvatar } from '../components/common/MascotAvatar';

interface LandingViewProps {
  onLaunchApp: () => void;
  onJoinWaitlist: (email: string) => boolean;
  waitlistCount: number;
  onNavigate?: (view: ViewId) => void;
}

const ENERGY_PREVIEW: Record<
  EnergyLevel,
  { badge: string; icon: ReactNode; window: string; title: string; tasks: string[] }
> = {
  high: {
    badge: 'Deep Work',
    icon: <Sun className="w-4 h-4" />,
    title: 'Peak Focus Window',
    window: '08:00–12:00',
    tasks: [
      'Architect AI Copilot pipeline (90m)',
      'Draft Series Seed Pitch Deck (60m)',
      'High-intensity workout (45m)',
    ],
  },
  medium: {
    badge: 'Balanced Flow',
    icon: <Sunset className="w-4 h-4" />,
    title: 'Operational Window',
    window: '13:00–17:30',
    tasks: [
      'Review priority task checklist (45m)',
      'Organize upcoming weekly goals (30m)',
      'Refine daily study roadmap (40m)',
    ],
  },
  low: {
    badge: 'Recovery',
    icon: <Moon className="w-4 h-4" />,
    title: 'Recharge Window',
    window: '18:00–22:30',
    tasks: [
      'Read 15 pages of AI biography (20m)',
      'Hydrate & 20m restorative walk',
      'Log evening gratitude check-in (5m)',
    ],
  },
};

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Target,
    title: 'Goal OS',
    text: 'Deconstruct ambitious visions into actionable daily tasks and watch your progress bars fill up.',
  },
  {
    icon: Sparkles,
    title: 'AI Daily Planner',
    text: 'Type any ambition or day schedule. Candence AI suggests an actionable, energy-calibrated plan you can review before saving.',
  },
  {
    icon: CircleCheck,
    title: 'Habit Engine',
    text: 'Visual streak grids, compounding scoreboards, and friction-free daily check-ins.',
  },
];

const VISION: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Brain,
    title: 'The Idea',
    text: 'An AI-powered personal planner that turns ambitious goals into a simple, energy-calibrated daily routine.',
  },
  {
    icon: Users,
    title: 'The Target',
    text: 'Students, young professionals, and everyday people who want help deciding what to do each day.',
  },
  {
    icon: CircleCheck,
    title: 'What It Solves',
    text: 'Eliminates daily overwhelm, clears decision fatigue, and turns long-term goals into focused daily momentum.',
  },
  {
    icon: Zap,
    title: 'How It Works',
    text: 'Enter goals and tasks, or type a prompt into the AI Planner. Review the plan, save to your schedule, and stay on track.',
  },
];

const LEVELS: EnergyLevel[] = ['high', 'medium', 'low'];

export const LandingView = ({ onLaunchApp, onJoinWaitlist, waitlistCount, onNavigate }: LandingViewProps) => {
  const [email, setEmail] = useState('');
  const [joined, setJoined] = useState(false);
  const [energy, setEnergy] = useState<EnergyLevel>('high');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (email && email.includes('@') && onJoinWaitlist(email)) {
      setJoined(true);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
    }
  };

  const preview = ENERGY_PREVIEW[energy];

  return (
    <div className="bg-parchment min-h-screen">
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-24 lg:pt-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-pill bg-wine text-white text-xs font-medium">
              <span>Candence 2.0 · Life Operating System</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight text-ink leading-[1.05]">
              Turn scattered goals into <span className="text-wine">one clear daily plan.</span>
            </h1>
            <p className="text-stone text-lg leading-relaxed max-w-lg">
              Candence turns your goals into a simple daily plan. AI-powered personal planner for
              students, founders, and everyday people without the overwhelm.
            </p>

            {joined ? (
              <div className="p-5 bg-paper rounded-2xl border border-mist space-y-3">
                <div className="flex items-center gap-2 text-wine font-medium text-sm">
                  <CircleCheck className="w-5 h-5" />
                  <span>You're on the priority waitlist!</span>
                </div>
                <p className="text-stone text-sm">Check your inbox for your onboarding invite.</p>
                <button
                  onClick={onLaunchApp}
                  className="inline-flex items-center gap-2 text-sm font-medium text-violet hover:underline"
                >
                  <span>Launch interactive demo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2 max-w-md">
                  <input
                    type="email"
                    id="waitlist-email"
                    aria-label="Email address for early access waitlist"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    required
                    className="flex-1 px-4 py-3 rounded-2xl bg-paper border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
                  />
                  <button
                    type="submit"
                    aria-label="Submit waitlist application"
                    className="px-6 py-3 rounded-2xl font-medium text-sm text-white bg-wine hover:opacity-90 transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>Get Early Access</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2 text-stone text-xs">
                  <Users className="w-3.5 h-3.5" />
                  <span>
                    {waitlistCount > 0 ? `${waitlistCount} applicants on the waitlist` : 'Priority early access'}
                    {' · Zero spam'}
                  </span>
                </div>
              </form>
            )}

            <div>
              <button
                onClick={onLaunchApp}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-lilac text-ink text-sm font-medium border border-ink hover:opacity-85 transition-all"
              >
                <Zap className="w-4 h-4" />
                <span>Try Interactive Demo</span>
              </button>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <div className="w-full max-w-sm bg-paper rounded-2xl border border-mist p-6 space-y-5">
              <div className="flex items-center gap-3">
                <MascotAvatar size="sm" />
                <div>
                  <div className="text-sm font-semibold text-ink">Candence AI</div>
                  <div className="text-xs text-stone">Your life OS is ready</div>
                </div>
                <span className="ml-auto w-2 h-2 rounded-full bg-green-500" />
              </div>
              <p className="text-sm text-ink leading-relaxed italic border-l-2 border-lilac pl-3">
                "Ten goals, one calendar, and no direction? Let's turn that noise into one clear daily win."
              </p>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-mist">
                {[
                  { value: '14d', label: 'Habit Streak', color: 'text-wine' },
                  { value: '68%', label: 'Goal Progress', color: 'text-violet' },
                  { value: '92', label: 'Focus Score', color: 'text-wine' },
                ].map((stat) => (
                  <div key={stat.label} className="text-center">
                    <div className={`text-base font-semibold ${stat.color}`}>{stat.value}</div>
                    <div className="text-[10px] text-stone">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-mist">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-ink">Built for ambitious doers</h2>
          <p className="text-stone mt-3">One system instead of five disjointed apps.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-8 bg-paper rounded-2xl border border-mist space-y-4">
              <div className="w-10 h-10 rounded-xl bg-lilac flex items-center justify-center text-violet">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="text-stone text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Vision */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-mist">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-ink">The vision behind Candence</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {VISION.map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-6 bg-paper rounded-2xl border border-mist space-y-3">
              <div className="w-9 h-9 rounded-lg bg-parchment border border-mist flex items-center justify-center text-wine">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-ink text-sm">{title}</h3>
              <p className="text-stone text-xs leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Energy demo */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-mist">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          <div className="space-y-6">
            <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-ink">
              Candence adapts to your energy.
            </h2>
            <p className="text-stone leading-relaxed">
              Tell Candence how you feel and your schedule adapts in real-time. Low energy? Deep work
              defers. High energy? Breakthrough execution unlocks.
            </p>
            <div className="flex gap-2 flex-wrap">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  onClick={() => setEnergy(level)}
                  className={`px-4 py-2 rounded-2xl text-sm font-medium border capitalize transition-all ${
                    energy === level
                      ? 'bg-wine text-white border-wine'
                      : 'bg-paper text-ink border-mist hover:border-wine'
                  }`}
                >
                  {level} Energy
                </button>
              ))}
            </div>
          </div>
          <div className="bg-paper rounded-2xl border border-mist p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-wine">
              {preview.icon}
              <span>{preview.badge}</span>
              <span className="ml-auto text-stone font-normal">{preview.window}</span>
            </div>
            <h4 className="text-base font-semibold text-ink">{preview.title}</h4>
            <div className="space-y-2 pt-1">
              {preview.tasks.map((task, i) => (
                <div
                  key={task}
                  className="p-3 bg-parchment rounded-xl border border-mist flex items-center gap-3 text-sm text-ink"
                >
                  <span className="text-xs text-stone font-medium w-5">0{i + 1}</span>
                  <span>{task}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-lagoon py-20 mt-4">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-light tracking-tight text-white">
            Ready to run your life like a system?
          </h2>
          <p className="text-white/70 max-w-lg mx-auto">
            Build your personal operating system for daily execution, habits, and focus.
          </p>
          <button
            onClick={onLaunchApp}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-white text-lagoon font-medium text-sm hover:opacity-90 transition-all"
          >
            <span>Launch Candence</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-mist py-10 bg-parchment">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MascotAvatar size="xs" />
            <span className="font-semibold text-ink text-sm">Candence</span>
            <span className="text-stone text-xs">© 2026 AI Life Operating System</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-stone">
            <span>candence-app.vercel.app</span>
            <button onClick={() => onNavigate?.('privacy')} className="hover:text-ink transition-colors">
              Privacy Policy
            </button>
            <button onClick={() => onNavigate?.('terms')} className="hover:text-ink transition-colors">
              Terms of Service
            </button>
            <button onClick={onLaunchApp} className="text-violet hover:underline">
              Launch App
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
