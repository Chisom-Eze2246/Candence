import type { AIPlan, EnergyLevel, Goal, Task } from '../types';
import { toLocalISODate } from './storage';
import { supabase } from './supabase';

interface PlanContext {
  currentEnergy: EnergyLevel;
  tasks: Task[];
  goals: Goal[];
  name?: string;
}

const isoDaysFromNow = (days: number) =>
  toLocalISODate(new Date(Date.now() + days * 86_400_000));

const OFFLINE_NOTE = "I can't reach the AI right now, so here's a simple starting point. You can change anything before you save it.";

/** Built-in planner used when /api/plan is unreachable. Plain, honest and editable. */
export const fallbackPlan = (prompt: string): AIPlan => {
  const p = prompt.toLowerCase();
  const today = isoDaysFromNow(0);
  const tomorrow = isoDaysFromNow(1);

  if (p.includes('overwhelm') || p.includes('stress') || p.includes('too much')) {
    return {
      reply:
        "That's a lot to carry. Try this: pick the one task that would make the biggest difference today and do only that first. " +
        'Move anything that can wait to tomorrow, and take a short break before you start.\n\n' +
        "(I can't reach the AI right now, so this is general advice. Try again in a moment for a plan built around your tasks.)",
      goal: null,
      tasks: [],
      suggestions: ['Plan tomorrow morning', 'Break down my goal'],
    };
  }

  if (p.includes('exam') || p.includes('test') || p.includes('study')) {
    return {
      reply: OFFLINE_NOTE,
      goal: null,
      tasks: [
        {
          title: 'Study the hardest topic first',
          notes: 'Use past questions or test yourself instead of rereading.',
          dueDate: today,
          dueTime: '09:00',
          priority: 'high',
          energy: 'high',
          category: 'learning',
          durationMinutes: 90,
        },
        {
          title: 'Lunch and a short walk',
          notes: 'Step away from screens and drink some water.',
          dueDate: today,
          dueTime: '12:30',
          priority: 'medium',
          energy: 'low',
          category: 'health',
          durationMinutes: 45,
        },
        {
          title: 'Go over what you got wrong',
          notes: 'Focus on the questions you missed this morning.',
          dueDate: today,
          dueTime: '15:00',
          priority: 'medium',
          energy: 'medium',
          category: 'learning',
          durationMinutes: 60,
        },
        {
          title: 'Light review and pack your bag',
          notes: 'Keep it short and get to bed on time.',
          dueDate: today,
          dueTime: '20:00',
          priority: 'low',
          energy: 'low',
          category: 'learning',
          durationMinutes: 30,
        },
      ],
      suggestions: ['Add a break', 'Move the review earlier'],
    };
  }

  return {
    reply: OFFLINE_NOTE,
    goal: null,
    tasks: [
      {
        title: 'Write down the first small step',
        notes: `For: ${prompt.slice(0, 120)}`,
        dueDate: today,
        dueTime: '09:30',
        priority: 'high',
        energy: 'high',
        category: 'work',
        durationMinutes: 30,
      },
      {
        title: 'Do the first step',
        notes: 'Start with the part you can finish in one sitting.',
        dueDate: tomorrow,
        dueTime: '10:00',
        priority: 'medium',
        energy: 'medium',
        category: 'work',
        durationMinutes: 45,
      },
      {
        title: 'Check how it went and plan the next step',
        notes: 'What worked, and what will you do next?',
        dueDate: isoDaysFromNow(7),
        dueTime: '17:00',
        priority: 'low',
        energy: 'low',
        category: 'personal',
        durationMinutes: 20,
      },
    ],
    suggestions: ['Break it into smaller tasks', 'Change the times'],
  };
};

/** Ask the server-side planner (Gemini) for a plan; never throws. */
export const generatePlan = async (prompt: string, ctx: PlanContext): Promise<AIPlan> => {
  try {
    const { data: sessionData } = supabase ? await supabase.auth.getSession() : { data: null };
    const token = sessionData?.session?.access_token;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch('/api/plan', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt,
        today: toLocalISODate(new Date()),
        context: {
          name: ctx.name,
          currentEnergy: ctx.currentEnergy,
          tasks: ctx.tasks.slice(0, 8).map((t) => ({
            title: t.title,
            completed: t.completed,
            dueDate: t.dueDate,
            priority: t.priority,
          })),
          goals: ctx.goals.map((g) => ({
            title: g.title,
            progress: g.progress,
            category: g.category,
          })),
        },
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as AIPlan;
      if (data && (data.reply || data.tasks)) {
        return {
          reply: data.reply || '',
          goal: data.goal || null,
          tasks: data.tasks || [],
          suggestions: data.suggestions,
          usage: data.usage || undefined,
        };
      }
    }
    if (res.status === 429) {
      const data = await res.json().catch(() => ({}));
      return {
        reply:
          data.error ||
          "You've used all of today's AI plans. Your plans reset tomorrow, and you can still add tasks yourself.",
        goal: null,
        tasks: [],
        usage: data.usage || undefined,
        limitReached: true,
      };
    }
  } catch (err) {
    console.warn('Call to /api/plan failed, using structured plan fallback:', err);
  }
  return fallbackPlan(prompt);
};

/** Coach chat reply: a plan rendered as readable text. */
export const generateCoachResponse = async (
  message: string,
  ctx: PlanContext,
): Promise<string> => {
  try {
    const plan = await generatePlan(message, ctx);
    if (plan?.reply) {
      let text = plan.reply;
      if (plan.goal) text += `\n\n**Goal idea:** ${plan.goal.title}`;
      if (plan.tasks && plan.tasks.length > 0) {
        text +=
          '\n\n**Tasks I suggest:**\n' +
          plan.tasks
            .map((t) => `• ${t.title}${t.dueTime ? ` at ${t.dueTime}` : ''}`)
            .join('\n');
      }
      return text;
    }
  } catch (err) {
    console.warn('Coach response generation error:', err);
  }
  return fallbackPlan(message).reply;
};
