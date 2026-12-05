import React from 'react';

export function FieldLabel({ htmlFor, label, required, hint }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-status-critical ml-0.5">*</span>}
      </label>
      {hint && <span className="text-xs text-ink-muted">{hint}</span>}
    </div>
  );
}

const controlBase =
  'w-full rounded-control border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-water-600 focus:outline-none focus:ring-2 focus:ring-water-600/20 disabled:bg-slate-50 disabled:text-ink-muted';

export function Input({ id, label, required, hint, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={id} label={label} required={required} hint={hint} />}
      <input id={id} className={`${controlBase} h-10 ${error ? 'border-status-critical' : ''}`} {...props} />
      {error && <p className="mt-1 text-xs text-status-critical">{error}</p>}
    </div>
  );
}

export function Select({ id, label, required, hint, error, className = '', children, ...props }) {
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={id} label={label} required={required} hint={hint} />}
      <select id={id} className={`${controlBase} h-10 ${error ? 'border-status-critical' : ''}`} {...props}>
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-status-critical">{error}</p>}
    </div>
  );
}

export function Textarea({ id, label, required, hint, error, className = '', rows = 3, ...props }) {
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={id} label={label} required={required} hint={hint} />}
      <textarea
        id={id}
        rows={rows}
        className={`${controlBase} ${error ? 'border-status-critical' : ''}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-status-critical">{error}</p>}
    </div>
  );
}
