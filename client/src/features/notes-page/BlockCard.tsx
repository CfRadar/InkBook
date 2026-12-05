import { memo, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Editor } from '@tiptap/react';
import { ChevronDown, ChevronRight, Copy, GripVertical, ImagePlus, Pencil, Trash2 } from 'lucide-react';
import { ColorPopover } from '../../components/ui/ColorPopover';
import type { Block, InkColor } from '../../types';
import { uploadImageFile } from '../images/upload-image';
import { TipTapBlockEditor } from './TipTapBlockEditor';

interface BlockCardProps {
  block: Block;
  isActive: boolean;
  activeInk: InkColor;
  readOnly: boolean;
  onFocus: (editor?: Editor) => void;
  onChangeContent: (content: Record<string, unknown>) => void;
  onChangeColor: (color: string) => void;
  onToggleCollapse: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export const BlockCard = memo(function BlockCard({
  block,
  isActive,
  activeInk,
  readOnly,
  onFocus,
  onChangeContent,
  onChangeColor,
  onToggleCollapse,
  onDuplicate,
  onDelete,
}: BlockCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: block.id,
    disabled: readOnly,
  });

  const [colorOpen, setColorOpen] = useState(false);
  const editorRef = useRef<Editor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
        onFocus();
      }}
      className={`group relative w-full rounded-xl px-4 py-2.5 shadow-[0_1px_4px_rgba(0,0,0,0.06)] border transition-all duration-200 ease-out hover:shadow-[0_4px_14px_rgba(45,34,24,0.09)] ${
        isActive ? 'border-ink-blue/50 ring-2 ring-ink-blue/15 shadow-[0_4px_16px_rgba(31,63,191,0.08)]' : 'border-black/10'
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
                  onChange={onChangeColor}
                  onClose={() => setColorOpen(false)}
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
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
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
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
                onDelete();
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
            onFocus(ed);
          }}
          onChange={onChangeContent}
          onEditorReady={(ed) => {
            editorRef.current = ed;
          }}
        />
      ) : (
        <p className="font-ui text-xs italic text-neutral-600 py-0.5">Block collapsed</p>
      )}
    </div>
  );
});
