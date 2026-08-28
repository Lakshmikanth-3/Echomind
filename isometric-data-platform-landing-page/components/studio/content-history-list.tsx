'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { History, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ContentItem } from '@/lib/api';

export function ContentHistoryList({
  items,
  selectedId,
  onSelect,
}: {
  items: ContentItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Card className="rounded-2xl border-slate-200/80 shadow-md bg-white overflow-hidden">
      <CardHeader className="bg-slate-50/60 border-b border-slate-100 p-4 flex flex-row items-center justify-between">
        <CardTitle className="text-base font-serif italic text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-600" />
          Content Vault History
        </CardTitle>
        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
          {items.length} items
        </span>
      </CardHeader>

      <CardContent className="p-3">
        {items.length === 0 ? (
          <div className="text-xs text-slate-400 text-center py-8 italic">
            No source content ingested yet.
          </div>
        ) : (
          <ScrollArea className="h-64 pr-2">
            <div className="flex flex-col gap-2">
              {items.map((item) => {
                const active = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.id)}
                    className={cn(
                      'text-left rounded-xl border p-3 text-xs transition-all duration-150 relative group flex flex-col justify-between',
                      active
                        ? 'border-emerald-500 bg-emerald-50/90 text-emerald-950 shadow-sm ring-1 ring-emerald-400/50'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50 text-slate-700'
                    )}
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1.5 font-mono">
                      <span>{new Date(item.created_at).toLocaleDateString()} · {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <ChevronRight className={cn("w-3.5 h-3.5 transition-transform", active ? "text-emerald-600 translate-x-0.5" : "text-slate-300 group-hover:text-slate-500")} />
                    </div>

                    <div className="font-sans font-medium line-clamp-2 leading-relaxed text-slate-800">
                      "{item.raw_text}"
                    </div>
                  </button>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
