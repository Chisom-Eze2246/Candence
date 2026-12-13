type MascotSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';

interface MascotAvatarProps {
  size?: MascotSize;
  showStatus?: boolean;
  statusText?: string;
  /** Kept for compatibility with older call sites; the light theme has no glow. */
  glow?: boolean;
  className?: string;
}

const SIZES: Record<MascotSize, string> = {
  xs: 'w-7 h-7',
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  xl: 'w-32 h-32',
  hero: 'w-64 h-64 sm:w-80 sm:h-80',
};

export const MascotAvatar = ({
  size = 'md',
  showStatus = false,
  statusText,
  className = '',
}: MascotAvatarProps) => (
  <div className={`relative inline-flex items-center justify-center ${className}`}>
    <div
      className={`relative overflow-hidden rounded-2xl border border-mist bg-parchment ${SIZES[size]} transition-transform duration-300 hover:scale-105`}
    >
      <img
        src="/mindmate-mascot.jpg"
        alt="Candence AI Mascot"
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover object-top rounded-[14px]"
      />
    </div>
    {showStatus && (
      <div className="absolute -bottom-1 -right-1 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-paper border border-mist text-[9px] font-medium text-wine shadow-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
        <span>{statusText || 'ONLINE'}</span>
      </div>
    )}
  </div>
);
