import { memo, useEffect, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Editor } from '@tiptap/react';
import { ChevronDown, ChevronRight, Copy, GripVertical, ImagePlus, Pencil, Star, Trash2 } from 'lucide-react';
import { ColorPopover } from '../../components/ui/ColorPopover';
import type { Block, InkColor } from '../../types';
import { uploadImageFile } from '../images/upload-image';
import { TipTapBlockEditor } from './TipTapBlockEditor';

interface BlockCardProps {
  block: Block;
  isActive: boolean;
  autoFocus?: boolean;
  activeInk: InkColor;
  readOnly: boolean;
  onFocus: (id: string, editor?: Editor) => void;
  onChangeContent: (id: string, content: Record<string, unknown>) => void;
  onChangeColor: (id: string, color: string) => void;
  onToggleCollapse: (id: string) => void;
  onToggleStar: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

function extractFirstLine(node: unknown): string {
  const walk = (n: unknown): string => {
    if (!n || typeof n !== 'object') return '';
    const rec = n as { type?: string; text?: string; content?: unknown[]; attrs?: { latex?: string } };
    if (rec.type === 'text' && typeof rec.text === 'string') {
      return rec.text;
    }
    if (rec.type === 'formulaInline' || rec.type === 'formulaBlock') {
      return rec.attrs?.latex ? `$${rec.attrs.latex}$` : '';
    }
    if (Array.isArray(rec.content)) {
      for (const child of rec.content) {
        const line = walk(child).trim();
        if (line) return line;
      }
    }
    return '';
  };
  const first = walk(node).replace(/\s+/g, ' ').trim();
  if (!first) return 'Empty block';
  return first.length > 120 ? `${first.slice(0, 117)}...` : first;
}

export const BlockCard = memo(function BlockCard({
  block,
  isActive,
  autoFocus = false,
  activeInk,
  readOnly,
  onFocus,
  onChangeContent,
  onChangeColor,
  onToggleCollapse,
  onToggleStar,
  onDuplicate,
  onDelete,
}: BlockCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    disabled: readOnly,
  });

  const [colorOpen, setColorOpen] = useState(false);
  const editorRef = useRef<Editor | null>(null);
  const autoFocusRef = useRef(autoFocus);
  autoFocusRef.current = autoFocus;
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus && editorRef.current && !block.collapsed && !readOnly) {
      editorRef.current.commands.focus('end');
    }
  }, [autoFocus, block.collapsed, readOnly]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    backgroundColor: block.color,
    opacity: isDragging ? 0.55 : 1,
  };

  const handleInsertInlineImages = async (files: FileList) => {
    const ed = editorRef.current;
    if (!ed) return;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const uploaded = await uploadImageFile(file);
      ed.chain()
        .focus()
        .insertContent([
          {
            type: 'mediaRow',
            attrs: { kind: 'image', src: uploaded.url, align: 'left', width: '40%' },
            content: [{ type: 'paragraph' }],
          },
          { type: 'paragraph' },
        ])
        .run();
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onFocus(block.id);
      }}
      className={`group relative w-full rounded-xl px-4 py-2.5 shadow-[0_1px_4px_rgba(0,0,0,0.06)] border transition-all duration-200 ease-out hover:shadow-[0_4px_14px_rgba(45,34,24,0.09)] ${
        isActive
          ? 'border-ink-blue/50 ring-2 ring-ink-blue/15 shadow-[0_4px_16px_rgba(31,63,191,0.08)]'
          : block.starred
            ? 'border-amber-400/80 ring-1 ring-amber-300/40'
            : 'border-black/10'
      }`}
    >
      {/* Left/Top subtle gutter controls */}
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-1.5">
          {!readOnly && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="opacity-30 group-hover:opacity-80 hover:!opacity-100 cursor-grab text-neutral-600"
              aria-label="Drag block to reorder"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Colour dot */}
          <div className="relative">
            <button
              type="button"
              disabled={readOnly}
              onClick={(e) => {
                e.stopPropagation();
                if (!readOnly) setColorOpen((v) => !v);
              }}
              title="Change block colour"
              aria-label="Change block colour"
              className="h-3.5 w-3.5 rounded-full border border-black/25 shadow-sm transition-transform hover:scale-110 disabled:cursor-default"
              style={{ backgroundColor: block.color }}
            />
            {colorOpen && !readOnly && (
              <div className="absolute left-0 top-5 z-50">
                <ColorPopover
                  value={block.color}
                  onChange={(c) => onChangeColor(block.id, c)}
                  onClose={() => setColorOpen(false)}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(block.id);
            }}
            className="opacity-50 group-hover:opacity-90 rounded p-0.5 text-neutral-700 hover:bg-black/10"
            aria-label={block.collapsed ? 'Expand block' : 'Collapse block'}
          >
            {block.collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                editorRef.current
                  ?.chain()
                  .focus()
                  .insertContent([
                    {
                      type: 'mediaRow',
                      attrs: { kind: 'drawing', align: 'left', width: '40%' },
                      content: [{ type: 'paragraph' }],
                    },
                    { type: 'paragraph' },
                  ])
                  .run();
              }}
              title="Insert Excalidraw drawing inside block"
              aria-label="Insert Excalidraw drawing inside block"
              className="rounded p-1 text-ink-blue hover:bg-black/10"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              title="Insert image inside block"
              aria-label="Insert image inside block"
              className="rounded p-1 text-emerald-700 hover:bg-black/10"
            >
              <ImagePlus className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void handleInsertInlineImages(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={readOnly}
              onClick={(e) => {
                e.stopPropagation();
                onToggleStar(block.id);
              }}
              title={block.starred ? 'Unstar important block' : 'Star as important'}
              aria-label={block.starred ? 'Unstar important block' : 'Star as important'}
              className={`rounded p-0.5 transition-opacity ${
                block.starred
                  ? 'text-amber-500 opacity-100'
                  : 'text-neutral-500 opacity-0 group-hover:opacity-75 hover:!opacity-100'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${block.starred ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(block.id);
              }}
              title="Duplicate block (Ctrl+D)"
              aria-label="Duplicate block"
              className="rounded p-1 text-neutral-600 hover:bg-black/10"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(block.id);
              }}
              title="Delete block"
              aria-label="Delete block"
              className="rounded p-1 text-red-700 hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Block content */}
      {!block.collapsed ? (
        <TipTapBlockEditor
          content={block.content}
          activeInk={activeInk}
          isActive={isActive}
          editable={!readOnly}
          onFocus={(ed) => {
            editorRef.current = ed;
            onFocus(block.id, ed);
          }}
          onChange={(json) => onChangeContent(block.id, json)}
          onEditorReady={(ed) => {
            editorRef.current = ed;
            if (ed && autoFocusRef.current && !readOnly) {
              requestAnimationFrame(() => ed.commands.focus('end'));
            }
          }}
        />
      ) : (
        <p className="ink-text text-[17px] text-neutral-700 truncate py-0.5">
          {extractFirstLine(block.content)}
        </p>
      )}
    </div>
  );
});
