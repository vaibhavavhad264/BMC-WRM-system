import React from 'react';
import { Info } from 'lucide-react';

export default function ProvenanceBanner({
  compact = false,
  text = 'Sample data — not an official live reading. This civic monitoring prototype uses seeded demonstration values and officer-entered records and is not connected to BMC SCADA or live reservoir sensors.',
}) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-card border border-amber-200 bg-amber-50/90 text-amber-900 ${
        compact ? 'px-3.5 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
      }`}
      role="note"
    >
      <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <span className="font-semibold">DEMO / PROTOTYPE DATA NOTICE:</span> {text}
      </div>
    </div>
  );
}
