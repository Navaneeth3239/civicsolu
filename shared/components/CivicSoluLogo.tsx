import React from 'react';

interface CivicSoluLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const CivicSoluLogo: React.FC<CivicSoluLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
}) => {
  const iconDim = size === 'sm' ? 28 : size === 'lg' ? 40 : 32;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const primaryText = variant === 'light' ? 'text-white' : 'text-[#14243A]';
  const accentText = variant === 'light' ? 'text-[#5EEAD4]' : 'text-[#087F82]';
  const subText = variant === 'light' ? 'text-slate-300' : 'text-slate-500';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="32"
          height="32"
          rx="9"
          fill={variant === 'light' ? '#087F82' : '#14243A'}
        />
        <path
          d="M11 25V13.5L18 9L25 13.5V25H20.5V19H15.5V25H11Z"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M15.5 14.5L17.4 16.4L21 12.8"
          stroke={variant === 'light' ? '#FFFFFF' : '#2DD4BF'}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="leading-tight">
        <div className={`font-bold tracking-tight ${textSize} ${primaryText}`}>
          Civic<span className={accentText}>Solu</span>
        </div>
        {showTagline && (
          <div className={`text-[11px] font-medium tracking-wide ${subText}`}>
            Apartment Maintenance &amp; Operations
          </div>
        )}
      </div>
    </div>
  );
};
