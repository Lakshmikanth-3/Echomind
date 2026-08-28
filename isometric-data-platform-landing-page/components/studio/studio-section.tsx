'use client';

import { useEffect, useState, useCallback } from 'react';
import { NudgeBanner } from './nudge-banner';
import { ContentInputCard } from './content-input-card';
import { ContentHistoryList } from './content-history-list';
import { StudioTabs } from './studio-tabs';
import { Card, CardContent } from '@/components/ui/card';
import { notifyRefresh } from '@/lib/refresh-bus';
import {
  createContent,
  generateDrafts,
  getCreator,
  getDrafts,
  getImages,
  getOpenCampaigns,
  getVideos,
  getVoice,
  listContent,
  updateCreator,
  type AudioAsset,
  type Creator,
  type ContentItem,
  type Draft,
  type FormatValue,
  type ImageAsset,
  type OpenCampaign,
  type VideoProject,
} from '@/lib/api';

export function StudioSection() {
  const [creator, setCreator] = useState<Creator | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [openCampaigns, setOpenCampaigns] = useState<OpenCampaign[]>([]);
  const [contentList, setContentList] = useState<ContentItem[]>([]);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [voice, setVoice] = useState<AudioAsset[]>([]);
  const [videos, setVideos] = useState<VideoProject[]>([]);

  const [rawText, setRawText] = useState('');
  const [selectedFormats, setSelectedFormats] = useState<FormatValue[]>([
    'x_thread',
    'instagram',
    'linkedin',
    'shorts_script',
  ]);
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestStatus, setIngestStatus] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getCreator(), listContent(), getOpenCampaigns()]).then(([c, items, campaigns]) => {
      setCreator(c);
      setContentList(items);
      setOpenCampaigns(campaigns);
    });
  }, []);

  const refreshCampaigns = useCallback(() => {
    getOpenCampaigns().then(setOpenCampaigns);
  }, []);

  const selectContent = useCallback((id: string) => {
    setSelectedContentId(id);
    Promise.all([getDrafts(id), getImages(id), getVoice(id), getVideos(id)]).then(([d, i, v, vid]) => {
      setDrafts(d);
      setImages(i);
      setVoice(v);
      setVideos(vid);
    });
  }, []);

  function handleAssetsChanged() {
    if (!selectedContentId) return;
    selectContent(selectedContentId);
    refreshCampaigns();
    notifyRefresh();
  }

  async function handleIngest() {
    if (!rawText.trim() || !selectedFormats.length) return;
    setIsIngesting(true);
    setIngestStatus('Ingesting content...');
    try {
      const { content_item } = await createContent({ raw_text: rawText, formats: selectedFormats });
      setRawText('');
      const items = await listContent();
      setContentList(items);
      selectContent(content_item.id);

      setIngestStatus(`Generating ${selectedFormats.length} draft(s)...`);
      const { drafts: results } = await generateDrafts(content_item.id, {
        formats: selectedFormats,
        allowLocalFallback: true,
      });
      const failed = results.filter((d) => d.error);
      setIngestStatus(
        failed.length
          ? `Generated ${results.length - failed.length}/${results.length}. Errors: ${failed.map((f) => f.error).join('; ')}`
          : `Generated ${results.length} draft(s).`
      );
      selectContent(content_item.id);
      refreshCampaigns();
      notifyRefresh();
    } catch (err) {
      setIngestStatus(`Error: ${(err as Error).message}`);
    } finally {
      setIsIngesting(false);
    }
  }

  async function handleSaveName() {
    const updated = await updateCreator({ name: nameDraft });
    setCreator(updated);
    setEditingName(false);
  }

  return (
    <section id="studio" className="relative py-24 bg-gradient-to-b from-white via-slate-50/50 to-[#FAFFFB] scroll-mt-20">
      <div className="container mx-auto px-6 max-w-5xl">
        <div className="text-center mb-10">
          <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-100/80 border border-emerald-300 text-emerald-800 text-xs font-semibold uppercase tracking-widest mb-3 shadow-sm">
            AI Creation Studio
          </span>
          <h2 className="text-4xl md:text-5xl font-normal text-slate-900 italic font-serif mb-3 tracking-tight">
            Create with Your Persistent Brand Memory
          </h2>
          {creator && (
            <div className="inline-flex items-center justify-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 px-3.5 py-1.5 rounded-full shadow-sm mt-2">
              {editingName ? (
                <>
                  <input
                    autoFocus
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="border border-emerald-400 rounded px-2 py-0.5 text-xs text-slate-800 font-medium focus:outline-none"
                  />
                  <button onClick={handleSaveName} className="text-emerald-700 font-semibold hover:underline">
                    Save
                  </button>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Active Workspace: <strong className="text-slate-900">{creator.name}</strong></span>
                  <button
                    onClick={() => {
                      setNameDraft(creator.name);
                      setEditingName(true);
                    }}
                    className="text-emerald-700 underline font-medium ml-1 hover:text-emerald-900"
                  >
                    Edit
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <NudgeBanner openCampaigns={openCampaigns} onResume={selectContent} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 flex flex-col gap-6">
            <ContentInputCard
              rawText={rawText}
              onRawTextChange={setRawText}
              selectedFormats={selectedFormats}
              onFormatsChange={setSelectedFormats}
              onIngest={handleIngest}
              isIngesting={isIngesting}
              ingestStatus={ingestStatus}
            />
            <ContentHistoryList items={contentList} selectedId={selectedContentId} onSelect={selectContent} />
          </div>

          <div className="lg:col-span-2">
            {selectedContentId ? (
              <StudioTabs
                contentId={selectedContentId}
                drafts={drafts}
                images={images}
                voice={voice}
                videos={videos}
                onDraftsChanged={handleAssetsChanged}
                onImagesChanged={handleAssetsChanged}
                onVoiceChanged={handleAssetsChanged}
                onVideosChanged={handleAssetsChanged}
              />
            ) : (
              <Card>
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  Select or create a content item above to see drafts, images, and voice.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
