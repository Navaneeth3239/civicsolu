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
  const iconDim = size === 'sm' ? 30 : size === 'lg' ? 44 : 36;
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const primaryText = variant === 'light' ? 'text-white' : 'text-[#0F172A]';
  const accentText = variant === 'light' ? 'text-[#10B981]' : 'text-[#10B981]';
  const subText = variant === 'light' ? 'text-slate-300' : 'text-slate-600';
  const logoSrc = variant === 'light' ? '/images/app-logo.png' : '/images/company-logo.png';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <img
        src={logoSrc}
        alt=""
        width={iconDim}
        height={iconDim}
        aria-hidden="true"
        className="shrink-0 object-contain"
        style={{ width: iconDim, height: iconDim }}
      />
      <div className="leading-tight">
        <div className={`font-extrabold tracking-tight ${textSize} ${primaryText}`}>
          Civic<span className={accentText}>Solu</span>
        </div>
        {showTagline && (
          <div className={`text-[11px] font-medium tracking-wide ${subText}`}>
            Report. Connect. Resolve.
          </div>
        )}
      </div>
    </div>
  );
};
