interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
  onClick?: () => void;
}

export function BrandLogo({ variant = 'light', size = 'md', onClick }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 24 : 28;
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#0B1535]';
  const ringStroke = variant === 'dark' ? '#FFFFFF' : '#0B1535';
  const textSize = size === 'sm' ? 'text-[16px]' : 'text-[18px]';

  const content = (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={variant === 'dark' ? '#162552' : '#0B1535'}
        />
        <circle
          cx="14.2"
          cy="14.2"
          r="7.2"
          stroke={variant === 'dark' ? ringStroke : '#FFFFFF'}
          strokeWidth="2.5"
        />
        <circle cx="14.2" cy="14.2" r="2.7" fill="#FF702E" />
        <path
          d="M19.8 19.8L25.6 25.6"
          stroke="#FF702E"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
      <span className={`font-display font-bold tracking-[-0.025em] ${textSize} ${textColor}`}>
        Loop Lens
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center cursor-pointer whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-[#3675F5]"
        aria-label="Loop Lens Home"
      >
        {content}
      </button>
    );
  }

  return content;
}
