import { useState, type FormEvent } from 'react';
import { ArrowRight, CircleCheck, ShieldCheck, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { MascotAvatar } from './MascotAvatar';

interface WaitlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (email: string, role: string) => boolean;
}

const ROLES = [
  { value: 'Founder / Entrepreneur', label: 'AI Tech Startup Founder' },
  { value: 'Student & Young Professional', label: 'Student & Young Professional' },
  { value: 'Software Engineer', label: 'Software Engineer / Tech Operator' },
  { value: 'Personal Growth Enthusiast', label: 'High-Performance Doer' },
];

export const WaitlistModal = ({ isOpen, onClose, onJoin }: WaitlistModalProps) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Founder / Entrepreneur');
  const [joined, setJoined] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value || !value.includes('@')) return;
    if (onJoin(value, role)) {
      setJoined(true);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.5 } });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md p-6 sm:p-8 rounded-2xl bg-paper border border-mist shadow-xl relative space-y-6">
        <button
          onClick={onClose}
          aria-label="Close waitlist dialog"
          className="absolute top-5 right-5 p-1 rounded-xl text-stone hover:text-ink hover:bg-parchment transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center space-y-2">
          <MascotAvatar size="md" showStatus statusText="BETA" />
          <h3 className="text-xl sm:text-2xl font-light tracking-tight text-ink mt-2">
            Join the Candence Inner Circle
          </h3>
          <p className="text-xs sm:text-sm text-stone max-w-xs">
            Priority access to early builds, iOS & desktop beta, and founder community.
          </p>
        </div>

        {joined ? (
          <div className="p-5 rounded-2xl bg-parchment border border-mist text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-wine/10 text-wine mx-auto flex items-center justify-center">
              <CircleCheck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-semibold text-ink text-base">You're on the priority list!</h4>
              <p className="text-xs text-stone mt-1">
                We've reserved your priority early access for {email}.
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-wine text-white font-medium text-xs hover:opacity-90 transition-all"
            >
              Continue Exploring Demo
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="modal-waitlist-email" className="text-xs text-stone block mb-1">
                Your Email
              </label>
              <input
                id="modal-waitlist-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@venture.com"
                className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-sm text-ink focus:outline-none focus:border-wine transition-colors"
              />
            </div>
            <div>
              <label htmlFor="modal-waitlist-role" className="text-xs text-stone block mb-1">
                Your Primary Track
              </label>
              <select
                id="modal-waitlist-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-parchment border border-mist text-xs text-ink focus:outline-none focus:border-wine"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-stone">
              <ShieldCheck className="w-4 h-4 text-wine" />
              <span>Candence Early Access · 100% spam-free</span>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-wine text-white font-semibold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2"
            >
              <span>Secure Early Access</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
