import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Extension, getMarkRange } from '@tiptap/core';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Link from '@tiptap/extension-link';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import { TextStyle } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import { INK_HEX, type InkColor } from '../../types';
import { uploadImageFile } from '../images/upload-image';
import { ArrowListExtension } from './ArrowListExtension';
import { TwoColumnItemExtension, TwoColumnsExtension } from './TwoColumnsExtension';
import { NotebookImageExtension } from './NotebookImageExtension';
import { NotebookDrawingExtension } from './NotebookDrawingExtension';
import { MediaRowExtension } from './MediaRowExtension';
import { FormulaBlockExtension, FormulaInlineExtension } from './FormulaExtension';
import { PictureInPicture2, Video } from 'lucide-react';
import { findYouTubeUrlAtOffset, parseYouTubeUrl } from '../../lib/youtube';
import { useUIStore } from '../../app/ui-store';

const TabIndentExtension = Extension.create({
  name: 'tabIndent',
  addKeyboardShortcuts() {
    const isInsideListOrTable = () =>
      this.editor.isActive('table') ||
      this.editor.isActive('bulletList') ||
      this.editor.isActive('orderedList') ||
      this.editor.isActive('taskList');

    return {
      Tab: () => {
        if (isInsideListOrTable()) return false;
        return this.editor.commands.insertContent('\u00A0\u00A0\u00A0\u00A0');
      },
      'Shift-Tab': () => {
        if (isInsideListOrTable()) return false;
        const { state, dispatch } = this.editor.view;
        const { from, empty } = state.selection;
        if (!empty) return true;
        const lookback = Math.min(4, from);
        if (lookback <= 0) return true;
        const before = state.doc.textBetween(from - lookback, from, '', '');
        const match = before.match(/[\u00A0 ]+$/);
        if (match) {
          dispatch(state.tr.delete(from - match[0].length, from));
        }
        return true;
      },
    };
  },
});

interface SlashState {
  query: string;
  from: number;
  to: number;
  top: number;
  left: number;
}

interface SlashCommandItem {
  id: string;
  label: string;
  hint: string;
  run: (ed: Editor) => void;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'table',
    label: 'Table (3×3)',
    hint: '/table',
    run: (ed) => ed.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: '2col',
    label: '2 Columns',
    hint: '/2col',
    run: (ed) => ed.chain().focus().insertTwoColumns().run(),
  },
  {
    id: 'formula',
    label: 'Formula (LaTeX)',
    hint: '/formula',
    run: (ed) => ed.chain().focus().insertContent({ type: 'formulaBlock', attrs: { latex: '' } }).run(),
  },
  {
    id: 'draw',
    label: 'Excalidraw Sketch',
    hint: '/draw',
    run: (ed) =>
      ed
        .chain()
        .focus()
        .insertContent([
          {
            type: 'mediaRow',
            attrs: { kind: 'drawing', align: 'left', width: '44%', svgPreview: '', elements: [] },
            content: [{ type: 'paragraph' }],
          },
          { type: 'paragraph' },
        ])
        .run(),
  },
  {
    id: 'todo',
    label: 'Checklist',
    hint: '/todo',
    run: (ed) => ed.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'divider',
    label: 'Horizontal Divider',
    hint: '/divider',
    run: (ed) => ed.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'quote',
    label: 'Blockquote',
    hint: '/quote',
    run: (ed) => ed.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'code',
    label: 'Code Block',
    hint: '/code',
    run: (ed) => ed.chain().focus().toggleCodeBlock().run(),
  },
];

interface YouTubeLinkMatch {
  embedUrl: string;
  from: number;
  to: number;
  top: number;
  left: number;
}

interface TipTapBlockEditorProps {
  content: Record<string, unknown>;
  activeInk: InkColor;
  isActive: boolean;
  editable: boolean;
  onFocus?: (editor: Editor) => void;
  onChange: (json: Record<string, unknown>) => void;
  onEditorReady?: (editor: Editor | null) => void;
}

export const TipTapBlockEditor = memo(function TipTapBlockEditor({
  content,
  activeInk,
  isActive,
  editable,
  onFocus,
  onChange,
  onEditorReady,
}: TipTapBlockEditorProps) {
  const debounceRef = useRef<number | null>(null);
  const hasPendingLocalChangeRef = useRef(false);
  const lastEmittedJsonRef = useRef<string | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const activeInkRef = useRef(activeInk);
  activeInkRef.current = activeInk;
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;
  const editableRef = useRef(editable);
  editableRef.current = editable;
  const [ytMatch, setYtMatch] = useState<YouTubeLinkMatch | null>(null);
  const [slash, setSlash] = useState<SlashState | null>(null);
  const [slashIdx, setSlashIdx] = useState(0);
  const slashRef = useRef<{
    state: SlashState | null;
    items: SlashCommandItem[];
    idx: number;
  }>({ state: null, items: [], idx: 0 });

  const filteredSlashItems = slash
    ? SLASH_COMMANDS.filter(
        (c) =>
          c.id.includes(slash.query.toLowerCase()) ||
          c.label.toLowerCase().includes(slash.query.toLowerCase()),
      )
    : [];
  slashRef.current = { state: slash, items: filteredSlashItems, idx: slashIdx };

  const detectSlashAtCursor = useCallback((ed: Editor | null) => {
    if (!ed || !ed.isFocused || !editableRef.current) {
      setSlash(null);
      return;
    }
    const { $from, empty } = ed.state.selection;
    if (!empty || !$from.parent.isTextblock) {
      setSlash(null);
      return;
    }
    const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
    const match = textBefore.match(/(?:^|\s)\/([a-z0-9]*)$/i);
    if (!match) {
      setSlash(null);
      return;
    }
    const query = match[1] ?? '';
    const slashStart = $from.pos - query.length - 1;
    try {
      const coords = ed.view.coordsAtPos(slashStart);
      setSlash({
        query,
        from: slashStart,
        to: $from.pos,
        top: coords.bottom + 4,
        left: coords.left,
      });
      setSlashIdx(0);
    } catch {
      setSlash(null);
    }
  }, []);

  const detectYouTubeAtCursor = useCallback((ed: Editor | null) => {
    if (!ed || !ed.isFocused) {
      setYtMatch(null);
      return;
    }

    const { $from } = ed.state.selection;
    let found: { embedUrl: string; from: number; to: number } | null = null;

    const href = ed.getAttributes('link').href as string | undefined;
    if (href && ed.state.schema.marks.link) {
      const parsed = parseYouTubeUrl(href);
      const range = getMarkRange($from, ed.state.schema.marks.link);
      if (parsed && range) {
        found = { embedUrl: parsed.embedUrl, from: range.from, to: range.to };
      }
    }

    if (!found && $from.parent.isTextblock) {
      const blockStart = $from.start();
      $from.parent.forEach((child, offsetInParent) => {
        if (found || !child.isText || !child.text) return;
        const childStart = blockStart + offsetInParent;
        const childEnd = childStart + child.text.length;
        if ($from.pos >= childStart && $from.pos <= childEnd) {
          const match = findYouTubeUrlAtOffset(child.text, $from.pos - childStart);
          if (match) {
            found = {
              embedUrl: match.parsed.embedUrl,
              from: childStart + match.start,
              to: childStart + match.end,
            };
          }
        }
      });
    }

    if (!found) {
      setYtMatch(null);
      return;
    }

    try {
      const coords = ed.view.coordsAtPos(found.from);
      setYtMatch({
        ...found,
        top: coords.top,
        left: coords.left,
      });
    } catch {
      setYtMatch(null);
    }
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        bulletList: false,
        heading: { levels: [1, 2, 3] },
      }),
      ArrowListExtension,
      TwoColumnItemExtension,
      TwoColumnsExtension,
      TabIndentExtension,
      Underline,
      Highlight.configure({ multicolor: true }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Link.configure({ openOnClick: true }),
      NotebookImageExtension.configure({ inline: false, allowBase64: false }),
      NotebookDrawingExtension,
      MediaRowExtension,
      FormulaInlineExtension,
      FormulaBlockExtension,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      TextStyle,
      Color,
    ],
    content,
    editable,
    editorProps: {
      attributes: {
        class:
          'ink-editor ink-text outline-none min-h-[1.75rem] text-[19px] leading-[1.6] text-ink-black',
        spellcheck: 'false',
      },
      handleKeyDown: (_view, event) => {
        const cur = slashRef.current;
        if (!cur.state || cur.items.length === 0) {
          if (cur.state && event.key === 'Escape') {
            setSlash(null);
            return true;
          }
          return false;
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setSlashIdx((i) => (i + 1) % cur.items.length);
          return true;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setSlashIdx((i) => (i - 1 + cur.items.length) % cur.items.length);
          return true;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          const chosen = cur.items[cur.idx] ?? cur.items[0];
          if (chosen && editor) {
            editor.chain().focus().deleteRange({ from: cur.state.from, to: cur.state.to }).run();
            chosen.run(editor);
            setSlash(null);
          }
          return true;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          setSlash(null);
          return true;
        }
        return false;
      },
      handlePaste: (view, event) => {
        if (!view.editable) return false;
        const files = event.clipboardData?.files;
        if (!files || files.length === 0) return false;
        const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
        if (imageFiles.length === 0) return false;

        event.preventDefault();
        event.stopPropagation();
        void (async () => {
          for (const file of imageFiles) {
            const uploaded = await uploadImageFile(file);
            const mediaRow = view.state.schema.nodes.mediaRow;
            const paragraph = view.state.schema.nodes.paragraph;
            if (mediaRow && paragraph) {
              const rowNode = mediaRow.create(
                { kind: 'image', src: uploaded.url, align: 'left', width: '40%' },
                paragraph.create(),
              );
              view.dispatch(view.state.tr.replaceSelectionWith(rowNode));
            }
          }
        })();
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved || !view.editable) return false;
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
        if (imageFiles.length === 0) return false;

        event.preventDefault();
        event.stopPropagation();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        void (async () => {
          for (const file of imageFiles) {
            const uploaded = await uploadImageFile(file);
            const mediaRow = view.state.schema.nodes.mediaRow;
            const paragraph = view.state.schema.nodes.paragraph;
            if (mediaRow && paragraph) {
              const rowNode = mediaRow.create(
                { kind: 'image', src: uploaded.url, align: 'left', width: '40%' },
                paragraph.create(),
              );
              const pos = coords?.pos ?? view.state.selection.from;
              view.dispatch(view.state.tr.insert(pos, rowNode));
            }
          }
        })();
        return true;
      },
    },
    onFocus: ({ editor: ed }) => {
      onFocus?.(ed);
      detectYouTubeAtCursor(ed);
      if (editableRef.current && ed.state.selection.empty) {
        const currentColor = ed.getAttributes('textStyle').color as string | undefined;
        if (!currentColor) {
          ed.chain().setColor(INK_HEX[activeInkRef.current]).run();
        }
      }
    },
    onSelectionUpdate: ({ editor: ed }) => {
      detectYouTubeAtCursor(ed);
      detectSlashAtCursor(ed);
      if (isActiveRef.current && editableRef.current && ed.isFocused && ed.state.selection.empty) {
        const currentColor = ed.getAttributes('textStyle').color as string | undefined;
        if (!currentColor) {
          ed.chain().setColor(INK_HEX[activeInkRef.current]).run();
        }
      }
    },
    onUpdate: ({ editor: ed }) => {
      detectYouTubeAtCursor(ed);
      detectSlashAtCursor(ed);
      hasPendingLocalChangeRef.current = true;
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        hasPendingLocalChangeRef.current = false;
        const json = ed.getJSON() as Record<string, unknown>;
        lastEmittedJsonRef.current = JSON.stringify(json);
        onChangeRef.current(json);
      }, 200);
    },
    onBlur: ({ editor: ed }) => {
      setYtMatch(null);
      setSlash(null);
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      if (hasPendingLocalChangeRef.current) {
        hasPendingLocalChangeRef.current = false;
        const json = ed.getJSON() as Record<string, unknown>;
        lastEmittedJsonRef.current = JSON.stringify(json);
        onChangeRef.current(json);
      }
    },
  });

  useEffect(() => {
    onEditorReady?.(editor);
    return () => {
      onEditorReady?.(null);
    };
  }, [editor, onEditorReady]);

  // Apply ink colour when user toggles ink on the active block
  useEffect(() => {
    if (!editor || !isActive || !editable) return;
    const hex = INK_HEX[activeInk];
    editor.chain().setColor(hex).run();
  }, [activeInk, isActive, editable, editor]);

  // Sync editable state
  useEffect(() => {
    if (editor) {
      editor.setEditable(editable);
    }
  }, [editable, editor]);

  // Sync external content changes (server reload, live sync, undo/redo) into ProseMirror
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (hasPendingLocalChangeRef.current) return;
    const incomingStr = JSON.stringify(content);
    if (incomingStr === lastEmittedJsonRef.current) return;
    const currentStr = JSON.stringify(editor.getJSON());
    if (incomingStr !== currentStr) {
      lastEmittedJsonRef.current = incomingStr;
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  // Cleanup pending debounce
  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  return (
    <>
      <EditorContent editor={editor} />
      {ytMatch &&
        editor &&
        createPortal(
          <div
            onMouseDown={(e) => e.preventDefault()}
            style={{
              top: Math.max(8, ytMatch.top - 42),
              left: Math.max(12, Math.min(window.innerWidth - 310, ytMatch.left)),
            }}
            className="fixed z-[65] flex items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[#fffdf8] px-2 py-1 shadow-lg"
          >
            {editable && (
              <button
                type="button"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .insertContentAt(
                      { from: ytMatch.from, to: ytMatch.to },
                      {
                        type: 'mediaRow',
                        attrs: {
                          kind: 'video',
                          src: ytMatch.embedUrl,
                          align: 'left',
                          width: '40%',
                        },
                        content: [{ type: 'paragraph' }],
                      },
                    )
                    .run();
                  setYtMatch(null);
                }}
                className="inline-flex items-center gap-1 rounded bg-[var(--cover-bg)] px-2 py-1 font-ui text-[11px] font-semibold text-white hover:opacity-95"
              >
                <Video className="h-3 w-3" />
                Convert to Video
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                useUIStore.getState().openFloatingVideo(ytMatch.embedUrl);
                setYtMatch(null);
              }}
              className="inline-flex items-center gap-1 rounded border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-[11px] font-semibold text-ink-blue hover:bg-[#d6e6fa]/30"
            >
              <PictureInPicture2 className="h-3 w-3" />
              Float
            </button>
          </div>,
          document.body,
        )}
      {slash &&
        filteredSlashItems.length > 0 &&
        editor &&
        createPortal(
          <div
            onMouseDown={(e) => e.preventDefault()}
            style={{
              top: Math.min(window.innerHeight - 240, slash.top),
              left: Math.max(12, Math.min(window.innerWidth - 220, slash.left)),
            }}
            className="fixed z-[75] w-52 rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] py-1 shadow-xl font-ui text-xs"
          >
            {filteredSlashItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setSlashIdx(idx)}
                onClick={() => {
                  editor.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
                  item.run(editor);
                  setSlash(null);
                }}
                className={`flex w-full items-center justify-between px-3 py-1.5 text-left ${
                  idx === slashIdx ? 'bg-[#d6e6fa]/60 text-ink-blue font-semibold' : 'text-ink-black hover:bg-black/5'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-[10px] text-neutral-400">{item.hint}</span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
});
