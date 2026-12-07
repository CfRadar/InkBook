import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent as ReactDragEvent } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
  AlertTriangle,
  Check,
  Grid,
  ImagePlus,
  Pencil,
  PenTool,
  Plus,
  Redo2,
  RefreshCw,
  Star,
  Undo2,
} from 'lucide-react';
import { BLOCK_PALETTE, INK_HEX, type InkColor } from '../../types';
import { newId } from '../../lib/ids';
import { useUIStore } from '../../app/ui-store';
import { ColorPopover } from '../../components/ui/ColorPopover';
import { FloatingLayer } from '../images/FloatingLayer';
import { uploadImageFile } from '../images/upload-image';
import { BlockCard } from './BlockCard';
import { usePageStore } from './page-store';
import { usePageAutosave } from './use-page-autosave';

interface NotesPageViewProps {
  topicId: string;
  topicName: string;
  isSharedRoute?: boolean;
}

export function NotesPageView({ topicId, topicName, isSharedRoute = false }: NotesPageViewProps) {
  const { reloadFromServer, forceOverwrite } = usePageAutosave(topicId, isSharedRoute);

  const doc = usePageStore((s) => s.doc);
  const storeTopicId = usePageStore((s) => s.topicId);
  const docReadOnly = usePageStore((s) => s.readOnly);
  const studyLocked = useUIStore((s) => s.studyLocked);
  const readOnly = docReadOnly || studyLocked;
  const saveStatus = usePageStore((s) => s.saveStatus);
  const activeBlockId = usePageStore((s) => s.activeBlockId);
  const activeInk = usePageStore((s) => s.activeInk);
  const canUndo = usePageStore((s) => s.past.length > 0);
  const canRedo = usePageStore((s) => s.future.length > 0);

  const setActiveBlockId = usePageStore((s) => s.setActiveBlockId);
  const setActiveInk = usePageStore((s) => s.setActiveInk);
  const setPaper = usePageStore((s) => s.setPaper);
  const setHeadingColor = usePageStore((s) => s.setHeadingColor);
  const addBlock = usePageStore((s) => s.addBlock);
  const updateBlockContent = usePageStore((s) => s.updateBlockContent);
  const updateBlockColor = usePageStore((s) => s.updateBlockColor);
  const toggleBlockCollapse = usePageStore((s) => s.toggleBlockCollapse);
  const toggleBlockStar = usePageStore((s) => s.toggleBlockStar);
  const duplicateBlock = usePageStore((s) => s.duplicateBlock);
  const deleteBlock = usePageStore((s) => s.deleteBlock);
  const reorderBlocks = usePageStore((s) => s.reorderBlocks);
  const addFloatingItem = usePageStore((s) => s.addFloatingItem);
  const updateFloatingItem = usePageStore((s) => s.updateFloatingItem);
  const deleteFloatingItem = usePageStore((s) => s.deleteFloatingItem);
  const bringForward = usePageStore((s) => s.bringForward);
  const sendBackward = usePageStore((s) => s.sendBackward);
  const undo = usePageStore((s) => s.undo);
  const redo = usePageStore((s) => s.redo);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [headingColorOpen, setHeadingColorOpen] = useState(false);
  const [defaultBlockColor, setDefaultBlockColor] = useState<string>('#fff3b0');
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);
  const [autoFocusBlockId, setAutoFocusBlockId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const setActiveEditor = useUIStore((s) => s.setActiveEditor);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const paletteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!paletteOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setPaletteOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, [paletteOpen]);

  const createBlockAndFocus = useCallback(
    (color: string, afterId?: string | null) => {
      const id = addBlock(color, afterId);
      if (starredOnly) {
        toggleBlockStar(id);
      }
      setAutoFocusBlockId(id);
      return id;
    },
    [addBlock, starredOnly, toggleBlockStar],
  );

  const handleBlockFocus = useCallback(
    (id: string, ed?: import('@tiptap/react').Editor) => {
      setActiveBlockId(id);
      setAutoFocusBlockId((prev) => (prev === id ? null : prev));
      if (ed) setActiveEditor(ed);
    },
    [setActiveBlockId, setActiveEditor],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  // Keyboard shortcuts: Ctrl+Enter (new block), Alt+1/2 (black/blue ink), Ctrl+D (duplicate), Ctrl+Z/Y (undo/redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (readOnly) return;
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        createBlockAndFocus(defaultBlockColor, activeBlockId);
      } else if (e.altKey && e.key === '1') {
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
      } else if (e.ctrlKey && e.key.toLowerCase() === 'd' && activeBlockId) {
        e.preventDefault();
        duplicateBlock(activeBlockId);
      } else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'z') {
        // Only hijack undo when not actively inside a TipTap editor, or let TipTap handle text undo
        const target = e.target as HTMLElement | null;
        if (!target?.closest('.ProseMirror')) {
          e.preventDefault();
          undo();
        }
      } else if (e.ctrlKey && e.key.toLowerCase() === 'y') {
        const target = e.target as HTMLElement | null;
        if (!target?.closest('.ProseMirror')) {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readOnly, activeBlockId, defaultBlockColor, createBlockAndFocus, setActiveInk, duplicateBlock, undo, redo]);

  if (!doc || storeTopicId !== topicId) {
    return (
      <div className="h-full paper-plain flex items-center justify-center">
        <span className="ink-text text-2xl text-ink-blue">Opening page...</span>
      </div>
    );
  }

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (over && active.id !== over.id) {
      reorderBlocks(String(active.id), String(over.id));
    }
  };

  const handleImageFiles = async (files: FileList | File[]) => {
    if (readOnly) return;
    setUploadError(null);
    const maxZ = doc.floating.reduce((m, f) => Math.max(m, f.z), 1);
    let offset = 0;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const uploaded = await uploadImageFile(file);
        addFloatingItem({
          id: newId('img'),
          type: 'image',
          src: uploaded.url,
          x: 120 + offset * 24,
          y: 120 + offset * 24,
          w: 280,
          h: 200,
          z: maxZ + 1 + offset,
        });
        offset += 1;
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Image upload failed');
      }
    }
  };

  const handleDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.ProseMirror')) return;
    if (e.dataTransfer.files?.length) {
      e.preventDefault();
      void handleImageFiles(e.dataTransfer.files);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.ProseMirror')) return;
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      const hasImage = Array.from(items).some((f) => f.type.startsWith('image/'));
      if (hasImage) {
        e.preventDefault();
        void handleImageFiles(items);
      }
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

  const minFloatingBottom = doc.floating.reduce((m, f) => Math.max(m, f.y + f.h + 120), 0);

  const paperClass = `paper-${doc.paper ?? 'plain'}`;

  return (
    <div className={`min-h-full flex flex-col ${paperClass}`}>
      {/* Sticky Toolbar */}
      <div className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-[#fbf8f1]/95 backdrop-blur-sm px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {!readOnly && (
            <div ref={paletteRef} className="relative inline-flex items-center">
              <button
                type="button"
                onClick={() => {
                  createBlockAndFocus(defaultBlockColor, activeBlockId);
                  setPaletteOpen(false);
                }}
                title="Add new block (Ctrl+Enter)"
                className="inline-flex items-center gap-1.5 rounded-l-md border border-[var(--border-soft)] bg-white px-2.5 py-1 font-ui text-xs font-semibold text-ink-black shadow-sm hover:bg-neutral-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Block
              </button>
              <button
                type="button"
                onClick={() => setPaletteOpen((v) => !v)}
                title="Choose block colour"
                aria-label="Choose block colour"
                className="inline-flex items-center rounded-r-md border border-l-0 border-[var(--border-soft)] bg-white px-1.5 py-1.5 shadow-sm hover:bg-neutral-50"
              >
                <span
                  className="h-3 w-3 rounded-full border border-black/20"
                  style={{ backgroundColor: defaultBlockColor }}
                />
              </button>
              {paletteOpen && (
                <div className="absolute left-0 top-9 z-50 w-52 rounded-lg border border-[var(--border-soft)] bg-[#fffdf8] p-2.5 shadow-lg">
                  <p className="font-ui text-[11px] font-medium text-neutral-500 mb-2">
                    Pick block colour:
                  </p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {BLOCK_PALETTE.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        onClick={() => {
                          setDefaultBlockColor(swatch.hex);
                          createBlockAndFocus(swatch.hex, activeBlockId);
                          setPaletteOpen(false);
                        }}
                        className="h-6 w-6 rounded-full border border-black/15 transition-transform hover:scale-110"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setStarredOnly((v) => !v)}
            title="Show only starred important blocks"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-ui text-xs font-medium transition-colors ${
              starredOnly
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-[var(--border-soft)] bg-white text-neutral-600 hover:bg-neutral-50'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${starredOnly ? 'fill-amber-400 text-amber-500' : ''}`} />
            <span className="hidden sm:inline">Starred</span>
          </button>

          {!readOnly && (
            <select
              value={doc.paper ?? 'plain'}
              onChange={(e) =>
                setPaper(e.target.value as 'plain' | 'ruled' | 'grid' | 'dotted')
              }
              title="Paper style"
              aria-label="Paper style"
              className="rounded-md border border-[var(--border-soft)] bg-white px-2 py-1 font-ui text-xs text-neutral-700"
            >
              <option value="plain">Plain</option>
              <option value="ruled">Ruled</option>
              <option value="grid">Grid</option>
              <option value="dotted">Dotted</option>
            </select>
          )}

          {/* Ink Toggle (Black, Blue, Red, Green) */}
          {!readOnly && (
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
          )}

          {/* Undo / Redo */}
          {!readOnly && (
            <div className="inline-flex items-center gap-0.5">
              <button
                type="button"
                onClick={undo}
                disabled={!canUndo}
                title="Undo"
                aria-label="Undo"
                className="rounded p-1.5 text-neutral-600 hover:bg-black/5 disabled:opacity-30"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={!canRedo}
                title="Redo"
                aria-label="Redo"
                className="rounded p-1.5 text-neutral-600 hover:bg-black/5 disabled:opacity-30"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Floating Draw & Image */}
          {!readOnly && (
            <div className="inline-flex items-center gap-1">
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
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void handleImageFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => setSnapToGrid((v) => !v)}
                title="Snap floating items to grid"
                className={`rounded p-1.5 border border-[var(--border-soft)] ${
                  snapToGrid ? 'bg-[#d6e6fa] text-ink-blue' : 'bg-white text-neutral-500'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Save status */}
        <div className="flex items-center gap-2 font-ui text-xs">
          {studyLocked ? (
            <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
              Study Lock (Read-Only)
            </span>
          ) : readOnly ? (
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
            <div className="flex items-center gap-1.5 rounded bg-amber-100 px-2 py-0.5 text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Newer version available</span>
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
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void reloadFromServer()}
              className="inline-flex items-center gap-1 text-red-700 underline"
            >
              <RefreshCw className="h-3 w-3" /> Retry save
            </button>
          )}
        </div>
        </div>
      </div>

      {/* Notebook Page Body with spiral holes & red margin */}
      <div
        style={{ minHeight: minFloatingBottom > 0 ? `${minFloatingBottom}px` : undefined }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onPaste={handlePaste}
        className="relative flex-1 pl-14 pr-4 sm:pr-6 pt-6 pb-48 notebook-margin-bg"
      >
        <FloatingLayer
          items={doc.floating}
          readOnly={readOnly}
          snapToGrid={snapToGrid}
          onAdd={addFloatingItem}
          onUpdate={updateFloatingItem}
          onDelete={deleteFloatingItem}
          onBringForward={bringForward}
          onSendBackward={sendBackward}
        />

        {/* Spiral binding holes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-2 w-6 notebook-spiral-holes"
        />

        {/* Page Title */}
        {uploadError && (
          <div className="mb-3 flex items-center justify-between rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 font-ui text-xs text-red-800">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="ml-3 font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}
        <div className="w-full mb-5 flex items-center gap-2.5 border-b border-[var(--paper-line)] pb-1">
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

        {/* Blocks stack */}
        <div className="w-full space-y-3">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={doc.blocks.map((b) => b.id)}
              strategy={verticalListSortingStrategy}
            >
              {doc.blocks
                .filter((b) => !starredOnly || b.starred)
                .map((block) => (
                  <BlockCard
                    key={block.id}
                    block={block}
                    isActive={activeBlockId === block.id}
                    autoFocus={autoFocusBlockId === block.id}
                    activeInk={activeInk}
                    readOnly={readOnly}
                    onFocus={handleBlockFocus}
                    onChangeContent={updateBlockContent}
                    onChangeColor={updateBlockColor}
                    onToggleCollapse={toggleBlockCollapse}
                    onToggleStar={toggleBlockStar}
                    onDuplicate={duplicateBlock}
                    onDelete={deleteBlock}
                  />
                ))}
            </SortableContext>
          </DndContext>

          {!readOnly && (
            <div
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const last = doc.blocks[doc.blocks.length - 1];
                const isLastEmpty =
                  last &&
                  JSON.stringify(last.content) ===
                    JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] });
                if (isLastEmpty) {
                  setActiveBlockId(last.id);
                  setAutoFocusBlockId(last.id);
                } else {
                  createBlockAndFocus(defaultBlockColor, last?.id);
                }
              }}
              className="min-h-[120px] pt-4 cursor-text"
            >
              <p className="pointer-events-none font-ui text-xs text-neutral-400 select-none">
                Click here or press <kbd className="rounded bg-black/5 px-1">Ctrl+Enter</kbd> to add a new block
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
