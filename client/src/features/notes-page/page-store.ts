import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { arrayMove } from '@dnd-kit/sortable';
import type { Block, FloatingItem, InkColor, PageDoc, PaperStyle } from '../../types';
import { newId } from '../../lib/ids';
import { cloneSnapshot, PersistentTopicCache } from '../../lib/local-cache';

export type SaveStatus = 'saved' | 'saving' | 'dirty' | 'conflict' | 'error';

interface PageState {
  topicId: string | null;
  doc: PageDoc | null;
  version: number;
  readOnly: boolean;
  saveStatus: SaveStatus;
  activeBlockId: string | null;
  activeInk: InkColor;
  past: PageDoc[];
  future: PageDoc[];

  loadPage: (topicId: string, doc: PageDoc, version: number, readOnly: boolean) => void;
  hydrateFromCache: (topicId: string) => boolean;
  setActiveBlockId: (id: string | null) => void;
  setActiveInk: (ink: InkColor) => void;
  setPaper: (paper: PaperStyle) => void;
  setHeadingColor: (color: string) => void;

  addBlock: (color: string, afterBlockId?: string | null) => string;
  updateBlockContent: (id: string, content: Record<string, unknown>) => void;
  updateBlockColor: (id: string, color: string) => void;
  toggleBlockCollapse: (id: string) => void;
  toggleBlockStar: (id: string) => void;
  duplicateBlock: (id: string) => string | null;
  deleteBlock: (id: string) => void;
  reorderBlocks: (activeId: string, overId: string) => void;

  addFloatingItem: (item: FloatingItem) => void;
  updateFloatingItem: (id: string, patch: Partial<FloatingItem>) => void;
  deleteFloatingItem: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;

  undo: () => void;
  redo: () => void;

  setSaveStatus: (status: SaveStatus) => void;
  markSaved: (newVersion: number) => void;
}

const MAX_HISTORY = 40;

function pushHistory(state: PageState) {
  if (!state.doc) return;
  state.past.push(JSON.parse(JSON.stringify(state.doc)) as PageDoc);
  if (state.past.length > MAX_HISTORY) state.past.shift();
  state.future = [];
}

interface CachedPageEntry {
  doc: PageDoc;
  version: number;
  readOnly: boolean;
  activeBlockId: string | null;
}

const pageCache = new PersistentTopicCache<CachedPageEntry>('page', 35);

export function setCachedPage(
  topicId: string,
  doc: PageDoc,
  version: number,
  readOnly: boolean,
  activeBlockId?: string | null,
) {
  pageCache.set(topicId, {
    doc,
    version,
    readOnly,
    activeBlockId: activeBlockId ?? doc.blocks[0]?.id ?? null,
  });
}

export function getCachedPage(topicId: string): CachedPageEntry | undefined {
  return pageCache.get(topicId)?.value;
}

export function isPageCacheFresh(topicId: string): boolean {
  return pageCache.isFresh(topicId, 60_000);
}

export function invalidateCachedPage(topicId: string) {
  pageCache.delete(topicId);
}

export const usePageStore = create<PageState>()(
  immer((set, get) => ({
    topicId: null,
    doc: null,
    version: 1,
    readOnly: false,
    saveStatus: 'saved',
    activeBlockId: null,
    activeInk: 'black',
    past: [],
    future: [],

    loadPage: (topicId, doc, version, readOnly) =>
      set((state) => {
        if (state.topicId && state.doc) {
          setCachedPage(state.topicId, state.doc, state.version, state.readOnly, state.activeBlockId);
        }
        setCachedPage(topicId, doc, version, readOnly, doc.blocks[0]?.id ?? null);
        state.topicId = topicId;
        state.doc = doc;
        state.version = version;
        state.readOnly = readOnly;
        state.saveStatus = 'saved';
        state.activeInk = doc.ink ?? 'black';
        state.activeBlockId = doc.blocks[0]?.id ?? null;
        state.past = [];
        state.future = [];
      }),

    hydrateFromCache: (topicId) => {
      const cached = pageCache.get(topicId)?.value;
      if (!cached) return false;
      set((state) => {
        if (state.topicId && state.doc && state.topicId !== topicId) {
          setCachedPage(state.topicId, state.doc, state.version, state.readOnly, state.activeBlockId);
        }
        state.topicId = topicId;
        state.doc = cloneSnapshot(cached.doc);
        state.version = cached.version;
        state.readOnly = cached.readOnly;
        state.saveStatus = 'saved';
        state.activeInk = cached.doc.ink ?? 'black';
        state.activeBlockId = cached.activeBlockId ?? cached.doc.blocks[0]?.id ?? null;
        state.past = [];
        state.future = [];
      });
      return true;
    },

    setActiveBlockId: (id) =>
      set((state) => {
        state.activeBlockId = id;
      }),

    setActiveInk: (ink) =>
      set((state) => {
        state.activeInk = ink;
        if (state.doc && !state.readOnly) {
          state.doc.ink = ink;
          state.saveStatus = 'dirty';
        }
      }),

    setPaper: (paper) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        pushHistory(state);
        state.doc.paper = paper;
        state.saveStatus = 'dirty';
      }),

    setHeadingColor: (color) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        state.doc.headingColor = color;
        state.saveStatus = 'dirty';
      }),

    addBlock: (color, afterBlockId) => {
      const id = newId('blk');
      set((state) => {
        if (!state.doc || state.readOnly) return;
        pushHistory(state);
        const newBlock: Block = {
          id,
          color,
          ink: state.activeInk,
          content: { type: 'doc', content: [{ type: 'paragraph' }] },
        };
        if (afterBlockId) {
          const idx = state.doc.blocks.findIndex((b) => b.id === afterBlockId);
          if (idx !== -1) {
            state.doc.blocks.splice(idx + 1, 0, newBlock);
          } else {
            state.doc.blocks.push(newBlock);
          }
        } else {
          state.doc.blocks.push(newBlock);
        }
        state.activeBlockId = id;
        state.saveStatus = 'dirty';
      });
      return id;
    },

    updateBlockContent: (id, content) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const block = state.doc.blocks.find((b) => b.id === id);
        if (!block) return;
        block.content = content;
        state.saveStatus = 'dirty';
      }),

    updateBlockColor: (id, color) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const block = state.doc.blocks.find((b) => b.id === id);
        if (!block) return;
        pushHistory(state);
        block.color = color;
        state.saveStatus = 'dirty';
      }),

    toggleBlockCollapse: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const block = state.doc.blocks.find((b) => b.id === id);
        if (!block) return;
        block.collapsed = !block.collapsed;
        state.saveStatus = 'dirty';
      }),

    toggleBlockStar: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const block = state.doc.blocks.find((b) => b.id === id);
        if (!block) return;
        block.starred = !block.starred;
        state.saveStatus = 'dirty';
      }),

    duplicateBlock: (id) => {
      const doc = get().doc;
      if (!doc || get().readOnly) return null;
      const idx = doc.blocks.findIndex((b) => b.id === id);
      if (idx === -1) return null;
      const newBlockId = newId('blk');
      set((state) => {
        if (!state.doc) return;
        const source = state.doc.blocks[idx];
        if (!source) return;
        pushHistory(state);
        const copy: Block = {
          id: newBlockId,
          color: source.color,
          ink: source.ink,
          content: JSON.parse(JSON.stringify(source.content)) as Record<string, unknown>,
        };
        state.doc.blocks.splice(idx + 1, 0, copy);
        state.activeBlockId = newBlockId;
        state.saveStatus = 'dirty';
      });
      return newBlockId;
    },

    deleteBlock: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        pushHistory(state);
        state.doc.blocks = state.doc.blocks.filter((b) => b.id !== id);
        if (state.activeBlockId === id) {
          state.activeBlockId = state.doc.blocks[0]?.id ?? null;
        }
        state.saveStatus = 'dirty';
      }),

    reorderBlocks: (activeId, overId) =>
      set((state) => {
        if (!state.doc || state.readOnly || activeId === overId) return;
        const oldIdx = state.doc.blocks.findIndex((b) => b.id === activeId);
        const newIdx = state.doc.blocks.findIndex((b) => b.id === overId);
        if (oldIdx !== -1 && newIdx !== -1) {
          pushHistory(state);
          state.doc.blocks = arrayMove(state.doc.blocks, oldIdx, newIdx);
          state.saveStatus = 'dirty';
          if (state.topicId) {
            setCachedPage(state.topicId, state.doc, state.version, state.readOnly, state.activeBlockId);
          }
        }
      }),

    addFloatingItem: (item) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        pushHistory(state);
        state.doc.floating.push(item);
        state.saveStatus = 'dirty';
      }),

    updateFloatingItem: (id, patch) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const idx = state.doc.floating.findIndex((f) => f.id === id);
        if (idx === -1) return;
        pushHistory(state);
        state.doc.floating[idx] = { ...state.doc.floating[idx], ...patch } as FloatingItem;
        state.saveStatus = 'dirty';
      }),

    deleteFloatingItem: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        pushHistory(state);
        state.doc.floating = state.doc.floating.filter((f) => f.id !== id);
        state.saveStatus = 'dirty';
      }),

    bringForward: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.floating.find((f) => f.id === id);
        if (!item) return;
        const maxZ = state.doc.floating.reduce((m, f) => Math.max(m, f.z), 1);
        item.z = maxZ + 1;
        state.saveStatus = 'dirty';
      }),

    sendBackward: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.floating.find((f) => f.id === id);
        if (!item) return;
        item.z = Math.max(1, item.z - 1);
        state.saveStatus = 'dirty';
      }),

    undo: () =>
      set((state) => {
        if (!state.doc || state.readOnly || state.past.length === 0) return;
        const prev = state.past.pop()!;
        state.future.push(JSON.parse(JSON.stringify(state.doc)) as PageDoc);
        state.doc = prev;
        state.saveStatus = 'dirty';
      }),

    redo: () =>
      set((state) => {
        if (!state.doc || state.readOnly || state.future.length === 0) return;
        const next = state.future.pop()!;
        state.past.push(JSON.parse(JSON.stringify(state.doc)) as PageDoc);
        state.doc = next;
        state.saveStatus = 'dirty';
      }),

    setSaveStatus: (status) =>
      set((state) => {
        state.saveStatus = status;
      }),

    markSaved: (newVersion) =>
      set((state) => {
        state.version = newVersion;
        if (state.saveStatus === 'saving' || state.saveStatus === 'conflict') {
          state.saveStatus = 'saved';
        }
        if (state.topicId && state.doc) {
          setCachedPage(state.topicId, state.doc, newVersion, state.readOnly, state.activeBlockId);
        }
      }),
  })),
);
