import { memo, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Editor } from '@tiptap/react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  GripVertical,
  ImagePlus,
  Pencil,
  Tag,
  Trash2,
} from 'lucide-react';
import { ColorPopover } from '../../components/ui/ColorPopover';
import type { InkColor, QAItem } from '../../types';
import { uploadImageFile } from '../images/upload-image';
import { TipTapBlockEditor } from '../notes-page/TipTapBlockEditor';

interface QAItemCardProps {
  item: QAItem;
  index?: number;
  activeInk: InkColor;
  activeEditor?: Editor | null;
  onEditorFocus?: (editor: Editor) => void;
  readOnly: boolean;
  testMode: boolean;
  revealed: boolean;
  onReveal: () => void;
  onUpdateQuestion: (content: Record<string, unknown>) => void;
  onUpdateAnswer: (content: Record<string, unknown>) => void;
  onChangeQuestionColor: (color: string) => void;
  onChangeAnswerColor: (color: string) => void;
  onToggleCollapse: () => void;
  onUpdateTag: (tag: string) => void;
  onToggleDone: () => void;
  onDelete: () => void;
}

export const QAItemCard = memo(function QAItemCard({
  item,
  index,
  activeInk,
  activeEditor,
  onEditorFocus,
  readOnly,
  testMode,
  revealed,
  onReveal,
  onUpdateQuestion,
  onUpdateAnswer,
  onChangeQuestionColor,
  onChangeAnswerColor,
  onToggleCollapse,
  onUpdateTag,
  onToggleDone,
  onDelete,
}: QAItemCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: readOnly,
  });

  const [qColorOpen, setQColorOpen] = useState(false);
  const [aColorOpen, setAColorOpen] = useState(false);
  const [editingTag, setEditingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState(item.tag ?? '');
  const qEditorRef = useRef<Editor | null>(null);
  const aEditorRef = useRef<Editor | null>(null);
  const qFileInputRef = useRef<HTMLInputElement>(null);
  const aFileInputRef = useRef<HTMLInputElement>(null);

  const insertImageInto = async (editor: Editor | null, files: FileList) => {
    if (!editor) return;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const uploaded = await uploadImageFile(file);
      editor
        .chain()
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

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  const answerHidden = (testMode && !revealed) || Boolean(item.answer.collapsed);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group rounded-xl border border-black/10 bg-white/55 p-2 shadow-sm transition-all duration-200 ease-out hover:shadow-[0_4px_14px_rgba(45,34,24,0.08)] hover:border-black/15 space-y-1.5"
    >
      {/* Top meta row */}
      <div className="flex items-center justify-between gap-1.5 px-1">
        <div className="flex items-center gap-1.5 min-w-0">
          {!readOnly && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="opacity-40 group-hover:opacity-90 cursor-grab text-neutral-500"
              aria-label="Drag Q&A item"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}
          {index !== undefined && (
            <span className="font-ui text-xs font-bold text-ink-blue">Q{index + 1}</span>
          )}
          {editingTag && !readOnly ? (
            <input
              autoFocus
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onBlur={() => {
                onUpdateTag(tagDraft);
                setEditingTag(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onUpdateTag(tagDraft);
                  setEditingTag(false);
                }
                if (e.key === 'Escape') {
                  setTagDraft(item.tag ?? '');
                  setEditingTag(false);
                }
              }}
              placeholder="e.g. PYQ 2023"
              className="w-24 rounded border border-ink-blue/40 bg-white px-1.5 py-0.5 font-ui text-[11px] focus:outline-none"
            />
          ) : item.tag ? (
            <button
              type="button"
              disabled={readOnly}
              onClick={() => {
                setTagDraft(item.tag ?? '');
                setEditingTag(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-ui text-[10px] font-semibold text-amber-900"
            >
              <Tag className="h-2.5 w-2.5" /> {item.tag}
            </button>
          ) : !readOnly ? (
            <button
              type="button"
              onClick={() => {
                setTagDraft('');
                setEditingTag(true);
              }}
              className="opacity-0 group-hover:opacity-70 hover:!opacity-100 inline-flex items-center gap-0.5 font-ui text-[10px] text-neutral-500"
            >
              <Tag className="h-2.5 w-2.5" /> + tag
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={readOnly}
            onClick={onToggleDone}
            title={item.done ? 'Marked done' : 'Mark as done'}
            aria-label="Toggle done"
            className="rounded p-0.5 text-neutral-600 hover:bg-black/5 disabled:cursor-default"
          >
            {item.done ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : (
              <Circle className="h-4 w-4 text-neutral-400" />
            )}
          </button>
          {!readOnly && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete Q&A"
              className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-red-700 hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Question Block (default red) */}
      <div
        className="relative rounded-lg px-3 py-2 border border-black/10"
        style={{ backgroundColor: item.question.color }}
      >
        <div className="flex items-center justify-between mb-0.5">
          <span className="font-ui text-[10px] font-bold uppercase tracking-wider text-neutral-600">
            Question
          </span>
          {!readOnly && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  qEditorRef.current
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
                    .run()
                }
                title="Insert drawing in question"
                aria-label="Insert drawing in question"
                className="rounded p-0.5 text-ink-blue hover:bg-black/10"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => qFileInputRef.current?.click()}
                title="Insert image in question"
                aria-label="Insert image in question"
                className="rounded p-0.5 text-emerald-800 hover:bg-black/10"
              >
                <ImagePlus className="h-3.5 w-3.5" />
              </button>
              <input
                ref={qFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void insertImageInto(qEditorRef.current, e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setQColorOpen((v) => !v)}
                  aria-label="Change question colour"
                  className="h-3 w-3 rounded-full border border-black/25"
                  style={{ backgroundColor: item.question.color }}
                />
                {qColorOpen && (
                  <div className="absolute right-0 top-4 z-50">
                    <ColorPopover
                      value={item.question.color}
                      onChange={onChangeQuestionColor}
                      onClose={() => setQColorOpen(false)}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <TipTapBlockEditor
          content={item.question.content}
          activeInk={activeInk}
          isActive={Boolean(activeEditor && activeEditor === qEditorRef.current)}
          editable={!readOnly}
          onFocus={(ed) => {
            qEditorRef.current = ed;
            onEditorFocus?.(ed);
          }}
          onChange={onUpdateQuestion}
          onEditorReady={(ed) => {
            qEditorRef.current = ed;
          }}
        />
      </div>

      {/* Answer Block (default green) */}
      <div
        className="relative rounded-lg px-3 py-2 border border-black/10"
        style={{ backgroundColor: item.answer.color }}
      >
        <div className="flex items-center justify-between mb-0.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="inline-flex items-center gap-1 font-ui text-[10px] font-bold uppercase tracking-wider text-neutral-700 hover:underline"
          >
            {answerHidden ? (
              <ChevronRight className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
            Answer
          </button>
          {!readOnly && (
            <div className="flex items-center gap-1.5">
              {!answerHidden && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      aEditorRef.current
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
                        .run()
                    }
                    title="Insert drawing in answer"
                    aria-label="Insert drawing in answer"
                    className="rounded p-0.5 text-ink-blue hover:bg-black/10"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => aFileInputRef.current?.click()}
                    title="Insert image in answer"
                    aria-label="Insert image in answer"
                    className="rounded p-0.5 text-emerald-800 hover:bg-black/10"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    ref={aFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) void insertImageInto(aEditorRef.current, e.target.files);
                      e.target.value = '';
                    }}
                  />
                </>
              )}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAColorOpen((v) => !v)}
                  aria-label="Change answer colour"
                  className="h-3 w-3 rounded-full border border-black/25"
                  style={{ backgroundColor: item.answer.color }}
                />
                {aColorOpen && (
                  <div className="absolute right-0 top-4 z-50">
                    <ColorPopover
                      value={item.answer.color}
                      onChange={onChangeAnswerColor}
                      onClose={() => setAColorOpen(false)}
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {testMode && !revealed ? (
          <button
            type="button"
            onClick={onReveal}
            className="w-full rounded-md border border-dashed border-neutral-500/40 bg-white/40 py-2 font-ui text-xs font-medium text-neutral-700 hover:bg-white/70 flex items-center justify-center gap-1.5"
          >
            <Eye className="h-3.5 w-3.5" /> Click to reveal answer
          </button>
        ) : item.answer.collapsed ? (
          <p className="font-ui text-xs italic text-neutral-600">Answer hidden</p>
        ) : (
          <TipTapBlockEditor
            content={item.answer.content}
            activeInk={activeInk}
            isActive={Boolean(activeEditor && activeEditor === aEditorRef.current)}
            editable={!readOnly}
            onFocus={(ed) => {
              aEditorRef.current = ed;
              onEditorFocus?.(ed);
            }}
            onChange={onUpdateAnswer}
            onEditorReady={(ed) => {
              aEditorRef.current = ed;
            }}
          />
        )}
      </div>
    </div>
  );
});
