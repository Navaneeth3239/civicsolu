import React from 'react';
import { AlertCircle, Inbox, Loader2, RefreshCw, WifiOff } from 'lucide-react';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  fullWidth?: boolean;
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[12px] text-sm font-semibold transition-colors disabled:opacity-55 disabled:cursor-not-allowed';
  const variants: Record<NonNullable<ActionButtonProps['variant']>, string> = {
    primary: 'bg-[#087F82] hover:bg-[#066669] text-white shadow-sm',
    secondary: 'bg-white hover:bg-slate-50 text-[#14243A] border border-slate-300 shadow-sm',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-sm',
    ghost: 'bg-transparent hover:bg-slate-100 text-[#14243A]',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden />}
      <span>{children}</span>
    </button>
  );
};

export const SkeletonCard: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-3" aria-busy="true" aria-label="Loading content">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm animate-pulse space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="h-4 w-24 bg-slate-200 rounded" />
          <div className="h-6 w-20 bg-slate-200 rounded-[10px]" />
        </div>
        <div className="h-5 w-3/4 bg-slate-200 rounded" />
        <div className="h-3.5 w-1/2 bg-slate-100 rounded" />
      </div>
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="bg-white border border-slate-200 rounded-[14px] p-8 text-center shadow-sm">
    <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mb-3">
      <Inbox className="w-6 h-6" aria-hidden />
    </div>
    <h3 className="text-base font-semibold text-[#14243A]">{title}</h3>
    <p className="mt-1 text-sm text-slate-600 max-w-sm mx-auto">{description}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="bg-red-50 border border-red-200 rounded-[12px] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden />
      <div>
        <p className="text-sm font-semibold text-red-900">Unable to load data</p>
        <p className="text-sm text-red-700">{message}</p>
      </div>
    </div>
    {onRetry && (
      <ActionButton variant="secondary" onClick={onRetry} className="shrink-0">
        <RefreshCw className="w-4 h-4" aria-hidden />
        Retry
      </ActionButton>
    )}
  </div>
);

export const OfflineBanner: React.FC<{ online: boolean }> = ({ online }) => {
  if (online) return null;
  return (
    <div
      role="status"
      className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-medium text-amber-900 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden />
      <span>You appear to be offline. Live updates will resume when connection returns.</span>
    </div>
  );
};
