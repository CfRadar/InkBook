import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { arrayMove } from '@dnd-kit/sortable';
import type { FloatingItem, QADoc, QAItem } from '../../types';
import { newId } from '../../lib/ids';
import { cloneSnapshot, PersistentTopicCache } from '../../lib/local-cache';
import type { SaveStatus } from '../notes-page/page-store';

interface QAState {
  topicId: string | null;
  doc: QADoc | null;
  version: number;
  readOnly: boolean;
  saveStatus: SaveStatus;
  testMode: boolean;
  revealedIds: Record<string, boolean>;

  loadQA: (topicId: string, doc: QADoc, version: number, readOnly: boolean) => void;
  hydrateFromCache: (topicId: string) => boolean;
  setHeadingColor: (color: string) => void;
  toggleTestMode: () => void;
  revealAnswer: (id: string) => void;

  addItem: (tag?: string) => string;
  addMultipleItems: (questions: string[], tag?: string) => void;
  updateQuestionContent: (id: string, content: Record<string, unknown>) => void;
  updateAnswerContent: (id: string, content: Record<string, unknown>) => void;
  updateQuestionColor: (id: string, color: string) => void;
  updateAnswerColor: (id: string, color: string) => void;
  toggleAnswerCollapse: (id: string) => void;
  updateTag: (id: string, tag: string) => void;
  toggleDone: (id: string) => void;
  deleteItem: (id: string) => void;
  reorderItems: (activeId: string, overId: string) => void;

  addFloatingItem: (item: FloatingItem) => void;
  updateFloatingItem: (id: string, patch: Partial<FloatingItem>) => void;
  deleteFloatingItem: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;

  setSaveStatus: (status: SaveStatus) => void;
  markSaved: (newVersion: number) => void;
}

const emptyTipTapDoc = (text = '') => ({
  type: 'doc',
  content: text ? [{ type: 'paragraph', content: [{ type: 'text', text }] }] : [{ type: 'paragraph' }],
});

interface CachedQAEntry {
  doc: QADoc;
  version: number;
  readOnly: boolean;
}

const qaCache = new PersistentTopicCache<CachedQAEntry>('qa', 35);

export function setCachedQA(topicId: string, doc: QADoc, version: number, readOnly: boolean) {
  qaCache.set(topicId, { doc, version, readOnly });
}

export function getCachedQA(topicId: string): CachedQAEntry | undefined {
  return qaCache.get(topicId)?.value;
}

export function isQACacheFresh(topicId: string): boolean {
  return qaCache.isFresh(topicId, 60_000);
}

export const useQAStore = create<QAState>()(
  immer((set) => ({
    topicId: null,
    doc: null,
    version: 1,
    readOnly: false,
    saveStatus: 'saved',
    testMode: false,
    revealedIds: {},

    loadQA: (topicId, doc, version, readOnly) =>
      set((state) => {
        if (state.topicId && state.doc) {
          setCachedQA(state.topicId, state.doc, state.version, state.readOnly);
        }
        setCachedQA(topicId, doc, version, readOnly);
        state.topicId = topicId;
        state.doc = doc;
        state.version = version;
        state.readOnly = readOnly;
        state.saveStatus = 'saved';
        state.revealedIds = {};
      }),

    hydrateFromCache: (topicId) => {
      const cached = qaCache.get(topicId)?.value;
      if (!cached) return false;
      set((state) => {
        if (state.topicId && state.doc && state.topicId !== topicId) {
          setCachedQA(state.topicId, state.doc, state.version, state.readOnly);
        }
        state.topicId = topicId;
        state.doc = cloneSnapshot(cached.doc);
        state.version = cached.version;
        state.readOnly = cached.readOnly;
        state.saveStatus = 'saved';
        state.revealedIds = {};
      });
      return true;
    },

    setHeadingColor: (color) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        state.doc.headingColor = color;
        state.saveStatus = 'dirty';
      }),

    toggleTestMode: () =>
      set((state) => {
        state.testMode = !state.testMode;
        state.revealedIds = {};
      }),

    revealAnswer: (id) =>
      set((state) => {
        state.revealedIds[id] = true;
      }),

    addItem: (tag) => {
      const id = newId('qa');
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item: QAItem = {
          id,
          question: { color: '#f9d6d5', content: emptyTipTapDoc() },
          answer: { color: '#d4efd2', content: emptyTipTapDoc(), collapsed: false },
          tag: tag || undefined,
          done: false,
        };
        state.doc.items.push(item);
        state.saveStatus = 'dirty';
      });
      return id;
    },

    addMultipleItems: (questions, tag) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        for (const q of questions) {
          const trimmed = q.trim();
          if (!trimmed) continue;
          state.doc.items.push({
            id: newId('qa'),
            question: { color: '#f9d6d5', content: emptyTipTapDoc(trimmed) },
            answer: { color: '#d4efd2', content: emptyTipTapDoc(), collapsed: false },
            tag: tag || undefined,
            done: false,
          });
        }
        state.saveStatus = 'dirty';
      }),

    updateQuestionContent: (id, content) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.question.content = content;
        state.saveStatus = 'dirty';
      }),

    updateAnswerContent: (id, content) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.answer.content = content;
        state.saveStatus = 'dirty';
      }),

    updateQuestionColor: (id, color) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.question.color = color;
        state.saveStatus = 'dirty';
      }),

    updateAnswerColor: (id, color) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.answer.color = color;
        state.saveStatus = 'dirty';
      }),

    toggleAnswerCollapse: (id) =>
      set((state) => {
        if (!state.doc) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.answer.collapsed = !item.answer.collapsed;
        if (!state.readOnly) state.saveStatus = 'dirty';
      }),

    updateTag: (id, tag) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.tag = tag.trim() || undefined;
        state.saveStatus = 'dirty';
      }),

    toggleDone: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const item = state.doc.items.find((i) => i.id === id);
        if (!item) return;
        item.done = !item.done;
        state.saveStatus = 'dirty';
      }),

    deleteItem: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        state.doc.items = state.doc.items.filter((i) => i.id !== id);
        state.saveStatus = 'dirty';
      }),

    reorderItems: (activeId, overId) =>
      set((state) => {
        if (!state.doc || state.readOnly || activeId === overId) return;
        const oldIdx = state.doc.items.findIndex((i) => i.id === activeId);
        const newIdx = state.doc.items.findIndex((i) => i.id === overId);
        if (oldIdx !== -1 && newIdx !== -1) {
          state.doc.items = arrayMove(state.doc.items, oldIdx, newIdx);
          state.saveStatus = 'dirty';
        }
      }),

    addFloatingItem: (item) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        state.doc.floating.push(item);
        state.saveStatus = 'dirty';
      }),

    updateFloatingItem: (id, patch) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
        const idx = state.doc.floating.findIndex((f) => f.id === id);
        if (idx === -1) return;
        state.doc.floating[idx] = { ...state.doc.floating[idx], ...patch } as FloatingItem;
        state.saveStatus = 'dirty';
      }),

    deleteFloatingItem: (id) =>
      set((state) => {
        if (!state.doc || state.readOnly) return;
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
          setCachedQA(state.topicId, state.doc, newVersion, state.readOnly);
        }
      }),
  })),
);
