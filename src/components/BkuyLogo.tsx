import React, { useId } from 'react';

interface BkuyLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const BkuyLogo: React.FC<BkuyLogoProps> = ({
  size = 'md',
  showTagline = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const iconDim = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const wordSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Custom Octagonal-Shield BKUY! Emblem reactive to active palette CSS variables */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDim} shrink-0 drop-shadow-md`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`bkuy_bg_${uid}`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--bk-sidebar)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--bk-surface-alt)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bk-accent)' }} />
          </linearGradient>
          <linearGradient id={`bkuy_bar_${uid}`} x1="16" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" style={{ stopColor: 'var(--bk-accent-fg)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--bk-accent-text)' }} />
          </linearGradient>
        </defs>
        <path
          d="M20 4H44L60 20V44L44 60H20L4 44V20L20 4Z"
          fill={`url(#bkuy_bg_${uid})`}
          style={{ stroke: 'var(--bk-accent-text)' }}
          strokeWidth="2.4"
        />
        <path
          d="M22.5 9.5H41.5L54.5 22.5V41.5L41.5 54.5H22.5L9.5 41.5V22.5L22.5 9.5Z"
          style={{ stroke: 'var(--bk-accent-text)' }}
          strokeOpacity="0.38"
          strokeWidth="1.2"
        />
        <path
          d="M20 18H33C38.2 18 41.5 20.8 41.5 24.8C41.5 27.6 39.8 29.8 37 30.8C40.5 31.8 42.8 34.5 42.8 38.2C42.8 42.9 38.9 46 33.2 46H20V18Z"
          fill="none"
          stroke={`url(#bkuy_bar_${uid})`}
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <path
          d="M20 31.5H35.5"
          style={{ stroke: 'var(--bk-accent-text)' }}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M47 16L45 27M46 31.5V34"
          style={{ stroke: 'var(--bk-accent-fg)' }}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>

      <div className="leading-none">
        <div className="flex items-baseline gap-1.5">
          <span className={`font-display font-extrabold tracking-tight ${wordSize} text-[var(--bk-text)]`}>
            BKUY!
          </span>
          <span className="text-[11px] font-mono font-semibold text-[var(--bk-accent-text)]">
            Belajarkuy
          </span>
        </div>
        {showTagline && (
          <div className="text-[11px] font-medium text-[var(--bk-muted)] mt-0.5">
            Learn Smarter, Not Harder
          </div>
        )}
      </div>
    </div>
  );
};
