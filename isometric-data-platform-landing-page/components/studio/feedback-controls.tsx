'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, Edit3, ChevronDown, ChevronUp, BrainCircuit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MemoryCitation } from '@/lib/api';

export function FeedbackControls({
  confidenceFlag,
  confidenceReason,
  citations,
  onApprove,
  onReject,
  onEdit,
}: {
  confidenceFlag: boolean;
  confidenceReason: string | null;
  citations: MemoryCitation[];
  onApprove: () => void | Promise<void>;
  onReject: (note: string) => void | Promise<void>;
  onEdit: (note: string) => void | Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [showFullCitations, setShowFullCitations] = useState(false);
  const [submitting, setSubmitting] = useState<'approve' | 'reject' | 'edit' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: 'approve' | 'reject' | 'edit', action: () => void | Promise<void>) {
    setSubmitting(kind);
    setError(null);
    try {
      await action();
      setNote('');
    } catch (err) {
      setError((err as Error).message || 'Failed to submit feedback.');
    } finally {
      setSubmitting(null);
    }
  }

  function cleanCitationText(text: string): string {
    if (!text) return '';
    // Strip bracketed scenes or ugly regex metadata for presentation
    return text.replace(/\[[A-Z\s\-0-9:]+\]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  return (
    <div className="mt-5 pt-4 border-t border-emerald-900/10 space-y-3">
      {/* Memory Citation Box — only rendered once there's real memory to show */}
      {citations && citations.length > 0 && (
        <div className="rounded-xl bg-slate-900 text-slate-100 p-3.5 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <BrainCircuit className="w-3.5 h-3.5" />
              <span>Cited Brand Memory ({citations.length})</span>
            </div>
            {citations.some((c) => c.content.length > 90) && (
              <button
                type="button"
                onClick={() => setShowFullCitations(!showFullCitations)}
                className="text-[11px] text-slate-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
              >
                {showFullCitations ? (
                  <>Collapse <ChevronUp className="w-3 h-3" /></>
                ) : (
                  <>Expand <ChevronDown className="w-3 h-3" /></>
                )}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {citations.map((c) => {
              const cleaned = cleanCitationText(c.content);
              const previewText = showFullCitations ? cleaned : cleaned.slice(0, 110) + (cleaned.length > 110 ? '…' : '');
              return (
                <div key={c.id} className="text-xs bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 text-slate-300 leading-relaxed">
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-950 text-emerald-300 border border-emerald-800/60 mr-2">
                    {c.category.replace(/_/g, ' ')}
                  </span>
                  <span>{previewText}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Note Input */}
      <div className="relative">
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add feedback note to train memory model (required for Reject/Edit)..."
          className="text-xs bg-white border-slate-200 focus-visible:ring-emerald-500 pr-4"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button
          size="sm"
          disabled={submitting !== null}
          onClick={() => run('approve', onApprove)}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5 px-3 shadow-sm hover:shadow transition-all disabled:opacity-60"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {submitting === 'approve' ? 'Approving...' : 'Approve'}
        </Button>

        <Button
          size="sm"
          disabled={!note.trim() || submitting !== null}
          onClick={() => run('reject', () => onReject(note.trim()))}
          className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 disabled:opacity-40 font-medium text-xs gap-1.5 px-3 transition-all"
          title={!note.trim() ? 'Add a note describing why you are rejecting this' : undefined}
        >
          <XCircle className="w-3.5 h-3.5" />
          {submitting === 'reject' ? 'Rejecting...' : 'Reject'}
        </Button>

        <Button
          size="sm"
          disabled={!note.trim() || submitting !== null}
          onClick={() => run('edit', () => onEdit(note.trim()))}
          className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 disabled:opacity-40 font-medium text-xs gap-1.5 px-3 transition-all"
          title={!note.trim() ? 'Add a note describing the edit' : undefined}
        >
          <Edit3 className="w-3.5 h-3.5" />
          {submitting === 'edit' ? 'Saving...' : 'Edit with Note'}
        </Button>
      </div>

      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}
