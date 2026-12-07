# InkBook — Comprehensive Bug Fixes, Performance & Feature Implementation Plan

This plan covers every issue and improvement identified in the full client + server audit, organized into 3 phases so each milestone builds and ships cleanly.

---

## Phase 1: Client & Server Bug Fixes + Daily UX Polish

### 1A. App Shell & Navigation (`client/src/app/NotebookShell.tsx`)
- **Shared route breadcrumbs:** Prefix Subject and Unit `<Link>`s with `/shared/${ownerId}` when `isSharedRoute` is true so breadcrumbs stay inside the shared notebook.
- **Sidebar resize persistence:** Track the latest dragged width in a `ref` inside `startResize` so `mouseup` persists the actual new `leftWidth`/`rightWidth` instead of the stale closure value.
- **PYQ FormattingBar:** Render `FormattingBar` for both `NOTES` and `PYQ` topics whenever `!isSharedRoute && !studyLocked`.

### 1B. Editor, Blocks & Floating Canvas
- **Decouple Q&A/PYQ ink from `usePageStore` (`ui-store.ts`, `PYQPageView.tsx`, `QAPanel.tsx`, `NotesPageView.tsx`):** Move `activeInk` for Q&A/PYQ or read/write ink without dirtying an unrelated `NOTES` document when on a `PYQ` route.
- **Portal `FormulaNodeView` modal (`FormulaExtension.tsx`):** Render the LaTeX edit modal via `createPortal(..., document.body)` so `@dnd-kit` transforms never trap it.
- **Floating layer polish (`FloatingLayer.tsx`):**
  - Clear `selectedId` on document `mousedown` outside floating items so the action bar disappears when clicking back into text blocks.
  - Use `object-contain` on floating images so aspect ratios aren't distorted when resizing without `Shift`.
- **Notes toolbar & filter polish (`NotesPageView.tsx`):**
  - Dismiss `paletteOpen` on outside `mousedown` and `Escape`.
  - When `starredOnly` is active and the user adds a block, auto-star the new block (`starred: true`) or show it immediately so it doesn't vanish on creation.
- **Upload error feedback (`upload-image.ts`, callers):** Catch upload failures and show a clear inline/toast error instead of unhandled promise rejections.

### 1C. Q&A, PYQ, Search & Trash
- **Save conflict/error banners (`QAPanel.tsx`, `PYQPageView.tsx`):** Add Reload / Keep mine / Retry banners matching `NotesPageView`.
- **Search keyboard nav & error state (`SearchModal.tsx`):** Add `ArrowUp`/`ArrowDown`/`Enter` result navigation and surface API errors cleanly.
- **Trash confirmation & Empty Trash (`TrashModal.tsx`):** Require confirmation before permanent delete and add an **Empty Trash** action.

### 1D. Server Data Integrity & Security (`server/src/`)
- **Scoped upload access (`routes/uploads.ts`):** Verify `Share` covers the topic/unit/subject referencing the upload (or allow owner) and ignore `hidden: true` shares instead of granting access to all owner uploads.
- **Reference-safe permanent delete (`services/hierarchy-service.ts`):** Collect image upload IDs from both `floating` and inline TipTap `blocks`/`qa.items`, and only delete an `Upload` document if no remaining `Page`/`QA` references it. Also clean up `Share` records for permanently deleted items.
- **Search accuracy (`routes/search.ts`, `lib/search-text.ts`):** Exclude trashed topics *before* applying `.limit(20)`, include `floating` captions/text in `searchText`, and optionally include non-hidden shared topics.
- **Clean HTTP error mapping (`middleware/error.ts`):** Map MongoDB `E11000` duplicate key to `409 Conflict` and `multer.MulterError` (`LIMIT_FILE_SIZE`) to `413 Payload Too Large`.

---

## Phase 2: Performance, Smoothness & Export Reliability

- **Sync all tree mutations to `localStorage` (`hierarchy-api.ts`):** Create a shared `updateTreeCache` helper used by `useCreate*`, `useUpdate*`, `useDelete*`, `useDuplicateTopic`, `useMove*`, and `useReorder*`.
- **Lazy-load heavy modals (`NotebookShell.tsx`):** `React.lazy` + `Suspense` for `PrintExportModal` (deferring `@tiptap/html` bundle).
- **Reliable `PrintExportModal.tsx`:** Include `floating` images and Excalidraw drawings in print output, flush dirty `usePageStore`/`useQAStore` edits before compiling, and await `<img>` decode/load before calling `window.print()`.
- **Zero-rerender `AuthPage` cursor effect (`AuthPage.tsx`):** Update CSS custom properties (`--mx`, `--my`) on a DOM ref instead of calling `setState` every animation frame.
- **Mobile/touch polish (`BlockCard.tsx`, `HierarchyLayer.tsx`):** Keep subtle action triggers accessible on touch screens (`@media (hover: none)` / touch-friendly visibility) and add `TouchSensor` to `DndContext`.
- **Server speedups (`routes/shared.ts`, `routes/uploads.ts`, `lib/db.ts`):** Batch `GET /shared/tree` queries instead of N+1 loops, parallelize pool lookups (`Promise.all`), and add `ETag` + `Cache-Control: private, max-age=86400` on `GET /uploads/:id`.

---

## Phase 3: High-Value Features

1. **Paper Styles & Night Mode (`NotesPageView.tsx`, `NotebookShell.tsx`, `styles/theme.css`):**
   - Paper style selector (`Plain`, `Ruled`, `Grid`, `Dotted`) wired to `setPaper`.
   - Warm dark-paper `[data-theme="night"]` CSS variables + Day/Night toggle in the header persisted to `UserSettings.theme`.
2. **Slash Commands (`/`) in Editor (`TipTapBlockEditor.tsx`):**
   - Typing `/` opens a floating command palette (`/formula`, `/draw`, `/table`, `/2col`, `/todo`, `/divider`, `/quote`, `/code`) for keyboard-first note-taking.
3. **Active-Recall Flashcard Quiz Mode (`QAPanel.tsx`, `PYQPageView.tsx`, `qa-store.ts`):**
   - Distraction-free single-card **Quiz Mode** modal/view (`Space` to reveal answer, `1` Needs Revision / `2` Mastered) + filter for unmastered items.
4. **Public Read-Only Share Links, Markdown Export & JSON Backup (`server/src/routes/shared.ts`, `PrintExportModal.tsx`, `ShareModal.tsx`):**
   - Token-based public read-only links (`/public/:token`) viewable without login.
   - 1-click **Download Markdown (`.md`)** in `PrintExportModal`.
   - Full account **Export Backup (`.json`)** endpoint + button.
5. **Topic-Linked Calendar Events & Version Snapshots (`CalendarModal.tsx`, `models/calendar-event.ts`, `models/snapshot.ts`, `routes/pages.ts`):**
   - Attach an optional `topicId` to calendar events to jump directly to the topic from the calendar.
   - Save manual/periodic **Version Snapshots** of a page and allow restoring earlier versions.
