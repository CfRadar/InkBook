import { useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AlertTriangle, Check, EyeOff, GraduationCap, ImagePlus, Maximize2, Minimize2, Pencil, PenTool, Plus, RefreshCw } from 'lucide-react';
import { useUIStore } from '../../app/ui-store';
import { newId } from '../../lib/ids';
import { INK_HEX, type InkColor } from '../../types';
import { FloatingLayer } from '../images/FloatingLayer';
import { uploadImageFile } from '../images/upload-image';
import { QAItemCard } from './QAItemCard';
import { QuizModal } from './QuizModal';
import { useQAStore } from './qa-store';
import { useQAAutosave } from './use-qa-autosave';

interface QAPanelProps {
  topicId: string;
  isPYQ?: boolean;
  isSharedRoute?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

export function QAPanel({
  topicId,
  isPYQ = false,
  isSharedRoute = false,
  expanded = false,
  onToggleExpand,
}: QAPanelProps) {
  const { reloadFromServer, forceOverwrite } = useQAAutosave(
    isPYQ ? undefined : topicId,
    isSharedRoute,
  );

  const doc = useQAStore((s) => s.doc);
  const storeTopicId = useQAStore((s) => s.topicId);
  const docReadOnly = useQAStore((s) => s.readOnly);
  const studyLocked = useUIStore((s) => s.studyLocked);
  const readOnly = docReadOnly || studyLocked;
  const saveStatus = useQAStore((s) => s.saveStatus);
  const testMode = useQAStore((s) => s.testMode);
  const revealedIds = useQAStore((s) => s.revealedIds);
  const activeInk = useUIStore((s) => s.qaInk);
  const setActiveInk = useUIStore((s) => s.setQaInk);
  const activeEditor = useUIStore((s) => s.activeEditor);
  const setActiveEditor = useUIStore((s) => s.setActiveEditor);

  const addItem = useQAStore((s) => s.addItem);
  const toggleTestMode = useQAStore((s) => s.toggleTestMode);
  const revealAnswer = useQAStore((s) => s.revealAnswer);
  const updateQuestionContent = useQAStore((s) => s.updateQuestionContent);
  const updateAnswerContent = useQAStore((s) => s.updateAnswerContent);
  const updateQuestionColor = useQAStore((s) => s.updateQuestionColor);
  const updateAnswerColor = useQAStore((s) => s.updateAnswerColor);
  const toggleAnswerCollapse = useQAStore((s) => s.toggleAnswerCollapse);
  const updateTag = useQAStore((s) => s.updateTag);
  const toggleDone = useQAStore((s) => s.toggleDone);
  const deleteItem = useQAStore((s) => s.deleteItem);
  const reorderItems = useQAStore((s) => s.reorderItems);
  const addFloatingItem = useQAStore((s) => s.addFloatingItem);
  const updateFloatingItem = useQAStore((s) => s.updateFloatingItem);
  const deleteFloatingItem = useQAStore((s) => s.deleteFloatingItem);
  const bringForward = useQAStore((s) => s.bringForward);
  const sendBackward = useQAStore((s) => s.sendBackward);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [quizOpen, setQuizOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  if (isPYQ) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-center">
        <p className="font-ui text-xs text-neutral-500">
          This topic is all Q&amp;A — shown in the main notebook page.
        </p>
      </div>
    );
  }

  if (!doc || storeTopicId !== topicId) {
    return (
      <div className="p-4 font-ui text-xs text-neutral-500">Loading Q&amp;A...</div>
    );
  }

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (over && active.id !== over.id) {
      reorderItems(String(active.id), String(over.id));
    }
  };

  const insertDrawing = () => {
    const maxZ = doc.floating.reduce((m, f) => Math.max(m, f.z), 1);
    addFloatingItem({
      id: newId('drw'),
      type: 'drawing',
      x: 24,
      y: 40,
      w: 260,
      h: 180,
      z: maxZ + 1,
      scene: { elements: [], appState: { viewBackgroundColor: 'transparent' } },
    });
  };

  const handleImageUpload = async (files: FileList) => {
    const maxZ = doc.floating.reduce((m, f) => Math.max(m, f.z), 1);
    let offset = 0;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const uploaded = await uploadImageFile(file);
      addFloatingItem({
        id: newId('img'),
        type: 'image',
        src: uploaded.url,
        x: 24 + offset * 16,
        y: 40 + offset * 16,
        w: 240,
        h: 170,
        z: maxZ + 1 + offset,
      });
      offset += 1;
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-[var(--border-soft)] px-3 py-2 bg-[#efe7d8]/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-ui text-xs font-bold uppercase tracking-wider text-neutral-700">
              Topic Q&amp;A
            </h2>
            {!readOnly && (
              <span className="font-ui text-[10px] text-neutral-500">
                {saveStatus === 'saving' || saveStatus === 'dirty' ? (
                  'Saving…'
                ) : saveStatus === 'saved' ? (
                  <span className="inline-flex items-center gap-0.5 text-emerald-700">
                    <Check className="h-3 w-3" /> Saved
                  </span>
                ) : saveStatus === 'conflict' ? (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <AlertTriangle className="h-3 w-3" /> Conflict
                    <button
                      type="button"
                      onClick={() => void reloadFromServer()}
                      className="underline font-semibold"
                    >
                      Reload
                    </button>
                    <button
                      type="button"
                      onClick={() => void forceOverwrite()}
                      className="underline font-semibold"
                    >
                      Keep
                    </button>
                  </span>
                ) : saveStatus === 'error' ? (
                  <button
                    type="button"
                    onClick={() => void reloadFromServer()}
                    className="inline-flex items-center gap-0.5 text-red-700 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                ) : null}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {!readOnly && (
              <>
                <div className="inline-flex items-center rounded border border-[var(--border-soft)] bg-white p-0.5 mr-0.5">
                  {(['black', 'blue', 'red', 'green'] as InkColor[]).map((pen) => (
                    <button
                      key={pen}
                      type="button"
                      onClick={() => setActiveInk(pen)}
                      title={`${pen} pen`}
                      className={`rounded p-1 ${activeInk === pen ? 'bg-black/10' : 'opacity-60 hover:opacity-100'}`}
                    >
                      <PenTool className="h-3 w-3" style={{ color: INK_HEX[pen] }} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={insertDrawing}
                  title="Insert drawing"
                  className="rounded p-1 text-ink-blue hover:bg-white/70"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Insert image"
                  className="rounded p-1 text-emerald-700 hover:bg-white/70"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) void handleImageUpload(e.target.files);
                    e.target.value = '';
                  }}
                />
              </>
            )}
            <button
              type="button"
              onClick={() => setQuizOpen(true)}
              disabled={doc.items.length === 0}
              title="Start active-recall Quiz Mode"
              className="rounded p-1 text-ink-blue hover:bg-black/10 disabled:opacity-35"
            >
              <GraduationCap className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleTestMode}
              title="Test mode (hide answers until clicked)"
              className={`inline-flex items-center gap-1 rounded px-2 py-1 font-ui text-[11px] font-medium transition-colors ${
                testMode
                  ? 'bg-[#f9d6d5] text-red-900'
                  : 'bg-white/70 text-neutral-700 hover:bg-white'
              }`}
            >
              <EyeOff className="h-3 w-3" />
              Test
            </button>

            {onToggleExpand && (
              <button
                type="button"
                onClick={onToggleExpand}
                title={expanded ? 'Restore split view' : 'Expand Q&A to centre'}
                aria-label={expanded ? 'Restore split view' : 'Expand Q&A to centre'}
                className="rounded p-1 text-neutral-600 hover:bg-black/5"
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Items List */}
      <div className="relative flex-1 overflow-y-auto p-3 space-y-3">
        <FloatingLayer
          items={doc.floating}
          readOnly={readOnly}
          onAdd={addFloatingItem}
          onUpdate={updateFloatingItem}
          onDelete={deleteFloatingItem}
          onBringForward={bringForward}
          onSendBackward={sendBackward}
        />
        {doc.items.length === 0 && (
          <p className="py-8 text-center font-ui text-xs text-neutral-500">
            No Q&amp;A cards yet. Add one below to quiz yourself!
          </p>
        )}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={doc.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            {doc.items.map((item) => (
              <QAItemCard
                key={item.id}
                item={item}
                activeInk={activeInk}
                activeEditor={activeEditor}
                onEditorFocus={setActiveEditor}
                readOnly={readOnly}
                testMode={testMode}
                revealed={Boolean(revealedIds[item.id])}
                onReveal={() => revealAnswer(item.id)}
                onUpdateQuestion={(c) => updateQuestionContent(item.id, c)}
                onUpdateAnswer={(c) => updateAnswerContent(item.id, c)}
                onChangeQuestionColor={(col) => updateQuestionColor(item.id, col)}
                onChangeAnswerColor={(col) => updateAnswerColor(item.id, col)}
                onToggleCollapse={() => toggleAnswerCollapse(item.id)}
                onUpdateTag={(tag) => updateTag(item.id, tag)}
                onToggleDone={() => toggleDone(item.id)}
                onDelete={() => deleteItem(item.id)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      {/* Bottom + Add Q&A */}
      {!readOnly && (
        <div className="shrink-0 border-t border-[var(--border-soft)] p-2.5 bg-[#f7f2e8]">
          <button
            type="button"
            onClick={() => addItem()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-white py-2 font-ui text-xs font-semibold text-ink-black shadow-sm hover:bg-neutral-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Q&amp;A
          </button>
        </div>
      )}
      {quizOpen && (
        <QuizModal items={doc.items} onToggleDone={toggleDone} onClose={() => setQuizOpen(false)} />
      )}
    </div>
  );
}
