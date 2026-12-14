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
  | 'terms';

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
  suggestions?: string[];
}

export interface WaitlistSubscriber {
  email: string;
  date: string;
}

export interface UserState {
  name: string;
  currentEnergy: EnergyLevel;
  wakeTime: string;
  sleepTime: string;
  primaryGoals: string[];
  primaryFocus: string;
  onboardingCompleted: boolean;
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  chatHistory: ChatMessage[];
  waitlistSubscribers: WaitlistSubscriber[];
}

export interface UserProfile {
  fullName?: string;
  email?: string;
  onboardingCompleted: boolean;
  primaryFocus?: string;
  preferredEnergy?: EnergyLevel;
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
