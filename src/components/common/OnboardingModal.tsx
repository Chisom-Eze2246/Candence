import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Check, Circle, CircleAlert, CircleCheck, Clock, Sparkles, Target, Zap } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { AIPlan, DailyRhythm, EnergyLevel, NewGoal, NewTask, UserState } from '../../types';
import { generatePlan } from '../../services/aiCoach';
import { browserTimezone, todayISO } from '../../services/storage';
import { RhythmFields } from './RhythmFields';
import { pickRhythm } from './DailyRhythmModal';
import { MascotAvatar } from './MascotAvatar';
import { PRIORITY_BADGE } from './AIPlanModal';

export interface OnboardingResult {
  name: string;
  primaryFocus: string;
  energy: EnergyLevel;
  rhythm: DailyRhythm;
  goal?: NewGoal;
  tasks: NewTask[];
}

interface OnboardingModalProps {
  isOpen: boolean;
  initialName?: string;
  initialEnergy?: EnergyLevel;
  state: UserState;
  userId?: string;
  onComplete: (result: OnboardingResult) => Promise<void>;
}

const FOCUS_OPTIONS = [
  'Student / Studying',
  'Young Professional',
  'Founder / Builder',
  'Everyday Organization',
];

const EXAMPLES = [
  'Plan my day: focused work, workout, and evening rest',
  'I want to learn Spanish in 3 months',
  'Build a consistent morning routine this week',
];

const ENERGY_OPTIONS: { value: EnergyLevel; label: string; desc: string }[] = [
  { value: 'high', label: 'High Energy', desc: 'Deep focus' },
  { value: 'medium', label: 'Balanced', desc: 'Steady pace' },
  { value: 'low', label: 'Recharge', desc: 'Light tasks' },
];

export const OnboardingModal = ({
  isOpen,
  initialName,
  initialEnergy,
  state,
  userId,
  onComplete,
}: OnboardingModalProps) => {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(initialName || 'Friend');
  const [focus, setFocus] = useState('Young Professional');
  const [energy, setEnergy] = useState<EnergyLevel>(initialEnergy || 'high');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<AIPlan | null>(null);
  const [includeGoal, setIncludeGoal] = useState(true);
  const [selected, setSelected] = useState<number[]>([]);
  const [rhythm, setRhythm] = useState<DailyRhythm>(() => pickRhythm(state));

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setName(initialName || 'Friend');
    setEnergy(initialEnergy || 'high');
    setPrompt('');
    setPlan(null);
    setError(null);
    setSaving(false);
    setRhythm({ ...pickRhythm(state), timezone: browserTimezone() });
    // state is read once when the setup opens.
  }, [isOpen, initialName, initialEnergy]);

  if (!isOpen) return null;

  const displayName = () => name.trim() || 'Friend';

  const generate = async (override?: string) => {
    const text = (override ?? prompt).trim();
    if (!text) return;
    setError(null);
    setGenerating(true);
    try {
      const result = await generatePlan(text, { ...state, name: displayName(), currentEnergy: energy });
      if (result.limitReached) {
        setError(result.reply);
        return;
      }
      setPlan(result);
      setIncludeGoal(!!result.goal);
      setSelected((result.tasks || []).map((_, i) => i));
      setStep(4);
    } catch {
      setError(
        'Could not generate a starter plan right now. You can try again or start with a clean workspace.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const toggle = (index: number) =>
    setSelected((prev) => (prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]));

  const skip = async () => {
    setSaving(true);
    try {
      await onComplete({ name: displayName(), primaryFocus: focus, energy, rhythm, tasks: [] });
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!plan) return;
    setSaving(true);
    try {
      const goal: NewGoal | undefined =
        includeGoal && plan.goal
          ? {
              title: plan.goal.title,
              description: plan.goal.description || '',
              category: plan.goal.category || 'career',
              targetDate: plan.goal.targetDate || '',
              color: '#007aff',
              status: 'active',
              milestones: [],
            }
          : undefined;
      const tasks: NewTask[] = selected
        .map((i) => plan.tasks[i])
        .filter(Boolean)
        .map((t) => ({
          title: t.title,
          notes: t.notes,
          dueDate: t.dueDate || todayISO(),
          dueTime: t.dueTime || '10:00',
          time: t.dueTime || '10:00',
          priority: t.priority || 'medium',
          energy: t.energy || energy,
          category: t.category || 'work',
          durationMinutes: t.durationMinutes || 30,
          status: 'pending',
        }));
      await onComplete({ name: displayName(), primaryFocus: focus, energy, rhythm, goal, tasks });
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
      <div className="relative w-full max-w-xl bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-8 space-y-6 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MascotAvatar size="sm" />
            <div>
              <span className="block whitespace-nowrap text-[12px] font-semibold uppercase tracking-wider text-wine">
                Welcome Setup · Step {step} of 4
              </span>
              <h2 className="text-lg sm:text-xl font-semibold text-ink leading-tight">
                {step === 1 && 'Make Candence yours'}
                {step === 2 && 'Your daily rhythm'}
                {step === 3 && 'Turn a goal into your first plan'}
                {step === 4 && 'Review your starter plan'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={skip}
            disabled={saving}
            className="text-xs font-medium text-stone hover:text-ink underline underline-offset-2 shrink-0"
          >
            Skip setup
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={`h-1.5 rounded-full transition-colors ${step >= n ? 'bg-wine' : 'bg-mist'}`} />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="onboarding-name" className="text-xs font-medium text-stone block mb-1.5">
                What should Candence call you?
              </label>
              <input
                id="onboarding-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your first name"
                maxLength={50}
                className="w-full px-4 py-2.5 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
              />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-stone block">What are you mostly planning for?</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FOCUS_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setFocus(option)}
                    className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium text-left transition-all ${
                      focus === option
                        ? 'bg-wine text-white border-wine'
                        : 'bg-parchment text-ink border-mist hover:border-wine'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-stone flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-wine" />
                <span>How is your energy right now?</span>
              </span>
              <div className="grid grid-cols-3 gap-2">
                {ENERGY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setEnergy(option.value)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      energy === option.value
                        ? 'bg-lilac/40 border-violet text-ink'
                        : 'bg-parchment border-mist text-stone hover:border-ink'
                    }`}
                  >
                    <div className="text-xs font-semibold text-ink">{option.label}</div>
                    <div className="text-[12px] text-stone">{option.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all inline-flex items-center justify-center gap-2"
              >
                <span>Next: Your Daily Rhythm</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-xs text-stone leading-relaxed">
              Candence plans around your energy. Tell it when you wake and sleep, and it will check in each
              morning and evening at the right time.
            </p>
            <RhythmFields value={rhythm} onChange={setRhythm} userId={userId} />
            <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl border border-mist bg-parchment text-xs font-medium text-stone hover:text-ink inline-flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all inline-flex items-center justify-center gap-2"
              >
                <span>Next: Set Your First Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-xs text-stone leading-relaxed">
              Type one goal you want to make progress on, or tell Candence what your day looks like.
              You'll get to review everything before anything is saved.
            </p>
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
                <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div>
              <label htmlFor="onboarding-goal-prompt" className="text-xs font-medium text-stone block mb-1.5">
                What would you like to plan first?
              </label>
              <textarea
                id="onboarding-goal-prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={800}
                placeholder="e.g. 'I want to prepare for my biology exam next week' or 'Plan my day: finish resume and hit the gym'"
                className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[12px] text-stone uppercase tracking-wide">Or tap an example:</span>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={generating}
                    onClick={() => {
                      setPrompt(example);
                      generate(example);
                    }}
                    className="text-xs px-3 py-1.5 rounded-xl bg-parchment border border-mist hover:border-wine text-stone hover:text-ink transition-colors text-left"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={() => generate()}
                disabled={generating || !prompt.trim()}
                className="w-full py-3 px-4 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {generating ? (
                  <span className="animate-pulse">Creating your starter plan...</span>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-lilac" />
                    <span>Generate Starter Plan with AI</span>
                  </>
                )}
              </button>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={generating}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl border border-mist bg-parchment text-xs font-medium text-stone hover:text-ink inline-flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={skip}
                  disabled={saving || generating}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl border border-mist bg-paper text-xs font-medium text-ink hover:border-wine transition-colors"
                >
                  {saving ? 'Opening workspace...' : 'Skip AI & start with a clean slate'}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 4 && plan && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-parchment border border-mist space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-wine">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Your Proposed Starter Plan</span>
              </div>
              <p className="text-xs text-stone leading-relaxed">{plan.reply}</p>
            </div>

            {plan.goal && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-violet" />
                    <span>Starter Goal</span>
                  </span>
                  <label className="flex items-center gap-2 text-xs text-stone cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeGoal}
                      onChange={(e) => setIncludeGoal(e.target.checked)}
                      className="rounded border-mist text-wine focus:ring-wine"
                    />
                    <span>Include goal</span>
                  </label>
                </div>
                <div
                  className={`p-3.5 rounded-xl border transition-all ${
                    includeGoal ? 'bg-paper border-violet/30' : 'bg-parchment/60 border-mist opacity-50'
                  }`}
                >
                  <div className="text-sm font-semibold text-ink">{plan.goal.title}</div>
                  {plan.goal.description && <p className="text-xs text-stone mt-1">{plan.goal.description}</p>}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  Tasks to Add ({selected.length}/{plan.tasks.length})
                </span>
                <span className="text-[12px] text-stone">Tap any task to include or skip</span>
              </div>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {plan.tasks.map((task, i) => {
                  const on = selected.includes(i);
                  return (
                    <div
                      key={i}
                      onClick={() => toggle(i)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                        on ? 'bg-paper border-wine' : 'bg-parchment/60 border-mist opacity-50'
                      }`}
                    >
                      <span className={`mt-0.5 shrink-0 ${on ? 'text-wine' : 'text-stone'}`}>
                        {on ? <CircleCheck className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                      </span>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium text-ink">{task.title}</span>
                          {task.priority && (
                            <span
                              className={`text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-pill border ${PRIORITY_BADGE[task.priority]}`}
                            >
                              {task.priority}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-stone">
                          <span className="flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            <span>{task.dueTime || '10:00'}</span>
                          </span>
                          {task.dueDate && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-2.5 h-2.5" />
                              <span>{task.dueDate}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-mist flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setStep(3)}
                disabled={saving}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-parchment border border-mist text-xs font-medium text-stone hover:text-ink"
              >
                Try Different Prompt
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving || (selected.length === 0 && !includeGoal)}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-wine text-white text-xs font-medium hover:opacity-90 transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? (
                  <span>Saving your plan...</span>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Save & Open Dashboard</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
