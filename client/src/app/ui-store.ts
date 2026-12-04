import { create } from 'zustand';
import type { Editor } from '@tiptap/react';

interface FloatingVideo {
  embedUrl: string;
  title?: string;
}

interface UIState {
  studyLocked: boolean;
  toggleStudyLock: () => void;
  setStudyLocked: (locked: boolean) => void;
  floatingVideo: FloatingVideo | null;
  openFloatingVideo: (embedUrl: string, title?: string) => void;
  closeFloatingVideo: () => void;
  activeEditor: Editor | null;
  setActiveEditor: (editor: Editor | null) => void;
}

const STORAGE_KEY = 'inkbook_study_locked';

export const useUIStore = create<UIState>((set) => ({
  studyLocked: typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEY) === 'true',
  toggleStudyLock: () =>
    set((s) => {
      const next = !s.studyLocked;
      localStorage.setItem(STORAGE_KEY, String(next));
      return { studyLocked: next };
    }),
  setStudyLocked: (locked) => {
    localStorage.setItem(STORAGE_KEY, String(locked));
    set({ studyLocked: locked });
  },
  floatingVideo: null,
  openFloatingVideo: (embedUrl, title) => set({ floatingVideo: { embedUrl, title } }),
  closeFloatingVideo: () => set({ floatingVideo: null }),
  activeEditor: null,
  setActiveEditor: (activeEditor) => set({ activeEditor }),
}));
