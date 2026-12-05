import React from 'react';

export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`min-w-0 bg-surface border border-line rounded-card shadow-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`px-4 sm:px-5 py-4 border-b border-line flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-base font-semibold text-ink break-words">{title}</h3>
        {subtitle && <p className="text-xs text-ink-muted mt-0.5 break-words">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className = '', children }) {
  return <div className={`p-4 sm:p-5 min-w-0 ${className}`}>{children}</div>;
}
