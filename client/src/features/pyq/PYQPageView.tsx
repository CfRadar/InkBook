import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AlertTriangle, Check, EyeOff, GraduationCap, ImagePlus, ListPlus, Pencil, PenTool, Plus, RefreshCw, X } from 'lucide-react';
import { useUIStore } from '../../app/ui-store';
import { ColorPopover } from '../../components/ui/ColorPopover';
import { newId } from '../../lib/ids';
import { INK_HEX, type InkColor } from '../../types';
import { FloatingLayer } from '../images/FloatingLayer';
import { uploadImageFile } from '../images/upload-image';
import { QAItemCard } from '../qa-panel/QAItemCard';
import { QuizModal } from '../qa-panel/QuizModal';
import { useQAStore } from '../qa-panel/qa-store';
import { useQAAutosave } from '../qa-panel/use-qa-autosave';

interface PYQPageViewProps {
  topicId: string;
  topicName: string;
  isSharedRoute?: boolean;
}

export function PYQPageView({ topicId, topicName, isSharedRoute = false }: PYQPageViewProps) {
  const { reloadFromServer, forceOverwrite } = useQAAutosave(topicId, isSharedRoute);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (readOnly) return;
      if (e.altKey && e.key === '1') {
        e.preventDefault();
        setActiveInk('black');
      } else if (e.altKey && e.key === '2') {
        e.preventDefault();
        setActiveInk('blue');
      } else if (e.altKey && e.key === '3') {
        e.preventDefault();
        setActiveInk('red');
      } else if (e.altKey && e.key === '4') {
        e.preventDefault();
        setActiveInk('green');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readOnly, setActiveInk]);

  const addItem = useQAStore((s) => s.addItem);
  const setHeadingColor = useQAStore((s) => s.setHeadingColor);
  const addMultipleItems = useQAStore((s) => s.addMultipleItems);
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

  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [doneFilter, setDoneFilter] = useState<'ALL' | 'TODO' | 'DONE'>('ALL');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [headingColorOpen, setHeadingColorOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkTag, setBulkTag] = useState('');
  const [quizOpen, setQuizOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const allTags = useMemo(() => {
    if (!doc) return [];
    const set = new Set<string>();
    for (const item of doc.items) {
      if (item.tag) set.add(item.tag);
    }
    return Array.from(set).sort();
  }, [doc]);

  const filteredItems = useMemo(() => {
    if (!doc) return [];
    return doc.items.filter((item) => {
      if (tagFilter !== 'ALL' && item.tag !== tagFilter) return false;
      if (doneFilter === 'DONE' && !item.done) return false;
      if (doneFilter === 'TODO' && item.done) return false;
      return true;
    });
  }, [doc, tagFilter, doneFilter]);

  if (!doc || storeTopicId !== topicId) {
    return (
      <div className="h-full paper-plain flex items-center justify-center">
        <span className="ink-text text-2xl text-ink-blue">Opening PYQ sheet...</span>
      </div>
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
      x: 140,
      y: 140,
      w: 360,
      h: 240,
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
        x: 140 + offset * 20,
        y: 140 + offset * 20,
        w: 280,
        h: 200,
        z: maxZ + 1 + offset,
      });
      offset += 1;
    }
  };

  const minFloatingBottom = doc.floating.reduce((m, f) => Math.max(m, f.y + f.h + 120), 0);

  return (
    <div className="min-h-full flex flex-col paper-plain">
      {/* Sticky Toolbar */}
      <div className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[#fbf8f1]/95 backdrop-blur-sm px-4 py-2">
        <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => addItem(tagFilter !== 'ALL' ? tagFilter : undefined)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-semibold text-ink-black shadow-sm hover:bg-neutral-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Question
              </button>
              <button
                type="button"
                onClick={() => setBulkOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <ListPlus className="h-3.5 w-3.5" /> Add Multiple
              </button>
              <button
                type="button"
                onClick={insertDrawing}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <Pencil className="h-3.5 w-3.5 text-ink-blue" /> Draw
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <ImagePlus className="h-3.5 w-3.5 text-emerald-700" /> Image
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
              <div className="inline-flex items-center rounded-md border border-[var(--border-soft)] bg-white p-0.5">
                {(
                  [
                    { id: 'black', label: 'Black', shortcut: 'Alt+1', activeBg: 'bg-neutral-200 text-ink-black' },
                    { id: 'blue', label: 'Blue', shortcut: 'Alt+2', activeBg: 'bg-[#d6e6fa] text-ink-blue' },
                    { id: 'red', label: 'Red', shortcut: 'Alt+3', activeBg: 'bg-[#f9d6d5] text-red-900' },
                    { id: 'green', label: 'Green', shortcut: 'Alt+4', activeBg: 'bg-[#d4efd2] text-emerald-900' },
                  ] as { id: InkColor; label: string; shortcut: string; activeBg: string }[]
                ).map((pen) => (
                  <button
                    key={pen.id}
                    type="button"
                    onClick={() => setActiveInk(pen.id)}
                    title={`${pen.label} Pen (${pen.shortcut})`}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-ui text-xs font-medium transition-colors ${
                      activeInk === pen.id ? pen.activeBg : 'text-neutral-500 hover:bg-neutral-100'
                    }`}
                  >
                    <PenTool className="h-3 w-3" style={{ color: INK_HEX[pen.id] }} />
                    <span className="hidden sm:inline">{pen.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => setQuizOpen(true)}
            disabled={doc.items.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-medium text-ink-blue hover:bg-[#d6e6fa]/30 disabled:opacity-40"
          >
            <GraduationCap className="h-3.5 w-3.5" /> Quiz
          </button>

          <button
            type="button"
            onClick={toggleTestMode}
            className={`inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] px-2.5 py-1 font-ui text-xs font-medium transition-colors ${
              testMode ? 'bg-[#f9d6d5] text-red-900' : 'bg-white text-neutral-700'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" /> Test Mode
          </button>

          {allTags.length > 0 && (
            <select
              aria-label="Filter by tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="rounded-md border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-xs text-neutral-700"
            >
              <option value="ALL">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by completion"
            value={doneFilter}
            onChange={(e) => setDoneFilter(e.target.value as 'ALL' | 'TODO' | 'DONE')}
            className="rounded-md border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-xs text-neutral-700"
          >
            <option value="ALL">All ({doc.items.length})</option>
            <option value="TODO">Needs revision</option>
            <option value="DONE">Done</option>
          </select>
        </div>

        <div className="shrink-0 pt-1 font-ui text-xs whitespace-nowrap min-w-[64px] text-right">
          {readOnly ? (
            <span className="rounded bg-[#d6e6fa] px-2 py-0.5 font-medium text-ink-blue">
              View-only
            </span>
          ) : saveStatus === 'saving' || saveStatus === 'dirty' ? (
            <span className="text-neutral-500">Saving…</span>
          ) : saveStatus === 'saved' ? (
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          ) : saveStatus === 'conflict' ? (
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" /> Conflict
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
                Keep mine
              </button>
            </span>
          ) : saveStatus === 'error' ? (
            <button
              type="button"
              onClick={() => void reloadFromServer()}
              className="inline-flex items-center gap-1 text-red-700 hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Save failed · Retry
            </button>
          ) : null}
        </div>
        </div>
      </div>

      {/* Notebook Body */}
      <div
        style={{ minHeight: minFloatingBottom > 0 ? `${minFloatingBottom}px` : undefined }}
        className="relative flex-1 pl-14 pr-4 sm:pr-6 pt-6 pb-36 notebook-margin-bg"
      >
        <FloatingLayer
          items={doc.floating}
          readOnly={readOnly}
          onAdd={addFloatingItem}
          onUpdate={updateFloatingItem}
          onDelete={deleteFloatingItem}
          onBringForward={bringForward}
          onSendBackward={sendBackward}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-2 w-6 notebook-spiral-holes"
        />

        <div className="w-full mb-5 flex items-center justify-between border-b border-[var(--paper-line)] pb-1">
          <div className="flex items-center gap-2.5">
            <h1
              className="ink-text text-3xl sm:text-4xl font-bold"
              style={{ color: doc.headingColor ?? INK_HEX.blue }}
            >
              {topicName}
            </h1>
            {!readOnly && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setHeadingColorOpen((v) => !v)}
                  title="Change topic heading colour"
                  aria-label="Change topic heading colour"
                  className="h-4 w-4 rounded-full border border-black/25 shadow-sm transition-transform hover:scale-110"
                  style={{ backgroundColor: doc.headingColor ?? INK_HEX.blue }}
                />
                {headingColorOpen && (
                  <div className="absolute left-0 top-6 z-50">
                    <ColorPopover
                      value={doc.headingColor ?? INK_HEX.blue}
                      onChange={(hex) => setHeadingColor(hex)}
                      onClose={() => setHeadingColorOpen(false)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
          <span className="rounded bg-[#f9d6d5] px-2 py-0.5 font-ui text-[11px] font-bold uppercase text-red-900">
            PYQ Sheet
          </span>
        </div>

        <div className="w-full space-y-4">
          {filteredItems.length === 0 && (
            <p className="py-12 text-center font-ui text-sm text-neutral-500">
              No questions match this filter. Click &ldquo;+ Add Question&rdquo; to begin.
            </p>
          )}

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={filteredItems.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              {filteredItems.map((item, idx) => (
                <QAItemCard
                  key={item.id}
                  item={item}
                  index={idx}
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
      </div>

      {/* Add Multiple Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[var(--border-soft)] bg-[#fffdf8] p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-ui text-sm font-bold text-ink-black">
                Add Multiple Questions
              </h3>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              value={bulkTag}
              onChange={(e) => setBulkTag(e.target.value)}
              placeholder="Optional tag for all (e.g. PYQ 2024)"
              className="w-full rounded-md border border-[var(--border-soft)] px-3 py-1.5 font-ui text-xs"
            />
            <textarea
              rows={6}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder="Paste one question per line..."
              className="w-full rounded-md border border-[var(--border-soft)] p-3 font-ui text-xs focus:outline-none focus:ring-2 focus:ring-ink-blue/30"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded-md px-3 py-1.5 font-ui text-xs text-neutral-600 hover:bg-black/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  addMultipleItems(bulkText.split('\n'), bulkTag);
                  setBulkText('');
                  setBulkTag('');
                  setBulkOpen(false);
                }}
                className="rounded-md bg-[var(--cover-bg)] px-4 py-1.5 font-ui text-xs font-semibold text-white"
              >
                Add Questions
              </button>
            </div>
          </div>
        </div>
      )}
      {quizOpen && (
        <QuizModal items={doc.items} onToggleDone={toggleDone} onClose={() => setQuizOpen(false)} />
      )}
    </div>
  );
}
