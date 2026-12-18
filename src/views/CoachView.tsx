import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Send } from 'lucide-react';
import { MascotAvatar } from '../components/common/MascotAvatar';
import type { EnergyLevel, UserState } from '../types';

interface CoachViewProps {
  state: UserState;
  onSendMessage(text: string): void;
  /** Part of the view contract; not used by this view. */
  onSetEnergy(energy: EnergyLevel): void;
}

const QUICK_PROMPTS = [
  { label: 'Plan my afternoon', query: 'Help me plan the rest of my afternoon based on my energy' },
  { label: 'I feel overwhelmed', query: 'I feel overwhelmed with tasks right now' },
  { label: 'Break down my goal', query: 'Help me break my main goal into small daily tasks' },
  { label: 'Plan tomorrow morning', query: 'Help me plan a clear, realistic schedule for tomorrow morning' },
];

/** Shows **bold** from coach replies as bold text instead of raw asterisks. */
const renderText = (text: string) =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );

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

  // Keep "thinking" up until the coach's reply actually arrives (or 40 s pass).
  const last = state.chatHistory[state.chatHistory.length - 1];
  useEffect(() => {
    if (last?.sender === 'assistant') setIsThinking(false);
  }, [last]);
  useEffect(() => {
    if (!isThinking) return;
    const t = window.setTimeout(() => setIsThinking(false), 40_000);
    return () => window.clearTimeout(t);
  }, [isThinking]);

  const handleSend = (preset?: string) => {
    const text = preset || input;
    if (!text.trim()) return;
    onSendMessage(text);
    setInput('');
    setIsThinking(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    handleSend();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-3 md:py-6 flex flex-col h-[calc(100dvh-11rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-4rem)]">
      <div className="flex items-center gap-3 mb-4">
        <MascotAvatar size="md" glow={false} />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Coach</h1>
          <p className="text-xs text-stone mt-0.5">
            Ask for help planning your day, a goal, or when it all feels like too much.
          </p>
        </div>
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
                  <p className="whitespace-pre-line">{renderText(message.text)}</p>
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
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-paper border border-mist hover:border-wine text-xs text-ink transition-all text-left"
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

      <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {QUICK_PROMPTS.map((prompt, index) => (
          <button
            key={index}
            onClick={() => handleSend(prompt.query)}
            className="shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-pill bg-paper border border-mist hover:border-wine text-xs text-ink transition-colors"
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
          placeholder="Ask your coach anything"
          aria-label="Message your coach"
          className="flex-1 bg-transparent px-3 py-2 text-sm text-ink focus:outline-none placeholder:text-stone"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          aria-label="Send"
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-wine text-white hover:opacity-90 disabled:opacity-40 transition-all"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
