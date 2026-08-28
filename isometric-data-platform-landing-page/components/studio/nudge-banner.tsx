'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatLabel, formatHoursOpen, type OpenCampaign } from '@/lib/api';

export function NudgeBanner({
  openCampaigns,
  onResume,
}: {
  openCampaigns: OpenCampaign[];
  onResume: (contentId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!openCampaigns || openCampaigns.length === 0) return null;

  const staleCount = openCampaigns.filter((c) => c.stale).length;
  const totalOutstanding = openCampaigns.reduce((sum, c) => sum + c.outstanding_formats.length, 0);

  const visibleCampaigns = expanded ? openCampaigns : openCampaigns.slice(0, 2);

  return (
    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-amber-50/90 p-4 mb-6 shadow-sm backdrop-blur-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold text-sm shrink-0">
            ⏳
          </span>
          <div>
            <h4 className="text-sm font-semibold text-amber-950">
              {staleCount
                ? `${staleCount} Campaign${staleCount === 1 ? '' : 's'} Waiting for Review`
                : `${totalOutstanding} Unreviewed Drafts Available`}
            </h4>
            <p className="text-xs text-amber-800/80">
              Complete remaining formats to sharpen your brand voice memory model.
            </p>
          </div>
        </div>

        {openCampaigns.length > 2 && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-xs font-semibold text-amber-700 hover:text-amber-900 underline self-start sm:self-auto shrink-0"
          >
            {expanded ? 'Show Less' : `View All (${openCampaigns.length})`}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {visibleCampaigns.map((c) => (
          <div
            key={c.campaign_id}
            onClick={() => onResume(c.content_item_id)}
            className="group cursor-pointer rounded-xl border border-amber-200/70 bg-white/90 p-3 hover:border-emerald-400 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <p className="text-xs font-medium text-slate-800 line-clamp-2 leading-snug group-hover:text-emerald-700">
                "{c.content_preview}"
              </p>
              {c.stale && (
                <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[10px] whitespace-nowrap shrink-0 font-medium">
                  {formatHoursOpen(c.hours_open)} open
                </Badge>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
              <span className="truncate">
                Pending: <span className="font-semibold text-slate-700">{c.outstanding_formats.map(formatLabel).join(', ')}</span>
              </span>
              <span className="text-emerald-600 font-semibold group-hover:translate-x-0.5 transition-transform shrink-0">
                Resume →
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
