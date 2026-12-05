import React from 'react';

const VARIANTS = {
  primary:
    'bg-navy text-white hover:bg-navy-700 focus-visible:ring-water-600 shadow-sm',
  water:
    'bg-water-600 text-white hover:bg-water-700 focus-visible:ring-water-500 shadow-sm',
  secondary:
    'bg-white text-ink border border-line hover:bg-slate-50 focus-visible:ring-water-600 shadow-sm',
  ghost:
    'bg-transparent text-ink-muted hover:text-ink hover:bg-slate-100 focus-visible:ring-water-600',
  danger:
    'bg-status-critical text-white hover:bg-red-700 focus-visible:ring-red-500 shadow-sm',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-control',
  lg: 'h-11 px-5 text-sm gap-2 rounded-control',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
