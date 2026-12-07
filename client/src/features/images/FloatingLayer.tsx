import { Suspense, lazy, useEffect, useState } from 'react';
import { Rnd } from 'react-rnd';
import { ArrowDown, ArrowUp, Copy, Lock, Pencil, Trash2, Unlock } from 'lucide-react';
import type { FloatingDrawingItem, FloatingItem } from '../../types';
import { newId } from '../../lib/ids';

const ExcalidrawModal = lazy(() => import('../drawing/ExcalidrawModal'));

interface FloatingLayerProps {
  items: FloatingItem[];
  readOnly: boolean;
  snapToGrid?: boolean;
  onAdd: (item: FloatingItem) => void;
  onUpdate: (id: string, patch: Partial<FloatingItem>) => void;
  onDelete: (id: string) => void;
  onBringForward: (id: string) => void;
  onSendBackward: (id: string) => void;
}

export function FloatingLayer({
  items,
  readOnly,
  snapToGrid = false,
  onAdd,
  onUpdate,
  onDelete,
  onBringForward,
  onSendBackward,
}: FloatingLayerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shiftHeld, setShiftHeld] = useState(false);
  const [editingDrawing, setEditingDrawing] = useState<FloatingDrawingItem | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true);
      if (e.key === 'Delete' && selectedId && !readOnly) {
        const target = e.target as HTMLElement | null;
        if (!target?.closest('.ProseMirror') && target?.tagName !== 'INPUT' && target?.tagName !== 'TEXTAREA') {
          e.preventDefault();
          onDelete(selectedId);
          setSelectedId(null);
        }
      }
      if (e.key === 'Escape') {
        setSelectedId(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-floating-item="true"]')) {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [selectedId, readOnly, onDelete]);

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-20">
        {items.map((item) => {
          const isSelected = selectedId === item.id;
          const isLocked = readOnly || Boolean(item.locked);

          return (
            <Rnd
              key={item.id}
              size={{ width: item.w, height: item.h }}
              position={{ x: item.x, y: item.y }}
              style={{ zIndex: item.z }}
              disableDragging={isLocked}
              enableResizing={!isLocked}
              lockAspectRatio={shiftHeld}
              dragGrid={snapToGrid ? [16, 16] : [1, 1]}
              resizeGrid={snapToGrid ? [16, 16] : [1, 1]}
              minWidth={80}
              minHeight={60}
              onDragStart={(e) => {
                e.stopPropagation();
                setSelectedId(item.id);
              }}
              onDragStop={(_e, d) => {
                onUpdate(item.id, { x: Math.max(0, d.x), y: Math.max(0, d.y) });
              }}
              onResizeStop={(_e, _dir, ref, _delta, pos) => {
                onUpdate(item.id, {
                  w: ref.offsetWidth,
                  h: ref.offsetHeight,
                  x: Math.max(0, pos.x),
                  y: Math.max(0, pos.y),
                });
              }}
              className={`pointer-events-auto group rounded-lg transition-shadow ${
                isSelected
                  ? 'ring-2 ring-ink-blue shadow-lg'
                  : 'hover:ring-1 hover:ring-ink-blue/40'
              }`}
            >
              <div
                data-floating-item="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(item.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (!readOnly && item.type === 'drawing') {
                    setEditingDrawing(item);
                  }
                }}
                className="relative w-full h-full overflow-hidden rounded-lg"
              >
                {/* Floating Toolbar on selection */}
                {isSelected && !readOnly && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute -top-9 left-0 z-50 flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-[#fffdf8] px-1.5 py-1 shadow-md"
                  >
                    {item.type === 'drawing' && (
                      <button
                        type="button"
                        onClick={() => setEditingDrawing(item)}
                        title="Edit drawing"
                        className="rounded p-1 text-ink-blue hover:bg-black/5"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onBringForward(item.id)}
                      title="Bring forward"
                      className="rounded p-1 text-neutral-700 hover:bg-black/5"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendBackward(item.id)}
                      title="Send backward"
                      className="rounded p-1 text-neutral-700 hover:bg-black/5"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdate(item.id, { locked: !item.locked })}
                      title={item.locked ? 'Unlock' : 'Lock'}
                      className="rounded p-1 text-neutral-700 hover:bg-black/5"
                    >
                      {item.locked ? (
                        <Lock className="h-3.5 w-3.5 text-amber-700" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onAdd({
                          ...item,
                          id: newId(item.type === 'image' ? 'img' : 'drw'),
                          x: item.x + 24,
                          y: item.y + 24,
                          z: item.z + 1,
                        })
                      }
                      title="Duplicate"
                      className="rounded p-1 text-neutral-700 hover:bg-black/5"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(item.id);
                        setSelectedId(null);
                      }}
                      title="Delete (Del)"
                      className="rounded p-1 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {item.type === 'image' ? (
                  <img
                    src={item.src}
                    alt={item.caption ?? 'Uploaded note image'}
                    loading="lazy"
                    draggable={false}
                    className="w-full h-full object-contain select-none rounded-lg"
                  />
                ) : (
                  <div className="w-full h-full bg-transparent border border-dashed border-ink-blue/25 rounded-lg flex items-center justify-center p-1">
                    {item.svgPreview ? (
                      <div
                        className="w-full h-full pointer-events-none"
                        dangerouslySetInnerHTML={{ __html: item.svgPreview }}
                      />
                    ) : (
                      <span className="font-ui text-xs text-neutral-500">
                        {readOnly ? 'Empty drawing' : 'Double-click to draw'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </Rnd>
          );
        })}
      </div>

      {editingDrawing && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
              <div className="rounded-lg bg-white px-5 py-3 font-ui text-sm">
                Loading drawing canvas...
              </div>
            </div>
          }
        >
          <ExcalidrawModal
            initialScene={editingDrawing.scene}
            onClose={() => setEditingDrawing(null)}
            onSave={(scene, svgPreview) => {
              onUpdate(editingDrawing.id, { scene, svgPreview });
              setEditingDrawing(null);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
