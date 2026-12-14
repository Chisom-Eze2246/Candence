import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  Check,
  Circle,
  CircleCheck,
  Clock,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import confetti from "canvas-confetti";
import type { AIPlan, NewGoal, NewTask, UserState } from "../../types";
import { generatePlan } from "../../services/aiCoach";
import { makeId, todayISO } from "../../services/storage";

interface AIPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: UserState;
  onAddGoal: (goal: NewGoal) => void;
  onAddTask: (task: NewTask) => void;
}

const SUGGESTIONS = [
  "Plan my day based on my existing tasks & energy",
  "I want to learn Spanish in 3 months",
  "Plan my week: exam tomorrow and gym session",
  "Break down my startup goals into actionable tasks",
];

export const PRIORITY_BADGE: Record<string, string> = {
  high: "bg-wine/10 text-wine border-wine/20",
  medium: "bg-violet/10 text-violet border-violet/20",
  low: "bg-stone/10 text-stone border-stone/20",
};

export const AIPlanModal = ({
  isOpen,
  onClose,
  state,
  onAddGoal,
  onAddTask,
}: AIPlanModalProps) => {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<AIPlan | null>(null);
  const [includeGoal, setIncludeGoal] = useState(true);
  const [selected, setSelected] = useState<number[]>([]);
  const [saved, setSaved] = useState(false);

  if (!isOpen) return null;

  const propose = async (override?: string) => {
    const text = (override ?? prompt).trim();
    if (!text) return;
    setLoading(true);
    setPlan(null);
    setSaved(false);
    try {
      const result = await generatePlan(text, state);
      setPlan(result);
      setIncludeGoal(!!result.goal);
      setSelected((result.tasks || []).map((_, i) => i));
    } catch (err) {
      console.error("Failed to generate plan:", err);
    } finally {
      setLoading(false);
    }
  };

  const toggle = (index: number) =>
    setSelected((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );

  const save = () => {
    if (!plan) return;
    let goalId: string | undefined;
    if (includeGoal && plan.goal) {
      // Create the goal id here so the new tasks can link to the goal that is saved.
      goalId = makeId("goal");
      onAddGoal({
        id: goalId,
        title: plan.goal.title,
        description: plan.goal.description || "",
        category: plan.goal.category || "career",
        targetDate: plan.goal.targetDate || "",
        color: "#007aff",
        status: "active",
        milestones: [],
      });
    }
    selected
      .map((i) => plan.tasks[i])
      .filter(Boolean)
      .forEach((t) => {
        onAddTask({
          title: t.title,
          notes: t.notes,
          dueDate: t.dueDate || todayISO(),
          dueTime: t.dueTime || "10:00",
          time: t.dueTime || "10:00",
          priority: t.priority || "medium",
          energy: t.energy || "medium",
          category: t.category || "work",
          durationMinutes: t.durationMinutes || 30,
          goalId,
          status: "pending",
        });
      });
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
    setSaved(true);
    setTimeout(() => {
      onClose();
      setPlan(null);
      setPrompt("");
      setSaved(false);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
      <div className="relative w-full max-w-2xl bg-paper rounded-t-3xl sm:rounded-3xl shadow-sheet p-6 sm:p-7 space-y-6 max-h-[92dvh] overflow-y-auto sheet-in pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6">
        <div className="sheet-grabber sm:hidden -mt-3 mb-1" aria-hidden="true" />
        <button
          onClick={onClose}
          aria-label="Close AI Planner"
          className="absolute top-5 right-5 p-1.5 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-lilac flex items-center justify-center text-violet shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xl font-semibold text-ink">
              Plan with Candence AI
            </h3>
            <p className="text-xs text-stone">
              Turn your goals and daily schedules into concrete, reviewable
              action steps.
            </p>
          </div>
        </div>

        {!plan && (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="ai-planner-prompt"
                className="text-xs text-stone block mb-1.5 font-medium"
              >
                What would you like to achieve or plan?
              </label>
              <textarea
                id="ai-planner-prompt"
                rows={3}
                maxLength={800}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. 'I want to learn Spanish in 3 months', or 'Plan my day: exam tomorrow morning, gym in the afternoon'..."
                className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[12px] text-stone uppercase tracking-wide">
                Quick suggestions:
              </span>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setPrompt(s);
                      propose(s);
                    }}
                    className="text-xs px-3 py-1.5 rounded-xl bg-parchment border border-mist hover:border-wine text-stone hover:text-ink transition-colors text-left"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => propose()}
              disabled={loading || !prompt.trim()}
              className="w-full py-3 px-4 rounded-xl font-medium text-xs text-white bg-wine hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
            >
              {loading ? (
                <span className="animate-pulse">Consulting AI Planner...</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-lilac" />
                  <span>Propose Plan</span>
                </>
              )}
            </button>
          </div>
        )}

        {plan && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-parchment border border-mist space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-wine">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {plan.limitReached
                    ? "Daily AI limit reached"
                    : "AI Proposed Plan"}
                </span>
                {plan.usage && !plan.limitReached && (
                  <span className="ml-auto text-[11px] font-medium text-stone">
                    {Math.max(0, plan.usage.limit - plan.usage.used)} of{" "}
                    {plan.usage.limit} AI plans left today
                  </span>
                )}
              </div>
              <p className="text-xs text-stone leading-relaxed">{plan.reply}</p>
            </div>

            {plan.goal && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-violet" />
                    <span>Proposed Goal</span>
                  </span>
                  <label className="flex items-center gap-2 text-xs text-stone cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeGoal}
                      onChange={(e) => setIncludeGoal(e.target.checked)}
                      className="rounded border-mist text-wine focus:ring-wine"
                    />
                    <span>Include this goal</span>
                  </label>
                </div>
                <div
                  className={`p-4 rounded-xl border transition-all ${
                    includeGoal
                      ? "bg-paper border-violet/30 shadow-xs"
                      : "bg-parchment/60 border-mist opacity-50"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded-pill bg-lilac text-violet">
                        {plan.goal.category}
                      </span>
                      {plan.goal.targetDate && (
                        <span className="text-xs text-stone flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>Target: {plan.goal.targetDate}</span>
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-ink">
                      {plan.goal.title}
                    </h4>
                    {plan.goal.description && (
                      <p className="text-xs text-stone leading-relaxed">
                        {plan.goal.description}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!plan.limitReached && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Review Action Items ({selected.length}/{plan.tasks.length}{" "}
                    selected)
                  </span>
                  <span className="text-[12px] text-stone">
                    Click any item to include or skip
                  </span>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {plan.tasks.map((task, i) => {
                    const on = selected.includes(i);
                    return (
                      <div
                        key={i}
                        onClick={() => toggle(i)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                          on
                            ? "bg-paper border-wine shadow-xs"
                            : "bg-parchment/60 border-mist opacity-50"
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 ${
                            on ? "text-wine" : "text-mist border border-mist"
                          }`}
                        >
                          {on ? (
                            <CircleCheck className="w-4 h-4" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </span>
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p
                              className={`text-xs font-medium ${on ? "text-ink" : "text-stone"}`}
                            >
                              {task.title}
                            </p>
                            {task.priority && (
                              <span
                                className={`text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-pill border ${PRIORITY_BADGE[task.priority]}`}
                              >
                                {task.priority}
                              </span>
                            )}
                          </div>
                          {task.notes && (
                            <p className="text-[12px] text-stone leading-relaxed">
                              {task.notes}
                            </p>
                          )}
                          <div className="flex items-center gap-3 text-[11px] text-stone pt-0.5">
                            <span className="flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              <span>
                                {task.dueTime || "10:00"} (
                                {task.durationMinutes || 30}m)
                              </span>
                            </span>
                            {task.dueDate && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-2.5 h-2.5" />
                                <span>{task.dueDate}</span>
                              </span>
                            )}
                            <span className="capitalize">{task.category}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-mist flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPlan(null)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-parchment border border-mist text-xs font-medium text-stone hover:text-ink transition-colors"
              >
                Change Prompt
              </button>
              <button
                type="button"
                onClick={save}
                disabled={
                  saved ||
                  (selected.length === 0 && !(includeGoal && plan.goal))
                }
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-medium text-xs text-white bg-wine hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
              >
                {saved ? (
                  <>
                    <Check className="w-4 h-4 text-green-300" />
                    <span>Added to your plan!</span>
                  </>
                ) : (
                  <>
                    <span>
                      Add to my plan ({selected.length} tasks
                      {includeGoal && plan.goal ? " + 1 goal" : ""})
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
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
