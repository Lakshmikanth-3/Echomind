'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Sparkles, Loader2, FileText } from 'lucide-react';
import { formatLabel, type FormatValue } from '@/lib/api';

const ALL_FORMATS: FormatValue[] = ['x_thread', 'instagram', 'linkedin', 'shorts_script'];

export function ContentInputCard({
  rawText,
  onRawTextChange,
  selectedFormats,
  onFormatsChange,
  onIngest,
  isIngesting,
  ingestStatus,
}: {
  rawText: string;
  onRawTextChange: (v: string) => void;
  selectedFormats: FormatValue[];
  onFormatsChange: (formats: FormatValue[]) => void;
  onIngest: () => void;
  isIngesting: boolean;
  ingestStatus: string | null;
}) {
  function toggleFormat(f: FormatValue) {
    if (selectedFormats.includes(f)) {
      onFormatsChange(selectedFormats.filter((x) => x !== f));
    } else {
      onFormatsChange([...selectedFormats, f]);
    }
  }

  return (
    <Card className="rounded-2xl border-slate-200/80 shadow-md bg-white overflow-hidden">
      <CardHeader className="bg-slate-50/60 border-b border-slate-100 p-4">
        <CardTitle className="text-lg font-serif italic text-slate-900 flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-600" />
          Ingest & Repurpose Source
        </CardTitle>
      </CardHeader>

      <CardContent className="p-5 space-y-4">
        <Textarea
          id="studio-textarea"
          value={rawText}
          onChange={(e) => onRawTextChange(e.target.value)}
          placeholder="Paste a blog post, YouTube transcript, podcast notes, or long-form thought..."
          className="min-h-[140px] text-xs leading-relaxed border-slate-200 focus-visible:ring-emerald-500 rounded-xl resize-none p-3.5 bg-slate-50/30"
        />

        <div className="space-y-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            Select Output Target Formats
          </label>
          <div className="grid grid-cols-2 gap-2">
            {ALL_FORMATS.map((f) => {
              const active = selectedFormats.includes(f);
              return (
                <label
                  key={f}
                  onClick={() => toggleFormat(f)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-all duration-150 select-none ${
                    active
                      ? 'bg-emerald-50/80 border-emerald-400 text-emerald-900 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Checkbox
                    checked={active}
                    onCheckedChange={() => toggleFormat(f)}
                    className="pointer-events-none data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                  />
                  <span className="truncate">{formatLabel(f)}</span>
                </label>
              );
            })}
          </div>
        </div>

        <Button
          onClick={onIngest}
          disabled={isIngesting || !rawText.trim() || !selectedFormats.length}
          className="w-full bg-slate-900 hover:bg-emerald-700 text-white font-medium text-xs py-5 rounded-xl shadow-md transition-all duration-200 flex items-center justify-center gap-2 group"
        >
          {isIngesting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
              <span>Generating with Brand Memory...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span>Ingest & Generate Content</span>
            </>
          )}
        </Button>

        {ingestStatus && (
          <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{ingestStatus}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
