import { useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import type { UserState } from '../../types';
import { MascotAvatar } from './MascotAvatar';

interface FloatingCoachWidgetProps {
  state: UserState;
  onSendMessage: (text: string) => void;
  onNavigateToCoach: () => void;
  /** Sit above the mobile bottom navigation when it is showing. */
  raised?: boolean;
}

const QUICK_PROMPTS = [
  { label: 'Overwhelmed', message: 'I feel overwhelmed with tasks' },
  { label: 'Tune Routine', message: 'Tune my routine' },
];

export const FloatingCoachWidget = ({
  state,
  onSendMessage,
  onNavigateToCoach,
  raised = false,
}: FloatingCoachWidgetProps) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const lastReply = [...state.chatHistory].reverse().find((m) => m.sender === 'assistant');

  return (
    <div className={`fixed right-4 sm:bottom-6 sm:right-6 z-40 ${raised ? 'bottom-20' : 'bottom-4'}`}>
      {open && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-80 md:w-96 bg-paper rounded-2xl border border-mist shadow-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-mist">
            <div className="flex items-center gap-2">
              <MascotAvatar size="xs" />
              <div>
                <div className="text-xs font-semibold text-ink">Candence Quick Chat</div>
                <div className="text-[10px] text-wine capitalize">{state.currentEnergy} energy</div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onNavigateToCoach}
                className="text-[10px] font-medium text-violet hover:underline px-2 py-0.5 rounded bg-lilac"
              >
                Full Screen
              </button>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close quick chat drawer"
                className="p-1 rounded-lg text-stone hover:text-ink hover:bg-parchment"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {lastReply && (
            <div className="p-3 rounded-xl bg-parchment border border-mist text-xs text-ink max-h-36 overflow-y-auto leading-relaxed">
              <p className="whitespace-pre-line">{lastReply.text}</p>
            </div>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px]">
            {QUICK_PROMPTS.map(({ label, message }) => (
              <button
                key={label}
                onClick={() => onSendMessage(message)}
                className="px-2 py-1 rounded-lg bg-parchment border border-mist hover:border-wine text-stone hover:text-wine whitespace-nowrap transition-colors"
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              aria-label="Ask Candence anything"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything..."
              className="flex-1 px-3 py-1.5 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine transition-colors"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={!input.trim()}
              className="p-1.5 rounded-xl bg-wine text-white hover:opacity-90 disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        data-tour="coach-widget"
        aria-label="Open Candence quick assistant"
        className="relative group p-1.5 rounded-2xl bg-paper border border-mist shadow-lg hover:border-wine hover:shadow-xl transition-all flex items-center gap-2"
      >
        <MascotAvatar size="sm" showStatus={!open} statusText="AI" />
        <span className="hidden sm:inline-block pr-2 text-xs font-medium text-ink group-hover:text-wine transition-colors">
          Ask Candence
        </span>
      </button>
    </div>
  );
};
