import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ExternalLink, HelpCircle, Star } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  INK_HEX,
  type PageDoc,
  type PageResponse,
  type QADoc,
  type QAResponse,
  type TopicItem,
} from '../../types';
import { TipTapBlockEditor } from './TipTapBlockEditor';
import { getCachedPage, setCachedPage } from './page-store';
import { getCachedQA, setCachedQA } from '../qa-panel/qa-store';

interface UnitStudyViewProps {
  subjectId: string;
  unitId: string;
  unitName: string;
  topics: TopicItem[];
  isSharedRoute?: boolean;
  sharedOwnerId?: string;
  onExitStudy?: () => void;
}

interface LoadedTopicData {
  topic: TopicItem;
  page?: PageDoc;
  qa?: QADoc;
}

export function UnitStudyView({
  subjectId,
  unitId,
  unitName,
  topics,
  isSharedRoute = false,
  sharedOwnerId,
  onExitStudy,
}: UnitStudyViewProps) {
  const navigate = useNavigate();
  const [includeQA, setIncludeQA] = useState(true);
  const [starredOnly, setStarredOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState<LoadedTopicData[]>([]);

  const sortedTopics = useMemo(
    () => [...topics].sort((a, b) => a.order - b.order),
    [topics],
  );

  useEffect(() => {
    let cancelled = false;
    const loadAll = async () => {
      if (sortedTopics.length === 0) {
        setLoaded([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const prefix = isSharedRoute ? '/shared/topics' : '/topics';
      try {
        const items = await Promise.all(
          sortedTopics.map(async (t) => {
            const cachedPage = !isSharedRoute ? getCachedPage(t.id) : undefined;
            const cachedQA = !isSharedRoute ? getCachedQA(t.id) : undefined;

            const [pageRes, qaRes] = await Promise.all([
              t.type === 'NOTES'
                ? cachedPage
                  ? Promise.resolve({ page: { content: cachedPage.doc } })
                  : apiFetch<PageResponse>(`${prefix}/${t.id}/page`).then((r) => {
                      setCachedPage(t.id, r.page.content, r.page.version, r.page.readOnly);
                      return r;
                    })
                : Promise.resolve(null),
              cachedQA
                ? Promise.resolve({ qa: { content: cachedQA.doc } })
                : apiFetch<QAResponse>(`${prefix}/${t.id}/qa`).then((r) => {
                    setCachedQA(t.id, r.qa.content, r.qa.version, r.qa.readOnly);
                    return r;
                  }),
            ]);

            return {
              topic: t,
              page: pageRes?.page.content,
              qa: qaRes?.qa.content,
            };
          }),
        );
        if (!cancelled) {
          setLoaded(items);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadAll();
    return () => {
      cancelled = true;
    };
  }, [unitId, sortedTopics, isSharedRoute]);

  const openTopicEditor = (t: TopicItem) => {
    onExitStudy?.();
    if (isSharedRoute && sharedOwnerId) {
      navigate(`/shared/${sharedOwnerId}/s/${subjectId}/u/${unitId}/t/${t.id}`);
    } else {
      navigate(`/s/${subjectId}/u/${unitId}/t/${t.id}`);
    }
  };

  return (
    <div className="min-h-full flex flex-col paper-plain">
      {/* Sticky Unit Study Header */}
      <div className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[#fbf8f1]/95 backdrop-blur-sm px-4 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 text-ink-blue shrink-0" />
            <h2 className="ink-text text-xl font-bold text-ink-blue truncate">
              {unitName} — Full Unit Study
            </h2>
            <span className="rounded-full bg-[#d6e6fa] px-2 py-0.5 font-ui text-[11px] font-semibold text-ink-blue">
              {sortedTopics.length} {sortedTopics.length === 1 ? 'topic' : 'topics'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStarredOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-ui text-xs font-medium transition-colors ${
                starredOnly
                  ? 'border-amber-400 bg-amber-50 text-amber-800'
                  : 'border-[var(--border-soft)] bg-white text-neutral-700'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${starredOnly ? 'fill-amber-400 text-amber-500' : ''}`} />
              Starred
            </button>
            <button
              type="button"
              onClick={() => setIncludeQA((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-ui text-xs font-medium transition-colors ${
                includeQA
                  ? 'border-ink-blue/40 bg-[#d6e6fa] text-ink-blue'
                  : 'border-[var(--border-soft)] bg-white text-neutral-700'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Q&amp;A
            </button>
            {onExitStudy && (
              <button
                type="button"
                onClick={onExitStudy}
                className="rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                Close
              </button>
            )}
          </div>
        </div>

        {/* Topic Quick-Jump Bar */}
        {sortedTopics.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {sortedTopics.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  document.getElementById(`unit-topic-${t.id}`)?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
                className="shrink-0 rounded-full border border-[var(--border-soft)] bg-white px-2.5 py-0.5 font-ui text-[11px] font-medium text-neutral-700 hover:bg-[#d6e6fa]/40"
              >
                {idx + 1}. {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Continuous Notebook Body */}
      <div className="relative flex-1 pl-14 pr-4 sm:pr-8 pt-6 pb-32 notebook-margin-bg space-y-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-2 w-6 notebook-spiral-holes"
        />

        {loading ? (
          <p className="ink-text text-xl text-ink-blue py-10">Loading whole unit...</p>
        ) : loaded.length === 0 ? (
          <p className="font-ui text-sm text-neutral-500 py-10">
            No topics in this unit yet.
          </p>
        ) : (
          loaded.map(({ topic, page, qa }, idx) => {
            const visibleBlocks = (page?.blocks ?? []).filter((b) => !starredOnly || b.starred);
            const hasQA = includeQA && qa && qa.items.length > 0;
            return (
              <section
                key={topic.id}
                id={`unit-topic-${topic.id}`}
                className="scroll-mt-24 space-y-3"
              >
                <div className="flex items-center justify-between gap-3 border-b border-[var(--paper-line)] pb-1.5">
                  <h3
                    className="ink-text text-2xl sm:text-3xl font-bold"
                    style={{ color: page?.headingColor ?? qa?.headingColor ?? INK_HEX.blue }}
                  >
                    {idx + 1}. {topic.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openTopicEditor(topic)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-[11px] font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    <ExternalLink className="h-3 w-3" /> Edit
                  </button>
                </div>

                {topic.type === 'NOTES' && (
                  <div className="space-y-3">
                    {visibleBlocks.map((block) => (
                      <div
                        key={block.id}
                        className="rounded-xl px-4 py-2.5 border border-black/10 shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
                        style={{ backgroundColor: block.color }}
                      >
                        <TipTapBlockEditor
                          content={block.content}
                          activeInk={block.ink ?? 'black'}
                          isActive={false}
                          editable={false}
                          onChange={() => {}}
                        />
                      </div>
                    ))}

                    {page && page.floating.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {page.floating.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-lg border border-[var(--border-soft)] bg-white/80 p-2"
                          >
                            {item.type === 'image' ? (
                              <img
                                src={item.src}
                                alt={item.caption ?? 'Note image'}
                                loading="lazy"
                                className="w-full h-auto max-h-72 object-contain rounded"
                              />
                            ) : (
                              <div
                                className="w-full"
                                dangerouslySetInnerHTML={{ __html: item.svgPreview || '' }}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {hasQA && (
                  <div className="space-y-2.5 pt-1">
                    <p className="font-ui text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      Topic Q&amp;A ({qa.items.length})
                    </p>
                    {qa.items.map((item, qIdx) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[var(--border-soft)] bg-white/70 p-3 space-y-2"
                      >
                        <div
                          className="rounded-lg px-3 py-2 border border-black/10"
                          style={{ backgroundColor: item.question.color }}
                        >
                          <div className="font-ui text-[10px] font-bold uppercase text-neutral-600 mb-0.5">
                            Q{qIdx + 1} {item.tag ? `· ${item.tag}` : ''}
                          </div>
                          <TipTapBlockEditor
                            content={item.question.content}
                            activeInk="black"
                            isActive={false}
                            editable={false}
                            onChange={() => {}}
                          />
                        </div>
                        <div
                          className="rounded-lg px-3 py-2 border border-black/10"
                          style={{ backgroundColor: item.answer.color }}
                        >
                          <div className="font-ui text-[10px] font-bold uppercase text-neutral-600 mb-0.5">
                            Answer
                          </div>
                          <TipTapBlockEditor
                            content={item.answer.content}
                            activeInk="black"
                            isActive={false}
                            editable={false}
                            onChange={() => {}}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
