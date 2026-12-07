import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  GripVertical,
  MoreVertical,
  Palette,
  Pencil,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import { ColorPopover } from '../../components/ui/ColorPopover';
import type { TopicType } from '../../types';

export interface LayerItemData {
  id: string;
  name: string;
  color: string;
  type?: TopicType;
  pinned?: boolean;
}

interface SortableTabRowProps {
  item: LayerItemData;
  isActive: boolean;
  readOnly?: boolean;
  onSelect: () => void;
  onHover?: () => void;
  onRename: (name: string) => void;
  onColorChange: (color: string) => void;
  onDelete: () => void;
  onDuplicate?: () => void;
  onTogglePin?: () => void;
  extraMenuItems?: (closeMenu: () => void) => ReactNode;
}

function SortableTabRow({
  item,
  isActive,
  readOnly,
  onSelect,
  onHover,
  onRename,
  onColorChange,
  onDelete,
  onDuplicate,
  onTogglePin,
  extraMenuItems,
}: SortableTabRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: readOnly,
  });

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(item.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const updatePos = () => {
      if (!menuBtnRef.current) return;
      const rect = menuBtnRef.current.getBoundingClientRect();
      setMenuPos({
        top: Math.min(rect.bottom + 4, window.innerHeight - 240),
        left: Math.max(8, Math.min(rect.right - 168, window.innerWidth - 180)),
      });
    };
    updatePos();
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!menuBtnRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown as unknown as EventListener);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown as unknown as EventListener);
      window.removeEventListener('scroll', updatePos, true);
    };
  }, [menuOpen]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== item.name) {
      onRename(trimmed);
    } else {
      setDraftName(item.name);
    }
    setEditing(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commitRename();
    if (e.key === 'Escape') {
      setDraftName(item.name);
      setEditing(false);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative flex items-center gap-1 rounded-r-lg border-l-4 px-2 py-1.5 text-left transition-all duration-200 ease-out cursor-pointer select-none ${
        isActive
          ? 'bg-[var(--tab-active)] shadow-sm font-semibold text-ink-black translate-x-0.5'
          : 'bg-[var(--tab-bg)]/70 hover:bg-[var(--tab-active)]/85 hover:translate-x-0.5 text-neutral-700'
      }`}
      onClick={() => {
        if (!editing) onSelect();
      }}
      onMouseEnter={() => onHover?.()}
    >
      {/* Colour tab stripe */}
      <span
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-sm"
        style={{ backgroundColor: item.color }}
      />

      {!readOnly && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="opacity-0 group-hover:opacity-60 hover:!opacity-100 cursor-grab text-neutral-400 shrink-0"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      )}

      <span
        className="h-2.5 w-2.5 rounded-full shrink-0 border border-black/15"
        style={{ backgroundColor: item.color }}
      />

      {editing ? (
        <input
          autoFocus
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          onBlur={commitRename}
          onKeyDown={handleKeyDown}
          onClick={(e) => e.stopPropagation()}
          className="flex-1 min-w-0 rounded border border-ink-blue/50 bg-white px-1.5 py-0.5 font-ui text-xs text-ink-black focus:outline-none"
        />
      ) : (
        <span className="flex-1 min-w-0 truncate font-ui text-xs leading-snug">{item.name}</span>
      )}

      {item.type === 'PYQ' && (
        <span className="shrink-0 rounded bg-[#f9d6d5] px-1 py-0.5 font-ui text-[9px] font-bold uppercase text-red-900">
          PYQ
        </span>
      )}

      {item.pinned && <Pin className="h-3 w-3 shrink-0 text-ink-blue" />}

      {!readOnly && !editing && (
        <div className="relative shrink-0">
          <button
            ref={menuBtnRef}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
              setColorOpen(false);
            }}
            className={`rounded p-0.5 hover:bg-black/10 transition-opacity ${
              menuOpen ? 'opacity-100 bg-black/10' : 'opacity-0 group-hover:opacity-80 hover:!opacity-100'
            }`}
            aria-label="Item actions"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>

          {menuOpen &&
            createPortal(
              <div
                ref={menuRef}
                style={{ top: menuPos.top, left: menuPos.left }}
                className="fixed z-[80] w-44 rounded-lg border border-[var(--border-soft)] bg-[#fffdf8] py-1 shadow-xl font-ui text-xs"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setDraftName(item.name);
                    setEditing(true);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-black/5 text-left"
                >
                  <Pencil className="h-3.5 w-3.5" /> Rename
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setColorOpen(true);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-black/5 text-left"
                >
                  <Palette className="h-3.5 w-3.5" /> Colour
                </button>
                {onTogglePin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onTogglePin();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-black/5 text-left"
                  >
                    <Pin className="h-3.5 w-3.5" /> {item.pinned ? 'Unpin' : 'Pin'}
                  </button>
                )}
                {onDuplicate && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDuplicate();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-black/5 text-left"
                  >
                    <Copy className="h-3.5 w-3.5" /> Duplicate
                  </button>
                )}
                {extraMenuItems?.(() => setMenuOpen(false))}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (window.confirm(`Delete "${item.name}"?`)) {
                      onDelete();
                    }
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-red-50 text-red-700 text-left"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>,
              document.body,
            )}

          {colorOpen &&
            createPortal(
              <div
                style={{ top: menuPos.top, left: menuPos.left }}
                className="fixed z-[85]"
                onClick={(e) => e.stopPropagation()}
              >
                <ColorPopover
                  value={item.color}
                  onChange={onColorChange}
                  onClose={() => setColorOpen(false)}
                />
              </div>,
              document.body,
            )}
        </div>
      )}
    </div>
  );
}

interface HierarchyLayerProps {
  title: string;
  items: LayerItemData[];
  selectedId?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onExpand?: () => void;
  onSelect: (id: string) => void;
  onHoverItem?: (id: string) => void;
  onCreate: (name: string, type?: TopicType) => void;
  onRename: (id: string, name: string) => void;
  onColorChange: (id: string, color: string) => void;
  onDelete: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onDuplicate?: (id: string) => void;
  onTogglePin?: (id: string, pinned: boolean) => void;
  extraMenuItems?: (item: LayerItemData, closeMenu: () => void) => ReactNode;
  allowTopicType?: boolean;
  readOnly?: boolean;
  emptyText?: string;
  layerIndex: number;
}

export function HierarchyLayer({
  title,
  items,
  selectedId,
  collapsed,
  onToggleCollapse,
  onExpand,
  onSelect,
  onHoverItem,
  onCreate,
  onRename,
  onColorChange,
  onDelete,
  onReorder,
  onDuplicate,
  onTogglePin,
  extraMenuItems,
  allowTopicType,
  readOnly,
  emptyText = 'None yet',
  layerIndex,
}: HierarchyLayerProps) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<TopicType>('NOTES');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = items.findIndex((i) => i.id === active.id);
    const newIdx = items.findIndex((i) => i.id === over.id);
    if (oldIdx !== -1 && newIdx !== -1) {
      const next = arrayMove(items, oldIdx, newIdx);
      onReorder(next.map((i) => i.id));
    }
  };

  const submitAdd = () => {
    const trimmed = newName.trim();
    if (trimmed) {
      onCreate(trimmed, allowTopicType ? newType : undefined);
      setNewName('');
      setAdding(false);
    }
  };

  const selectedItem = items.find((i) => i.id === selectedId);

  return (
    <div
      onMouseEnter={() => {
        if (collapsed) onExpand?.();
      }}
      style={{ zIndex: 10 - layerIndex }}
      className={`relative flex flex-col border-r border-[var(--border-soft)] overflow-hidden transition-[flex-grow,width,min-width,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        collapsed
          ? 'w-9 min-w-[2.25rem] flex-none bg-[var(--tab-bg)] hover:bg-[var(--tab-active)] cursor-pointer'
          : 'flex-1 min-w-[125px] bg-[#efe7d8]/85 shadow-[inset_-4px_0_8px_rgba(0,0,0,0.03)]'
      }`}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          title={`Open ${title}${selectedItem ? `: ${selectedItem.name}` : ''}`}
          className="w-full h-full flex flex-col items-center py-2.5 gap-2 transition-opacity duration-200"
        >
          <ChevronRight className="h-3.5 w-3.5 text-neutral-500 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
          {selectedItem && (
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0 transition-transform duration-200"
              style={{ backgroundColor: selectedItem.color }}
            />
          )}
          <span
            className="font-ui text-[10px] font-semibold uppercase tracking-wider text-neutral-600 truncate max-h-48"
            style={{ writingMode: 'vertical-rl' }}
          >
            {selectedItem ? `${title.slice(0, -1)}: ${selectedItem.name}` : title}
          </span>
        </button>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 animate-[inkFadeIn_220ms_ease-out]">
          {/* Layer Header */}
          <div className="flex items-center justify-between px-2.5 py-2 border-b border-[var(--border-soft)] bg-[#e7decb]/70">
            <span className="font-ui text-[11px] font-bold uppercase tracking-wider text-neutral-600 truncate">
              {title}
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              title={`Collapse ${title}`}
              className="rounded p-0.5 text-neutral-500 hover:bg-black/10 transition-colors"
              aria-label={`Collapse ${title}`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {items.length === 0 && !adding && (
          <p className="px-2 py-4 text-center font-ui text-[11px] text-neutral-400">{emptyText}</p>
        )}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            {items.map((item) => (
              <SortableTabRow
                key={item.id}
                item={item}
                isActive={item.id === selectedId}
                readOnly={readOnly}
                onSelect={() => onSelect(item.id)}
                onHover={onHoverItem ? () => onHoverItem(item.id) : undefined}
                onRename={(name) => onRename(item.id, name)}
                onColorChange={(color) => onColorChange(item.id, color)}
                onDelete={() => onDelete(item.id)}
                onDuplicate={onDuplicate ? () => onDuplicate(item.id) : undefined}
                onTogglePin={
                  onTogglePin ? () => onTogglePin(item.id, !item.pinned) : undefined
                }
                extraMenuItems={
                  extraMenuItems ? (closeMenu) => extraMenuItems(item, closeMenu) : undefined
                }
              />
            ))}
          </SortableContext>
        </DndContext>

        {adding && (
          <div className="rounded-md border border-ink-blue/40 bg-white p-1.5 shadow-sm space-y-1.5">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitAdd();
                if (e.key === 'Escape') {
                  setNewName('');
                  setAdding(false);
                }
              }}
              placeholder={`New ${title.slice(0, -1).toLowerCase()}...`}
              className="w-full font-ui text-xs text-ink-black focus:outline-none"
            />
            {allowTopicType && (
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setNewType('NOTES')}
                  className={`flex-1 rounded py-0.5 font-ui text-[10px] font-semibold ${
                    newType === 'NOTES'
                      ? 'bg-[#d6e6fa] text-ink-blue'
                      : 'bg-neutral-100 text-neutral-600'
                  }`}
                >
                  Notes
                </button>
                <button
                  type="button"
                  onClick={() => setNewType('PYQ')}
                  className={`flex-1 rounded py-0.5 font-ui text-[10px] font-semibold ${
                    newType === 'PYQ'
                      ? 'bg-[#f9d6d5] text-red-900'
                      : 'bg-neutral-100 text-neutral-600'
                  }`}
                >
                  PYQ
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom + Add */}
      {!readOnly && (
        <div className="p-1.5 border-t border-[var(--border-soft)]">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-full items-center justify-center gap-1 rounded-md py-1.5 font-ui text-xs font-medium text-neutral-700 hover:bg-white/70 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      )}
        </div>
      )}
    </div>
  );
}
