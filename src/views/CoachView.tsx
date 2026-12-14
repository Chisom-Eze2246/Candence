import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { MascotAvatar } from '../components/common/MascotAvatar';
import type { EnergyLevel, UserState } from '../types';

interface CoachViewProps {
  state: UserState;
  onSendMessage(text: string): void;
  /** Part of the view contract; not used by this view. */
  onSetEnergy(energy: EnergyLevel): void;
}

const QUICK_PROMPTS = [
  {
    label: 'Tune my afternoon schedule',
    query: 'Tune my afternoon schedule based on my energy',
  },
  {
    label: 'I feel overwhelmed',
    query: 'I feel overwhelmed with tasks right now',
  },
  {
    label: 'Deconstruct my goal',
    query: 'Help me break down my main goal into manageable daily tasks',
  },
  {
    label: 'Plan tomorrow morning',
    query: 'Help me plan a clear, realistic schedule for tomorrow morning',
  },
];

export const CoachView = ({ state, onSendMessage }: CoachViewProps) => {
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [state.chatHistory, isThinking]);

  const handleSend = (preset?: string) => {
    const text = preset || input;
    if (!text.trim()) return;
    onSendMessage(text);
    setInput('');
    setIsThinking(true);
    setTimeout(() => {
      setIsThinking(false);
    }, 600);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSend();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col h-[calc(100vh-5rem)] bg-parchment">
      <div className="bg-paper rounded-2xl border border-mist p-4 sm:p-5 flex items-center justify-between mb-4">
        <div className="flex items-center gap-3.5">
          <MascotAvatar size="md" glow={false} showStatus statusText="ONLINE" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-base text-ink">Candence AI Coach</h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-pill bg-lilac text-violet border border-violet/20">
                AI ACTIVE
              </span>
            </div>
            <p className="text-xs text-stone mt-0.5">
              {state.tasks.length} tasks · {state.goals.length} goals · {state.currentEnergy} energy
            </p>
          </div>
        </div>
        <button
          onClick={() => handleSend('Auto-balance my daily schedule')}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-parchment border border-mist text-xs font-medium text-ink hover:border-wine transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5 text-violet" />
          <span>Auto-Tune</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-2 mb-4">
        {state.chatHistory.map((message) => {
          const isAssistant = message.sender === 'assistant';
          return (
            <div key={message.id} className={`flex gap-3 ${isAssistant ? 'justify-start' : 'justify-end'}`}>
              {isAssistant && (
                <div className="shrink-0 mt-1">
                  <MascotAvatar size="xs" glow={false} />
                </div>
              )}
              <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                <div
                  className={`p-4 rounded-2xl text-sm leading-relaxed ${
                    isAssistant
                      ? 'bg-paper border border-mist text-ink rounded-tl-sm'
                      : 'bg-wine text-white font-medium rounded-tr-sm'
                  }`}
                >
                  <p className="whitespace-pre-line">{message.text}</p>
                </div>
                <div
                  className={`flex items-center gap-2 text-[11px] text-stone ${isAssistant ? 'justify-start' : 'justify-end'}`}
                >
                  <span>{message.timestamp}</span>
                </div>
                {isAssistant && message.suggestions && message.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {message.suggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        onClick={() => handleSend(suggestion)}
                        className="px-2.5 py-1 rounded-lg bg-parchment border border-mist hover:border-violet text-[12px] text-stone hover:text-violet transition-all text-left"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {isThinking && (
          <div className="flex gap-3 justify-start items-center">
            <MascotAvatar size="xs" glow={false} />
            <div className="px-4 py-2.5 rounded-2xl bg-paper border border-mist flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-wine animate-ping" />
              <span className="text-xs text-stone">Candence is thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        {QUICK_PROMPTS.map((prompt, index) => (
          <button
            key={index}
            onClick={() => handleSend(prompt.query)}
            className="px-3 py-1.5 rounded-pill bg-paper border border-mist hover:border-wine text-xs text-stone hover:text-wine transition-colors"
          >
            {prompt.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-paper border border-mist rounded-2xl p-2 flex items-center gap-2 focus-within:border-wine transition-colors"
      >
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask Candence anything about your goals, habits, or schedule..."
          className="flex-1 bg-transparent px-3 py-2 text-sm text-ink focus:outline-none placeholder:text-stone"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="p-2.5 rounded-xl bg-wine text-white hover:opacity-90 disabled:opacity-40 transition-all"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
