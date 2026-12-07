import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { generateHTML } from '@tiptap/html';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import { FileDown, Printer, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  INK_HEX,
  type Block,
  type PageDoc,
  type PageResponse,
  type QADoc,
  type QAItem,
  type QAResponse,
  type SubjectItem,
  type TopicItem,
  type UnitItem,
} from '../../types';
import { ArrowListExtension } from '../notes-page/ArrowListExtension';
import {
  TwoColumnItemExtension,
  TwoColumnsExtension,
} from '../notes-page/TwoColumnsExtension';
import {
  FormulaBlockExtension,
  FormulaInlineExtension,
  renderKatexHtml,
} from '../notes-page/FormulaExtension';
import { useTree } from '../hierarchy/hierarchy-api';
import { useSharedTree } from './sharing-api';

const PRINT_EXTENSIONS = [
  StarterKit.configure({ bulletList: false, heading: { levels: [1, 2, 3] } }),
  ArrowListExtension,
  Underline,
  Highlight.configure({ multicolor: true }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Link,
  Image,
  Table,
  TableRow,
  TableHeader,
  TableCell,
  TextStyle,
  Color,
  FormulaInlineExtension,
  FormulaBlockExtension,
  TwoColumnItemExtension,
  TwoColumnsExtension,
];

function hydrateInlineFormulas(node: Record<string, unknown>): Record<string, unknown> {
  if (node.type === 'formulaInline') {
    const latex = String((node.attrs as { latex?: string } | undefined)?.latex ?? '');
    return { type: 'text', text: `__KATEX_INLINE__${latex}__END_KATEX__` };
  }
  if (Array.isArray(node.content)) {
    return {
      ...node,
      content: node.content.map((c) => hydrateInlineFormulas(c as Record<string, unknown>)),
    };
  }
  return node;
}

function replaceKatexTokens(html: string): string {
  return html.replace(/__KATEX_INLINE__(.*?)__END_KATEX__/g, (_m, latex: string) =>
    renderKatexHtml(latex, false),
  );
}

function renderTipTapNodes(content: Record<string, unknown>): string {
  try {
    const nodes = Array.isArray((content as { content?: unknown[] }).content)
      ? ((content as { content: Record<string, unknown>[] }).content)
      : [];
    // Render each top-level node; handle custom mediaRow, notebookDrawing, and formulaBlock cleanly
    return nodes
      .map((node) => {
        if (node.type === 'formulaBlock') {
          const latex = String((node.attrs as { latex?: string } | undefined)?.latex ?? '');
          return `<div style="text-align:center;margin:8px 0;">${renderKatexHtml(latex, true)}</div>`;
        }
        if (node.type === 'mediaRow') {
          const attrs = (node.attrs ?? {}) as {
            kind?: 'image' | 'drawing' | 'video';
            src?: string;
            svgPreview?: string;
            align?: 'left' | 'right' | 'stack';
            width?: string;
          };
          const innerHtml = renderTipTapNodes({ type: 'doc', content: node.content ?? [] });
          const mediaHtml =
            attrs.kind === 'drawing'
              ? `<div style="border:1px dashed rgba(31,63,191,0.3);border-radius:8px;padding:4px;background:rgba(255,255,255,0.5);">${attrs.svgPreview || ''}</div>`
              : attrs.kind === 'video'
                ? `<div style="border:1px solid rgba(0,0,0,0.15);border-radius:8px;padding:12px;background:#f8f6f0;font-family:sans-serif;font-size:12px;"><div style="font-weight:700;color:#b91c1c;margin-bottom:4px;">YouTube Video</div><a href="${attrs.src ?? ''}" style="color:#1f3fbf;word-break:break-all;">${attrs.src ?? ''}</a></div>`
                : `<img src="${attrs.src ?? ''}" style="width:100%;height:auto;border-radius:8px;display:block;" />`;

          if (attrs.align === 'stack') {
            return `<div style="margin:8px 0;"><div style="width:75%;margin:0 auto 8px;">${mediaHtml}</div><div>${innerHtml}</div></div>`;
          }
          const dir = attrs.align === 'right' ? 'print-media-row-right' : 'print-media-row';
          const w = attrs.width || '40%';
          return `<div class="${dir}" style="margin:8px 0;"><div style="width:${w};flex-shrink:0;">${mediaHtml}</div><div style="flex:1;min-width:0;">${innerHtml}</div></div>`;
        }
        if (node.type === 'twoColumns') {
          const cols = Array.isArray(node.content) ? (node.content as Record<string, unknown>[]) : [];
          const colsHtml = cols
            .map((col) => {
              const inner = renderTipTapNodes({
                type: 'doc',
                content: Array.isArray(col.content) ? col.content : [],
              });
              return `<div class="ink-two-column">${inner}</div>`;
            })
            .join('');
          return `<div class="ink-two-columns">${colsHtml}</div>`;
        }
        if (node.type === 'notebookDrawing') {
          const attrs = (node.attrs ?? {}) as { svgPreview?: string; width?: string };
          return `<div style="width:${attrs.width || '50%'};margin:8px auto;">${attrs.svgPreview || ''}</div>`;
        }
        return replaceKatexTokens(
          generateHTML({ type: 'doc', content: [hydrateInlineFormulas(node)] }, PRINT_EXTENSIONS),
        );
      })
      .join('');
  } catch {
    return '';
  }
}

function tipTapToMarkdown(node: unknown, depth = 0): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as {
    type?: string;
    text?: string;
    attrs?: Record<string, unknown>;
    content?: unknown[];
  };
  if (n.type === 'text') return n.text ?? '';
  if (n.type === 'formulaInline') return `$${String(n.attrs?.latex ?? '')}$`;
  if (n.type === 'formulaBlock') return `\n$$\n${String(n.attrs?.latex ?? '')}\n$$\n`;
  if (n.type === 'horizontalRule') return '\n---\n';
  if (n.type === 'hardBreak') return '  \n';
  const children = (n.content ?? []).map((c) => tipTapToMarkdown(c, depth + 1)).join('');
  switch (n.type) {
    case 'doc':
      return (n.content ?? []).map((c) => tipTapToMarkdown(c, depth)).join('\n\n');
    case 'heading': {
      const level = Number(n.attrs?.level ?? 1);
      return `${'#'.repeat(Math.max(1, Math.min(6, level)))} ${children}`;
    }
    case 'paragraph':
      return children;
    case 'blockquote':
      return children
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    case 'codeBlock':
      return `\`\`\`\n${children}\n\`\`\``;
    case 'bulletList':
      return (n.content ?? [])
        .map((li) => `- ${tipTapToMarkdown(li, depth + 1).trim()}`)
        .join('\n');
    case 'orderedList':
      return (n.content ?? [])
        .map((li, idx) => `${idx + 1}. ${tipTapToMarkdown(li, depth + 1).trim()}`)
        .join('\n');
    case 'taskList':
      return (n.content ?? [])
        .map((li) => {
          const checked = Boolean((li as { attrs?: { checked?: boolean } }).attrs?.checked);
          return `- [${checked ? 'x' : ' '}] ${tipTapToMarkdown(li, depth + 1).trim()}`;
        })
        .join('\n');
    case 'listItem':
    case 'taskItem':
      return (n.content ?? []).map((c) => tipTapToMarkdown(c, depth)).join(' ');
    default:
      return children;
  }
}

interface CompiledTopic {
  topic: TopicItem;
  unitName: string;
  page?: PageDoc;
  qa?: QADoc;
}

interface PrintExportModalProps {
  initialSubjectId?: string;
  initialUnitId?: string;
  initialTopicId?: string;
  isSharedRoute?: boolean;
  sharedOwnerId?: string;
  onClose: () => void;
}

export function PrintExportModal({
  initialSubjectId,
  initialUnitId,
  initialTopicId,
  isSharedRoute = false,
  sharedOwnerId,
  onClose,
}: PrintExportModalProps) {
  const { data: ownTree } = useTree();
  const { data: sharedGroups = [] } = useSharedTree();

  const activeTree = useMemo(() => {
    if (isSharedRoute) {
      const group = sharedGroups.find(
        (g) =>
          (sharedOwnerId && g.owner.id === sharedOwnerId) ||
          (initialTopicId && g.topics.some((t) => t.id === initialTopicId)),
      );
      if (group) {
        return { subjects: group.subjects, units: group.units, topics: group.topics };
      }
    }
    return ownTree ?? { subjects: [], units: [], topics: [] };
  }, [isSharedRoute, sharedGroups, sharedOwnerId, initialTopicId, ownTree]);

  const [scope, setScope] = useState<'topic' | 'unit' | 'subject'>(
    initialTopicId ? 'topic' : initialUnitId ? 'unit' : 'subject',
  );
  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId ?? activeTree.subjects[0]?.id ?? '',
  );
  const [unitId, setUnitId] = useState<string>(initialUnitId ?? '');
  const [topicId, setTopicId] = useState<string>(initialTopicId ?? '');
  const [includeQA, setIncludeQA] = useState(true);
  const [compiling, setCompiling] = useState(false);
  const [compiled, setCompiled] = useState<{ title: string; items: CompiledTopic[] } | null>(null);

  const unitsForSubject: UnitItem[] = useMemo(
    () => activeTree.units.filter((u) => u.subjectId === subjectId).sort((a, b) => a.order - b.order),
    [activeTree.units, subjectId],
  );

  const effectiveUnitId = unitsForSubject.some((u) => u.id === unitId)
    ? unitId
    : (unitsForSubject[0]?.id ?? '');

  const topicsForUnit: TopicItem[] = useMemo(
    () =>
      activeTree.topics
        .filter((t) => t.unitId === effectiveUnitId)
        .sort((a, b) => a.order - b.order),
    [activeTree.topics, effectiveUnitId],
  );

  const effectiveTopicId = topicsForUnit.some((t) => t.id === topicId)
    ? topicId
    : (topicsForUnit[0]?.id ?? '');

  const handlePrint = async () => {
    setCompiling(true);
    try {
      const subject: SubjectItem | undefined = activeTree.subjects.find((s) => s.id === subjectId);
      let targetTopics: TopicItem[] = [];
      let title = 'InkBook Notes';

      if (scope === 'topic') {
        const t = activeTree.topics.find((x) => x.id === effectiveTopicId);
        if (t) targetTopics = [t];
        title = t?.name ?? title;
      } else if (scope === 'unit') {
        targetTopics = topicsForUnit;
        const u = unitsForSubject.find((x) => x.id === effectiveUnitId);
        title = `${subject?.name ?? ''} — ${u?.name ?? 'Unit'}`;
      } else {
        // Entire Subject / Book: all units in order, all topics in each unit in order
        for (const u of unitsForSubject) {
          const ts = activeTree.topics
            .filter((t) => t.unitId === u.id)
            .sort((a, b) => a.order - b.order);
          targetTopics.push(...ts);
        }
        title = subject?.name ?? 'Book';
      }

      const unitMap = new Map(activeTree.units.map((u) => [u.id, u.name]));
      const prefix = isSharedRoute ? '/shared/topics' : '/topics';

      const items: CompiledTopic[] = await Promise.all(
        targetTopics.map(async (t) => {
          const [pageRes, qaRes] = await Promise.all([
            t.type === 'NOTES'
              ? apiFetch<PageResponse>(`${prefix}/${t.id}/page`)
              : Promise.resolve(null),
            t.type === 'PYQ' || includeQA
              ? apiFetch<QAResponse>(`${prefix}/${t.id}/qa`)
              : Promise.resolve(null),
          ]);
          return {
            topic: t,
            unitName: unitMap.get(t.unitId) ?? '',
            page: pageRes?.page.content,
            qa: qaRes?.qa.content,
          };
        }),
      );

      setCompiled({ title, items });
      requestAnimationFrame(() => {
        const root = document.getElementById('inkbook-print-root');
        const imgs = root ? Array.from(root.querySelectorAll('img')) : [];
        const pending = imgs.map(
          (img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  img.addEventListener('load', () => resolve(), { once: true });
                  img.addEventListener('error', () => resolve(), { once: true });
                }),
        );
        const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 2500));
        void Promise.race([Promise.all(pending), timeout]).then(() => {
          window.print();
        });
      });
    } finally {
      setCompiling(false);
    }
  };

  const handleDownloadMarkdown = async () => {
    if (!subjectId) return;
    setCompiling(true);
    try {
      const subject = activeTree.subjects.find((s) => s.id === subjectId);
      let targetTopics: TopicItem[] = [];
      let title = 'InkBook Notes';
      if (scope === 'topic') {
        const t = activeTree.topics.find((x) => x.id === effectiveTopicId);
        if (t) targetTopics = [t];
        title = t?.name ?? title;
      } else if (scope === 'unit') {
        targetTopics = topicsForUnit;
        const u = unitsForSubject.find((x) => x.id === effectiveUnitId);
        title = `${subject?.name ?? ''} - ${u?.name ?? 'Unit'}`;
      } else {
        for (const u of unitsForSubject) {
          const ts = activeTree.topics
            .filter((t) => t.unitId === u.id)
            .sort((a, b) => a.order - b.order);
          targetTopics.push(...ts);
        }
        title = subject?.name ?? 'Book';
      }
      const prefix = isSharedRoute ? '/shared/topics' : '/topics';
      const compiledItems = await Promise.all(
        targetTopics.map(async (t) => {
          const [pageRes, qaRes] = await Promise.all([
            t.type === 'NOTES' ? apiFetch<PageResponse>(`${prefix}/${t.id}/page`) : Promise.resolve(null),
            t.type === 'PYQ' || includeQA ? apiFetch<QAResponse>(`${prefix}/${t.id}/qa`) : Promise.resolve(null),
          ]);
          return { topic: t, page: pageRes?.page.content, qa: qaRes?.qa.content };
        }),
      );
      const mdParts: string[] = [`# ${title}\n`];
      for (const { topic, page, qa } of compiledItems) {
        mdParts.push(`## ${topic.name}\n`);
        if (page) {
          for (const blk of page.blocks) {
            const text = tipTapToMarkdown(blk.content).trim();
            if (text) mdParts.push(`${blk.starred ? '> **Important**\n\n' : ''}${text}\n`);
          }
        }
        if (qa && qa.items.length > 0) {
          mdParts.push(`### Q&A\n`);
          qa.items.forEach((item, i) => {
            mdParts.push(`**Q${i + 1}${item.tag ? ` (${item.tag})` : ''}:** ${tipTapToMarkdown(item.question.content).trim()}\n`);
            mdParts.push(`**A:** ${tipTapToMarkdown(item.answer.content).trim()}\n`);
          });
        }
      }
      const blob = new Blob([mdParts.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/[^\w\- ]+/g, '').trim() || 'inkbook-notes'}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setCompiling(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 print:hidden"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-5 shadow-2xl space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Printer className="h-4 w-4 text-ink-blue" />
              <h2 className="font-ui text-sm font-bold text-ink-black">
                Export / Print Coloured PDF
              </h2>
            </div>
            <button type="button" onClick={onClose} className="rounded p-1 hover:bg-black/5">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block font-ui text-xs font-medium text-neutral-600 mb-1">
                What to include
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'topic', label: 'Topic' },
                    { id: 'unit', label: 'Entire Unit' },
                    { id: 'subject', label: 'Entire Book' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`rounded-md border py-1.5 font-ui text-xs font-semibold ${
                      scope === opt.id
                        ? 'border-ink-blue bg-[#d6e6fa] text-ink-blue'
                        : 'border-[var(--border-soft)] bg-white text-neutral-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-ui text-xs font-medium text-neutral-600 mb-1">
                Book / Subject
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-ui text-xs"
              >
                {activeTree.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {(scope === 'unit' || scope === 'topic') && (
              <div>
                <label className="block font-ui text-xs font-medium text-neutral-600 mb-1">
                  Unit
                </label>
                <select
                  value={effectiveUnitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-ui text-xs"
                >
                  {unitsForSubject.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'topic' && (
              <div>
                <label className="block font-ui text-xs font-medium text-neutral-600 mb-1">
                  Topic
                </label>
                <select
                  value={effectiveTopicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-ui text-xs"
                >
                  {topicsForUnit.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.type})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 font-ui text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeQA}
                onChange={(e) => setIncludeQA(e.target.checked)}
                className="rounded accent-ink-blue"
              />
              Include Topic Q&amp;A cards
            </label>
          </div>

          <p className="font-ui text-[11px] text-neutral-500">
            Tip: In the print dialog, choose <strong>Save as PDF</strong> and ensure{' '}
            <strong>Background graphics</strong> is enabled for full pastel block colours.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={compiling || !subjectId}
              onClick={() => void handlePrint()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--cover-bg)] py-2 font-ui text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              {compiling ? 'Compiling...' : 'Compile & Print PDF'}
            </button>
            <button
              type="button"
              disabled={compiling || !subjectId}
              onClick={() => void handleDownloadMarkdown()}
              title="Download as Markdown (.md)"
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-soft)] bg-white px-3 py-2 font-ui text-xs font-semibold text-ink-black hover:bg-neutral-50 disabled:opacity-50"
            >
              <FileDown className="h-3.5 w-3.5" />
              .md
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated multi-page coloured print portal */}
      {compiled &&
        createPortal(
          <div
            id="inkbook-print-root"
            className="hidden print:block p-6 bg-[var(--paper-bg)] text-ink-black"
          >
            <h1 className="ink-text text-3xl font-bold text-ink-blue border-b-2 border-[var(--paper-margin)] pb-2 mb-6">
              {compiled.title}
            </h1>

            <div className="space-y-8">
              {compiled.items.map(({ topic, unitName, page, qa }) => (
                <section key={topic.id} className="space-y-3">
                  <div className="border-b border-[var(--paper-line)] pb-1">
                    {scope === 'subject' && (
                      <p className="font-ui text-[11px] uppercase tracking-wider text-neutral-500">
                        {unitName}
                      </p>
                    )}
                    <h2
                      className="ink-text text-2xl font-bold"
                      style={{ color: page?.headingColor ?? qa?.headingColor ?? INK_HEX.blue }}
                    >
                      {topic.name}
                    </h2>
                  </div>

                  {page?.blocks.map((blk: Block) => (
                    <div
                      key={blk.id}
                      className="print-block-card rounded-xl px-4 py-2.5 border border-black/15"
                      style={{ backgroundColor: blk.color }}
                    >
                      <div
                        className="ink-editor ink-text text-[17px] leading-[1.55]"
                        dangerouslySetInnerHTML={{ __html: renderTipTapNodes(blk.content) }}
                      />
                    </div>
                  ))}

                  {page && page.floating.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 pt-2">
                      {page.floating.map((item) => (
                        <div
                          key={item.id}
                          className="print-block-card rounded-lg border border-black/10 p-2 bg-white/70"
                        >
                          {item.type === 'image' ? (
                            <img
                              src={item.src}
                              alt={item.caption ?? 'Note image'}
                              className="w-full h-auto rounded object-contain max-h-72"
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

                  {qa && qa.items.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {qa.items.map((item: QAItem, qIdx: number) => (
                        <div
                          key={item.id}
                          className="print-block-card rounded-xl border border-black/15 p-2.5 space-y-1.5 bg-white/60"
                        >
                          <div
                            className="rounded-lg px-3 py-2 border border-black/10"
                            style={{ backgroundColor: item.question.color }}
                          >
                            <div className="font-ui text-[10px] font-bold uppercase text-neutral-600 mb-0.5">
                              Q{qIdx + 1} {item.tag ? `· ${item.tag}` : ''}
                            </div>
                            <div
                              className="ink-editor ink-text text-[16px]"
                              dangerouslySetInnerHTML={{
                                __html: renderTipTapNodes(item.question.content),
                              }}
                            />
                          </div>
                          <div
                            className="rounded-lg px-3 py-2 border border-black/10"
                            style={{ backgroundColor: item.answer.color }}
                          >
                            <div className="font-ui text-[10px] font-bold uppercase text-neutral-700 mb-0.5">
                              Answer
                            </div>
                            <div
                              className="ink-editor ink-text text-[16px]"
                              dangerouslySetInnerHTML={{
                                __html: renderTipTapNodes(item.answer.content),
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export default PrintExportModal;
