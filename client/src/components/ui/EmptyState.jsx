import React from 'react';
import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6 border border-dashed border-line rounded-card bg-slate-50/50">
      <div className="h-11 w-11 rounded-xl bg-water-50 text-water-600 flex items-center justify-center mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <h4 className="font-display text-sm font-semibold text-ink">{title}</h4>
      {description && <p className="text-xs text-ink-muted mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
