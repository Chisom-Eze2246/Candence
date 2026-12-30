export type EnergyLevel = 'high' | 'medium' | 'low';
export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'completed';
export type TaskCategory = 'work' | 'learning' | 'health' | 'personal' | string;

export type ViewId =
  | 'landing'
  | 'dashboard'
  | 'plan'
  | 'goals'
  | 'habits'
  | 'coach'
  | 'privacy'
  | 'terms'
  | 'admin';

export interface Task {
  id: string;
  title: string;
  energy: EnergyLevel;
  /** Scheduled slot, "HH:MM". */
  time: string;
  durationMinutes: number;
  completed: boolean;
  category: TaskCategory;
  notes?: string;
  /** "YYYY-MM-DD" */
  dueDate?: string;
  /** "HH:MM" */
  dueTime?: string;
  priority: Priority;
  status: TaskStatus;
  goalId?: string;
}

export type NewTask = Omit<Task, 'id' | 'completed' | 'status'> & { status?: TaskStatus };

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
  targetDate?: string;
}

export type GoalStatus = 'active' | 'completed';

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: string;
  progress: number;
  targetDate: string;
  color: string;
  status: GoalStatus;
  milestones: Milestone[];
}

export type NewGoal = Omit<Goal, 'id' | 'progress' | 'status'> & {
  id?: string;
  status?: GoalStatus;
};

export interface Habit {
  id: string;
  title: string;
  streak: number;
  bestStreak: number;
  targetPerWeek: number;
  category: string;
  icon: string;
  /** "YYYY-MM-DD" dates the habit was checked in. */
  completedDates: string[];
}

export type NewHabit = Pick<Habit, 'title' | 'targetPerWeek' | 'category' | 'icon'>;

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  /** When it was sent (ISO). Older device-only messages may not have it. */
  createdAt?: string;
  suggestions?: string[];
}

export type CheckInKind = 'morning' | 'evening';

/** A morning check-in or evening reflection, one of each per day. */
export interface CheckIn {
  id: string;
  kind: CheckInKind;
  /** Local date, "YYYY-MM-DD". */
  day: string;
  energy?: EnergyLevel;
  /** 1 (rough) to 5 (great). Evening only. */
  mood?: number;
  /** Morning: one thing that would make today great. */
  intention?: string;
  /** Morning: ids of the tasks chosen as today's top priorities. */
  priorities?: string[];
  /** Evening: what went well. */
  wins?: string;
  /** Evening: one thing to do better tomorrow. */
  reflection?: string;
  createdAt: string;
}

/** When the user wakes and sleeps, and when Candence checks in. Times are "HH:MM". */
export interface DailyRhythm {
  wakeTime: string;
  sleepTime: string;
  morningCheckinTime: string;
  eveningReflectionTime: string;
  morningCheckinEnabled: boolean;
  eveningReflectionEnabled: boolean;
  /** Alert a few minutes before a task's time, also as a phone notification. */
  taskRemindersEnabled: boolean;
  /** IANA time zone, e.g. "Africa/Lagos". Used to send notifications at local time. */
  timezone: string;
}

export interface UserState extends DailyRhythm {
  name: string;
  currentEnergy: EnergyLevel;
  primaryGoals: string[];
  primaryFocus: string;
  onboardingCompleted: boolean;
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  chatHistory: ChatMessage[];
  checkins: CheckIn[];
  tourCompleted: boolean;
}

export interface UserProfile extends Partial<DailyRhythm> {
  fullName?: string;
  email?: string;
  onboardingCompleted: boolean;
  primaryFocus?: string;
  preferredEnergy?: EnergyLevel;
  tourCompleted?: boolean;
}

/** Shape returned by /api/plan and by the local fallback planner. */
export interface AIPlanTask {
  title: string;
  notes?: string;
  dueDate?: string;
  dueTime?: string;
  priority?: Priority;
  energy?: EnergyLevel;
  category?: string;
  durationMinutes?: number;
}

export interface AIPlanGoal {
  title: string;
  description?: string;
  category?: string;
  targetDate?: string;
}

export interface AIUsage {
  used: number;
  limit: number;
}

export interface AIPlan {
  reply: string;
  goal: AIPlanGoal | null;
  tasks: AIPlanTask[];
  suggestions?: string[];
  /** Today's AI plan count, when the server's daily limit is active. */
  usage?: AIUsage;
  /** True when the daily limit was hit and no AI plan was made. */
  limitReached?: boolean;
}
