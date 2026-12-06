import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import {
  ArrowRight,
  Bold,
  Check,
  Code,
  Columns2,
  Columns3,
  FileCode,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  RemoveFormatting,
  Rows3,
  Sigma,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Video,
  X,
} from 'lucide-react';
import { FORMULA_SYMBOLS, renderKatexHtml } from './FormulaExtension';
import { parseYouTubeUrl } from '../../lib/youtube';
import { useUIStore } from '../../app/ui-store';

interface FormattingBarProps {
  editor: Editor | null;
}

export function FormattingBar({ editor }: FormattingBarProps) {
  const disabled = !editor;
  const [tableMenuOpen, setTableMenuOpen] = useState(false);
  const [customRows, setCustomRows] = useState('3');
  const [customCols, setCustomCols] = useState('3');
  const [hoverGrid, setHoverGrid] = useState<{ r: number; c: number }>({ r: 3, c: 3 });
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [formulaLatex, setFormulaLatex] = useState('');
  const [formulaMode, setFormulaMode] = useState<'inline' | 'block'>('inline');
  const [ytOpen, setYtOpen] = useState(false);
  const [ytUrl, setYtUrl] = useState('');
  const [ytError, setYtError] = useState('');
  const [, setSelectionTick] = useState(0);

  useEffect(() => {
    if (!editor) return;
    const onUpdate = () => setSelectionTick((t) => t + 1);
    editor.on('selectionUpdate', onUpdate);
    editor.on('transaction', onUpdate);
    return () => {
      editor.off('selectionUpdate', onUpdate);
      editor.off('transaction', onUpdate);
    };
  }, [editor]);

  const inTable = Boolean(editor?.isActive('table'));

  const btnClass = (active = false) =>
    `rounded p-1.5 transition-colors disabled:opacity-35 ${
      active ? 'bg-[#d6e6fa] text-ink-blue' : 'text-neutral-700 hover:bg-black/5'
    }`;

  const toggleArrowList = () => {
    if (!editor) return;
    const isArrow = editor.isActive('bulletList', { arrow: true });
    if (isArrow) {
      editor.chain().focus().toggleBulletList().run();
    } else if (editor.isActive('bulletList')) {
      editor.chain().focus().updateAttributes('bulletList', { arrow: true }).run();
    } else {
      editor
        .chain()
        .focus()
        .toggleBulletList()
        .updateAttributes('bulletList', { arrow: true })
        .run();
    }
  };

  const toggleRegularBulletList = () => {
    if (!editor) return;
    const isArrow = editor.isActive('bulletList', { arrow: true });
    if (isArrow) {
      editor.chain().focus().updateAttributes('bulletList', { arrow: false }).run();
    } else {
      editor.chain().focus().toggleBulletList().run();
    }
  };

  const insertTableSize = (rows: number, cols: number) => {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .insertTable({
        rows: Math.max(1, Math.min(20, rows)),
        cols: Math.max(1, Math.min(12, cols)),
        withHeaderRow: true,
      })
      .run();
    setTableMenuOpen(false);
  };

  return (
    <div
      onMouseDown={(e) => {
        if (!(e.target instanceof HTMLInputElement)) {
          e.preventDefault();
        }
      }}
      className="relative z-20 shrink-0 flex flex-wrap items-center gap-0.5 border-b border-[var(--border-soft)] bg-[#f4efe4]/95 px-3 py-1 backdrop-blur-sm"
    >
      <button
        type="button"
        disabled={disabled}
        title="Heading 1"
        onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
        className={btnClass(editor?.isActive('heading', { level: 1 }))}
      >
        <Heading1 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Heading 2"
        onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        className={btnClass(editor?.isActive('heading', { level: 2 }))}
      >
        <Heading2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Heading 3"
        onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        className={btnClass(editor?.isActive('heading', { level: 3 }))}
      >
        <Heading3 className="h-3.5 w-3.5" />
      </button>

      <span className="mx-1 h-4 w-px bg-[var(--border-soft)]" />

      <button
        type="button"
        disabled={disabled}
        title="Bold (Ctrl+B)"
        onClick={() => editor?.chain().focus().toggleBold().run()}
        className={btnClass(editor?.isActive('bold'))}
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Italic (Ctrl+I)"
        onClick={() => editor?.chain().focus().toggleItalic().run()}
        className={btnClass(editor?.isActive('italic'))}
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Underline (Ctrl+U)"
        onClick={() => editor?.chain().focus().toggleUnderline().run()}
        className={btnClass(editor?.isActive('underline'))}
      >
        <Underline className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Strikethrough"
        onClick={() => editor?.chain().focus().toggleStrike().run()}
        className={btnClass(editor?.isActive('strike'))}
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Highlight"
        onClick={() => editor?.chain().focus().toggleHighlight().run()}
        className={btnClass(editor?.isActive('highlight'))}
      >
        <Highlighter className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Inline code"
        onClick={() => editor?.chain().focus().toggleCode().run()}
        className={btnClass(editor?.isActive('code'))}
      >
        <Code className="h-3.5 w-3.5" />
      </button>

      <span className="mx-1 h-4 w-px bg-[var(--border-soft)]" />

      <button
        type="button"
        disabled={disabled}
        title="Bullet points"
        onClick={toggleRegularBulletList}
        className={btnClass(
          editor?.isActive('bulletList') && !editor?.isActive('bulletList', { arrow: true }),
        )}
      >
        <List className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Numbered points"
        onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        className={btnClass(editor?.isActive('orderedList'))}
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Arrow points (→)"
        onClick={toggleArrowList}
        className={btnClass(editor?.isActive('bulletList', { arrow: true }))}
      >
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Add checkboxes / task list"
        onClick={() => editor?.chain().focus().toggleTaskList().run()}
        className={`inline-flex items-center gap-1 ${btnClass(editor?.isActive('taskList'))}`}
      >
        <ListChecks className="h-3.5 w-3.5" />
        <span className="font-ui text-[11px] font-medium">Checkbox</span>
      </button>

      <span className="mx-1 h-4 w-px bg-[var(--border-soft)]" />

      <button
        type="button"
        disabled={disabled}
        title="Blockquote"
        onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        className={btnClass(editor?.isActive('blockquote'))}
      >
        <Quote className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Code block"
        onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        className={btnClass(editor?.isActive('codeBlock'))}
      >
        <FileCode className="h-3.5 w-3.5" />
      </button>

      {/* 2-Column side-by-side text layout */}
      <button
        type="button"
        disabled={disabled}
        title="Insert 2 Columns (side-by-side text)"
        onClick={() => editor?.chain().focus().insertTwoColumns().run()}
        className={`inline-flex items-center gap-1 ${btnClass(editor?.isActive('twoColumns'))}`}
      >
        <Columns2 className="h-3.5 w-3.5" />
        <span className="font-ui text-[11px] font-medium">2 Cols</span>
      </button>

      {/* Table Menu */}
      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          title="Table options (insert, add/remove rows & columns)"
          onClick={() => setTableMenuOpen((v) => !v)}
          className={`inline-flex items-center gap-1 ${btnClass(inTable || tableMenuOpen)}`}
        >
          <Table2 className="h-3.5 w-3.5" />
          <span className="font-ui text-[11px] font-medium">Table</span>
        </button>

        {tableMenuOpen && (
          <div className="absolute left-0 top-8 z-50 w-60 rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-3 shadow-xl space-y-2.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-ui text-[11px] font-bold text-neutral-600">
                  Insert Table
                </span>
                <span className="font-ui text-[11px] font-semibold text-ink-blue">
                  {hoverGrid.r} × {hoverGrid.c}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: 6 }).map((_, rIdx) =>
                  Array.from({ length: 6 }).map((__, cIdx) => {
                    const r = rIdx + 1;
                    const c = cIdx + 1;
                    const active = r <= hoverGrid.r && c <= hoverGrid.c;
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onMouseEnter={() => setHoverGrid({ r, c })}
                        onClick={() => insertTableSize(r, c)}
                        className={`h-5 rounded border transition-colors ${
                          active
                            ? 'border-ink-blue bg-[#d6e6fa]'
                            : 'border-[var(--border-soft)] bg-white'
                        }`}
                        aria-label={`Insert ${r} by ${c} table`}
                      />
                    );
                  }),
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-[var(--border-soft)]">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={customRows}
                  onChange={(e) => setCustomRows(e.target.value)}
                  className="w-12 rounded border border-[var(--border-soft)] bg-white px-1.5 py-0.5 font-ui text-xs"
                  aria-label="Rows"
                />
                <span className="font-ui text-xs text-neutral-400">×</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={customCols}
                  onChange={(e) => setCustomCols(e.target.value)}
                  className="w-12 rounded border border-[var(--border-soft)] bg-white px-1.5 py-0.5 font-ui text-xs"
                  aria-label="Columns"
                />
                <button
                  type="button"
                  onClick={() =>
                    insertTableSize(Number(customRows) || 3, Number(customCols) || 3)
                  }
                  className="flex-1 rounded bg-[var(--cover-bg)] py-1 font-ui text-[11px] font-semibold text-white"
                >
                  Insert
                </button>
              </div>
            </div>

            {inTable && (
              <div className="border-t border-[var(--border-soft)] pt-2 space-y-1">
                <p className="font-ui text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  Edit Current Table
                </p>
                <div className="grid grid-cols-2 gap-1 font-ui text-[11px]">
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().addRowBefore().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 hover:bg-neutral-50 text-left"
                  >
                    + Row Above
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().addRowAfter().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 hover:bg-neutral-50 text-left"
                  >
                    + Row Below
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().addColumnBefore().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 hover:bg-neutral-50 text-left"
                  >
                    + Col Left
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().addColumnAfter().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 hover:bg-neutral-50 text-left"
                  >
                    + Col Right
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().deleteRow().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 text-red-700 hover:bg-red-50 text-left"
                  >
                    − Delete Row
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().deleteColumn().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 text-red-700 hover:bg-red-50 text-left"
                  >
                    − Delete Col
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().toggleHeaderRow().run()}
                    className="rounded border border-[var(--border-soft)] bg-white px-2 py-1 hover:bg-neutral-50 text-left"
                  >
                    Header Row
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      editor?.chain().focus().deleteTable().run();
                      setTableMenuOpen(false);
                    }}
                    className="rounded border border-red-200 bg-red-50 px-2 py-1 text-red-800 hover:bg-red-100 text-left"
                  >
                    Delete Table
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick inline table controls when cursor is inside a table */}
      {inTable && (
        <div className="inline-flex items-center gap-0.5 rounded-md bg-[#d6e6fa]/50 px-1 py-0.5 ml-0.5">
          <button
            type="button"
            title="Add row below"
            onClick={() => editor?.chain().focus().addRowAfter().run()}
            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-ui text-[11px] font-medium text-ink-blue hover:bg-white/70"
          >
            <Rows3 className="h-3 w-3" /> +Row
          </button>
          <button
            type="button"
            title="Add column right"
            onClick={() => editor?.chain().focus().addColumnAfter().run()}
            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-ui text-[11px] font-medium text-ink-blue hover:bg-white/70"
          >
            <Columns3 className="h-3 w-3" /> +Col
          </button>
          <button
            type="button"
            title="Delete table"
            onClick={() => editor?.chain().focus().deleteTable().run()}
            className="rounded p-1 text-red-700 hover:bg-white/70"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}

      <button
        type="button"
        disabled={disabled}
        title="Insert Formula (LaTeX / $...$)"
        onClick={() => {
          setFormulaLatex('');
          setFormulaOpen(true);
        }}
        className={`inline-flex items-center gap-1 ${btnClass(formulaOpen)}`}
      >
        <Sigma className="h-3.5 w-3.5" />
        <span className="font-ui text-[11px] font-medium">Formula</span>
      </button>

      <button
        type="button"
        title="Insert YouTube Video (Side-by-Side or Floating)"
        onClick={() => {
          setYtUrl('');
          setYtError('');
          setYtOpen(true);
        }}
        className={`inline-flex items-center gap-1 ${btnClass(ytOpen)}`}
      >
        <Video className="h-3.5 w-3.5" />
        <span className="font-ui text-[11px] font-medium">Video</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        title="Horizontal divider"
        onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        className={btnClass(false)}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Clear formatting"
        onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
        className={btnClass(false)}
      >
        <RemoveFormatting className="h-3.5 w-3.5" />
      </button>

      {formulaOpen &&
        createPortal(
          <div
            onClick={() => setFormulaOpen(false)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-ui text-xs font-bold text-ink-black">
                Insert Formula (LaTeX)
              </span>
              <button
                type="button"
                onClick={() => setFormulaOpen(false)}
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setFormulaMode('inline')}
                className={`flex-1 rounded-md border py-1 font-ui text-xs font-semibold ${
                  formulaMode === 'inline'
                    ? 'border-ink-blue bg-[#d6e6fa] text-ink-blue'
                    : 'border-[var(--border-soft)] bg-white text-neutral-600'
                }`}
              >
                Inline ($...$)
              </button>
              <button
                type="button"
                onClick={() => setFormulaMode('block')}
                className={`flex-1 rounded-md border py-1 font-ui text-xs font-semibold ${
                  formulaMode === 'block'
                    ? 'border-ink-blue bg-[#d6e6fa] text-ink-blue'
                    : 'border-[var(--border-soft)] bg-white text-neutral-600'
                }`}
              >
                Centered Block ($$...$$)
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {FORMULA_SYMBOLS.map((sym) => (
                <button
                  key={sym.label}
                  type="button"
                  onClick={() => setFormulaLatex((d) => `${d}${d ? ' ' : ''}${sym.insert}`)}
                  className="rounded border border-[var(--border-soft)] bg-white px-2 py-0.5 font-ui text-xs hover:bg-[#d6e6fa]/40"
                >
                  {sym.label}
                </button>
              ))}
            </div>

            <textarea
              autoFocus
              rows={2}
              value={formulaLatex}
              onChange={(e) => setFormulaLatex(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const trimmed = formulaLatex.trim();
                  if (trimmed && editor) {
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: formulaMode === 'block' ? 'formulaBlock' : 'formulaInline',
                        attrs: { latex: trimmed },
                      })
                      .run();
                  }
                  setFormulaOpen(false);
                }
                if (e.key === 'Escape') setFormulaOpen(false);
              }}
              placeholder="e.g. V_{GS} - V_{th} or \frac{-b \pm \sqrt{b^2-4ac}}{2a}"
              className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-mono text-xs text-ink-black focus:outline-none focus:ring-2 focus:ring-ink-blue/30"
            />

            <div className="rounded-md border border-[var(--border-soft)] bg-[var(--paper-bg)] p-3 text-center min-h-[3rem] flex items-center justify-center overflow-x-auto">
              <span
                dangerouslySetInnerHTML={{
                  __html: renderKatexHtml(formulaLatex, formulaMode === 'block'),
                }}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormulaOpen(false)}
                className="rounded px-3 py-1 font-ui text-xs text-neutral-600 hover:bg-black/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = formulaLatex.trim();
                  if (trimmed && editor) {
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: formulaMode === 'block' ? 'formulaBlock' : 'formulaInline',
                        attrs: { latex: trimmed },
                      })
                      .run();
                  }
                  setFormulaOpen(false);
                }}
                className="inline-flex items-center gap-1 rounded bg-[var(--cover-bg)] px-3 py-1 font-ui text-xs font-semibold text-white"
              >
                <Check className="h-3.5 w-3.5" /> Insert
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
      {ytOpen &&
        createPortal(
          <div
            onClick={() => setYtOpen(false)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-ui text-xs font-bold text-ink-black">
                Add YouTube Video
              </span>
              <button
                type="button"
                onClick={() => setYtOpen(false)}
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <input
                autoFocus
                type="url"
                value={ytUrl}
                onChange={(e) => {
                  setYtUrl(e.target.value);
                  if (ytError) setYtError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setYtOpen(false);
                }}
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                className="w-full rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1.5 font-ui text-xs text-ink-black focus:outline-none focus:ring-2 focus:ring-ink-blue/30"
              />
              {ytError && (
                <p className="font-ui text-[11px] text-red-600">{ytError}</p>
              )}
              <p className="font-ui text-[11px] text-neutral-500">
                Supports watch links, youtu.be, Shorts, Live, and timestamps.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setYtOpen(false)}
                className="rounded px-3 py-1.5 font-ui text-xs text-neutral-600 hover:bg-black/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const parsed = parseYouTubeUrl(ytUrl);
                  if (!parsed) {
                    setYtError('Please enter a valid YouTube video URL.');
                    return;
                  }
                  useUIStore.getState().openFloatingVideo(parsed.embedUrl);
                  setYtOpen(false);
                }}
                className="rounded border border-[var(--border-soft)] bg-white px-3 py-1.5 font-ui text-xs font-semibold text-ink-blue hover:bg-[#d6e6fa]/30"
              >
                Open in Floating Window
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  const parsed = parseYouTubeUrl(ytUrl);
                  if (!parsed) {
                    setYtError('Please enter a valid YouTube video URL.');
                    return;
                  }
                  if (!editor) return;
                  editor
                    .chain()
                    .focus()
                    .insertContent([
                      {
                        type: 'mediaRow',
                        attrs: {
                          kind: 'video',
                          src: parsed.embedUrl,
                          align: 'left',
                          width: '40%',
                        },
                        content: [{ type: 'paragraph' }],
                      },
                      { type: 'paragraph' },
                    ])
                    .run();
                  setYtOpen(false);
                }}
                className="inline-flex items-center gap-1 rounded bg-[var(--cover-bg)] px-3 py-1.5 font-ui text-xs font-semibold text-white disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" /> Insert in Block (Side-by-Side)
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
