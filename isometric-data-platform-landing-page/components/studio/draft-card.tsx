'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sparkles, GitCompare } from 'lucide-react';
import { FeedbackControls } from './feedback-controls';
import { formatLabel, getDiff, getScore, submitDraftFeedback, type Draft } from '@/lib/api';

const STATUS_BADGE_STYLE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800 border-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold',
  rejected: 'bg-rose-100 text-rose-800 border-rose-300 font-bold',
  edited: 'bg-indigo-100 text-indigo-800 border-indigo-300 font-bold',
};

export function DraftCard({ draft, onChanged }: { draft: Draft; onChanged: () => void }) {
  const [scoreResult, setScoreResult] = useState<string | null>(null);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffVersions, setDiffVersions] = useState<Draft[] | null>(null);

  async function handleFeedback(status: 'approved' | 'rejected' | 'edited', note?: string) {
    await submitDraftFeedback(draft.id, { status, note });
    onChanged();
  }

  async function handleScore() {
    setScoreResult('Checking voice score...');
    const result = await getScore(draft.content_item_id, draft.format);
    if (!result || result.score === null) {
      setScoreResult('Not enough data yet — approve more drafts of this format first.');
    } else {
      setScoreResult(`Voice Consistency Score: ${result.score}/100 (based on ${result.basis} approved example${result.basis === 1 ? '' : 's'})`);
    }
  }

  async function handleDiff() {
    if (diffOpen) {
      setDiffOpen(false);
      return;
    }
    const versions = await getDiff(draft.content_item_id, draft.format);
    setDiffVersions(versions);
    setDiffOpen(true);
  }

  if (draft.error) {
    return (
      <Card className="border-rose-200 bg-rose-50/40">
        <CardContent className="p-4 text-xs text-rose-700">Failed to generate draft: {draft.error}</CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border-slate-200/80 shadow-md hover:shadow-lg transition-all duration-200 overflow-hidden bg-white">
      <CardHeader className="flex flex-row items-center justify-between p-4 pb-2 bg-slate-50/60 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Badge className="bg-slate-900 text-slate-100 border-slate-800 font-mono text-[11px] uppercase tracking-wider">
            {formatLabel(draft.format)}
          </Badge>
          {draft.source === 'local_fallback' && (
            <span className="text-[10px] text-muted-foreground/70" title={draft.confidence_reason || undefined}>
              locally built
            </span>
          )}
        </div>

        <Badge className={`${STATUS_BADGE_STYLE[draft.status] || 'bg-slate-100 text-slate-800'} text-[11px] capitalize px-2.5 py-0.5`}>
          {draft.status}
        </Badge>
      </CardHeader>

      <CardContent className="p-5">
        {/* Formatted Draft Body */}
        <div className="whitespace-pre-wrap text-sm text-slate-800 leading-relaxed font-sans bg-slate-50/40 p-4 rounded-xl border border-slate-100">
          {draft.text}
        </div>

        {/* Feedback & Provenance Controls */}
        <FeedbackControls
          confidenceFlag={draft.confidence_flag}
          confidenceReason={draft.confidence_reason}
          citations={draft.memory_citations}
          onApprove={() => handleFeedback('approved')}
          onReject={(note) => handleFeedback('rejected', note)}
          onEdit={(note) => handleFeedback('edited', note)}
        />

        {/* Score & Diff Toolbar */}
        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100">
          <Button size="sm" variant="ghost" onClick={handleScore} className="text-xs text-slate-600 hover:text-emerald-700 gap-1.5 h-8">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            Check Voice Score
          </Button>

          <Button size="sm" variant="ghost" onClick={handleDiff} className="text-xs text-slate-600 hover:text-emerald-700 gap-1.5 h-8">
            <GitCompare className="w-3.5 h-3.5 text-indigo-500" />
            {diffOpen ? 'Hide History Diff' : 'Compare Sessions'}
          </Button>
        </div>

        {scoreResult && (
          <div className="mt-2 text-xs font-medium text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200/80">
            {scoreResult}
          </div>
        )}

        {diffOpen && diffVersions && (
          <div className="mt-3 border-t border-slate-200/80 pt-3 bg-slate-900 text-slate-100 p-4 rounded-xl shadow-inner">
            <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-3">
              Session Progression & Voice Evolution
            </h4>
            {diffVersions.length < 2 ? (
              <p className="text-xs italic text-slate-400">
                Only one session exists for this format so far — generate another draft later to compare evolution.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[diffVersions[0], diffVersions[diffVersions.length - 1]].map((v, i) => (
                  <div key={i} className="text-xs bg-slate-950 p-3 rounded-lg border border-slate-800">
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-bold text-emerald-300">
                        {i === 0 ? 'Initial Baseline' : `Latest Revision (v${diffVersions.length})`}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500">{new Date(v.created_at).toLocaleTimeString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-slate-300 leading-relaxed text-[11px] line-clamp-6">{v.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
