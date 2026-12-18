type AppIconSize = 'xs' | 'sm' | 'md';

const SIZES: Record<AppIconSize, string> = {
  xs: 'w-7 h-7',
  sm: 'w-10 h-10',
  md: 'w-14 h-14',
};

/**
 * The Candence app icon (public/favicon.svg): the brand mark for the top bar, sign-in,
 * onboarding and footer. The mascot (MascotAvatar) is reserved for the AI coach.
 */
export const AppIcon = ({ size = 'sm', className = '' }: { size?: AppIconSize; className?: string }) => (
  <img
    src="/favicon.svg"
    alt=""
    aria-hidden="true"
    width={56}
    height={56}
    decoding="async"
    className={`${SIZES[size]} shrink-0 drop-shadow-[0_2px_6px_rgba(10,108,255,0.25)] ${className}`}
  />
);
