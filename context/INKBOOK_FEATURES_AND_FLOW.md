# InkBook — Complete Feature Guide & Application Flow

This document describes every implemented feature in **InkBook**, how each module works internally, and the end-to-end user & data flow across the client, backend API, and databases.

---

## 1. System Architecture & Tech Stack

- **Frontend (`client/`):** React 18, TypeScript, Vite, Tailwind CSS, Zustand (`ui-store`, `page-store`, `qa-store`), TanStack React Query, TipTap rich-text editor, Excalidraw, KaTeX, `dnd-kit`, `react-rnd`, `lucide-react`.
- **Backend (`server/`):** Node.js, Express, TypeScript, Mongoose (MongoDB), JWT (`httpOnly` cookie), `bcrypt`, `multer` + `sharp` (WebP image compression), `zod` validation, `helmet`, `express-rate-limit`.
- **Deployment:**
  - **Frontend:** Vercel (`ink-book-server.vercel.app`) with [vercel.json](file:///d:/ALL_USER_DATA/Notes/vercel.json) proxying `/api/(.*)` to Render and rewriting `/(.*)` to `/index.html`.
  - **Backend:** Render Web Service (`inkbook-n536.onrender.com`).

### 3-Database MongoDB Waterfall Routing
Configured in [db.ts](file:///d:/ALL_USER_DATA/Notes/server/src/lib/db.ts) and [env.ts](file:///d:/ALL_USER_DATA/Notes/server/src/lib/env.ts):
1. **Primary DB (`MONGODB_URI`):** Users, Settings, Subjects, Units, Topics, Shares, Calendar Events.
2. **Content DB (`MONGODB_URI_2`, falls back to Primary):** Note Pages (`PageDoc`) and Q&A / PYQ documents (`QADoc`).
3. **Uploads DB (`MONGODB_URI_3`, falls back to DB #2 → Primary):** Compressed WebP image uploads (`Upload` binary documents).

---

## 2. Overall End-to-End Flow

```text
User visits app
   │
   ├─► Not authenticated ──► AuthPage (/login)
   │      └─► Sign In / Create Account ─► POST /api/auth/login or /register
   │             └─► Sets httpOnly JWT cookie ─► Redirects to /
   │
   └─► Authenticated ──► NotebookShell (3-Column Workspace)
          ├─► Fetches /api/tree (Subjects, Units, Topics) + /api/settings + /api/shared-with-me
          ├─► Left Sidebar: Hover/click layers (Subjects → Units → Topics)
          ├─► Top Global Formatting Bar: Controls whichever TipTap editor is focused
          ├─► Center Canvas: NotesPageView (NOTES topic) or PYQPageView (PYQ topic)
          └─► Right Panel: QAPanel (for NOTES topics, expandable to full center)
```

---

## 3. Feature-by-Feature Breakdown

### 3.1 Authentication & Security
- **Files:** [AuthPage.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/auth/AuthPage.tsx), [auth.ts](file:///d:/ALL_USER_DATA/Notes/server/src/routes/auth.ts), [auth middleware](file:///d:/ALL_USER_DATA/Notes/server/src/middleware/auth.ts)
- **How it works:**
  - Users register with a lowercase username (`3–20` chars) and password (`8+` chars, hashed with `bcrypt`).
  - Login sets an `httpOnly`, `SameSite=Lax` JWT cookie (`inkbook_token`) valid for 7 days.
  - Because Vercel proxies `/api/*` on the same origin, auth cookies remain first-party in production.
  - Auth UI features an animated warm paper background with floating pastel note motifs, a leather-bound notebook cover with peeking tabs, and a passcode visibility toggle.

### 3.2 3-Layer Hierarchy Sidebar (Subjects → Units → Topics)
- **Files:** [HierarchySidebar.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/hierarchy/HierarchySidebar.tsx), [HierarchyLayer.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/hierarchy/HierarchyLayer.tsx), [hierarchy-api.ts](file:///d:/ALL_USER_DATA/Notes/client/src/features/hierarchy/hierarchy-api.ts)
- **How it works:**
  - **Accordion + Hover-to-Expand:** Only one layer is expanded at a time while the other layers collapse into vertical index strips. Hovering over any collapsed vertical strip automatically expands it with a smooth `300ms` cubic-bezier animation.
  - **Instant Optimistic Updates:** Creating, renaming, recoloring, deleting, duplicating, pinning, and drag-reordering (`dnd-kit`) update the React Query `['tree']` cache immediately (`0ms` perceived latency) and reconcile with the server response.
  - **Topic Types:** Topics can be created as **Notes** (block page + side Q&A panel) or **PYQ** (dedicated Previous Year Questions sheet).
  - **Shared With Me:** Displays notebooks shared with the current user at the top of the sidebar.

### 3.3 Global Shared Formatting Bar
- **Files:** [FormattingBar.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/FormattingBar.tsx), [ui-store.ts](file:///d:/ALL_USER_DATA/Notes/client/src/app/ui-store.ts), [NotebookShell.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/app/NotebookShell.tsx)
- **How it works:**
  - Rendered once below the top header and bound to `useUIStore.activeEditor`.
  - Clicking anywhere in a Note block, Q&A question/answer, or PYQ question/answer automatically routes all formatting buttons to that active TipTap editor without stealing selection.
  - **Supported tools:** Headings (`H1`, `H2`, `H3`), Bold, Italic, Underline, Strikethrough, Highlight, Inline Code, Bullet List, Ordered List, Arrow List (`→`), Checkbox Task List, Blockquote, Code Block, Interactive Table Grid + Row/Col/Delete controls, LaTeX Formula modal (`$...$` inline & `$$...$$` block), YouTube Video modal, Horizontal Rule, and Clear Formatting.

### 3.4 Infinite Block-Based Notes Page
- **Files:** [NotesPageView.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/NotesPageView.tsx), [BlockCard.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/BlockCard.tsx), [TipTapBlockEditor.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/TipTapBlockEditor.tsx), [page-store.ts](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/page-store.ts)
- **How it works:**
  - **Pastel Color Blocks:** 9 pastel paper colors, collapsible, drag-and-drop reorderable, duplicable, and deletable.
  - **4 Ink Pens:** Black, Blue, Red, and Green (`Alt+1..4` shortcuts) applied directly to active text selection/cursor.
  - **Topic Heading Color:** Clickable color dot next to the topic title.
  - **Undo / Redo:** Local history stack in `page-store.ts` (`Ctrl+Z` / `Ctrl+Shift+Z` buttons).
  - **Paper Styling:** Clean blank paper with red left margin line and spiral notebook holes; handwriting font selector (`Kalam`, `Patrick Hand`, `Caveat`) saved in user settings.

### 3.5 KaTeX Math Formulas
- **Files:** [FormulaExtension.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/FormulaExtension.tsx)
- **How it works:**
  - Supports both `formulaInline` and centered `formulaBlock` TipTap nodes rendered live via `katex`.
  - Includes quick-insert symbol buttons (`\frac`, `\sqrt`, `\sum`, `\int`, Greek letters, etc.) and live preview inside the modal; clicking an existing formula re-opens it for editing.

### 3.6 Excalidraw Drawings, Images & Side-by-Side Media Rows
- **Files:** [MediaRowExtension.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/MediaRowExtension.tsx), [ExcalidrawModal.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/drawing/ExcalidrawModal.tsx), [FloatingLayer.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/images/FloatingLayer.tsx), [uploads.ts](file:///d:/ALL_USER_DATA/Notes/server/src/routes/uploads.ts)
- **How it works:**
  - **Images:** Paste (`Ctrl+V`), drag-and-drop, or click **Image** to upload. Images are compressed on the server with `sharp` into WebP (`max 1600px`) and stored in MongoDB (`Uploads` DB), returning `/api/uploads/:id`.
  - **Drawings:** Excalidraw modal exports both the editable JSON scene and an SVG preview.
  - **Side-by-Side `mediaRow`:** Images, drawings, and videos can sit inside a block with **Left**, **Stacked**, or **Right** alignment and **S (28%) / M (40%) / L (52%)** width paired alongside editable text.
  - **Free-Floating Canvas (`FloatingLayer`):** Items can also float freely over the page (`react-rnd`) with drag, resize, snap-to-grid, and z-order controls (bring forward / send backward).

### 3.7 YouTube Video Embeds & Floating Window
- **Files:** [youtube.ts](file:///d:/ALL_USER_DATA/Notes/client/src/lib/youtube.ts), [YouTubeFloatingPlayer.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/images/YouTubeFloatingPlayer.tsx)
- **How it works:**
  - **Paste/Type Link Detection:** Placing the cursor on any YouTube link (`watch?v=`, `youtu.be/`, `/shorts/`, `/live/`, `/embed/`, with timestamps) inside a note block pops up an inline pill with **Convert to Video** (replaces link with an inline `mediaRow` video) or **Float**.
  - **Formatting Bar Modal:** Also lets you paste a URL and insert inline or open directly in the floating player.
  - **Floating Player:** Draggable, resizable (`react-rnd`), minimizable window that stays open while you scroll or switch topics. Embedded videos also have a hover **Pop-out** button.

### 3.8 Right Q&A Panel & PYQ Sheet
- **Files:** [QAPanel.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/qa-panel/QAPanel.tsx), [PYQPageView.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/pyq/PYQPageView.tsx), [QAItemCard.tsx](file:///d:/ALL_USER_DATA/Notes/client/src/features/qa-panel/QAItemCard.tsx), [qa-store.ts](file:///d:/ALL_USER_DATA/Notes/client/src/features/qa-panel/qa-store.ts)
- **How it works:**
  - Both Questions and Answers use full `TipTapBlockEditor` instances (supporting formatting, formulas, tables, drawings, images, and videos).
  - **Test Mode:** Hides all answers behind a **Reveal Answer** button for active recall.
  - **PYQ Features:** Tag filtering (`All`, `Done`, `Pending`, custom tags like year/exam), bulk multi-question import, and expandable Q&A panel (`Maximize2` / `Minimize2`).

### 3.9 Autosave & Sync Flow
- **Files:** [use-page-autosave.ts](file:///d:/ALL_USER_DATA/Notes/client/src/features/notes-page/use-page-autosave.ts), [use-qa-autosave.ts](file:///d:/ALL_USER_DATA/Notes/client/src/features/qa-panel/use-qa-autosave.ts)
- **How it works:**
  - Keystrokes update TipTap locally and debounce `200ms` into Zustand (`dirty = true`).
  - Autosave waits `800ms` after the last change, then sends `PUT /api/pages/:topicId` or `PUT /api/qa/:topicId`.
  - Status indicator shows `Saving…` → `Saved` (fixed-width/non-shifting header layout) and offers a **Retry save** button on network failure.
  - `navigator.sendBeacon` flushes pending edits if the tab is closed before the debounce fires.

### 3.10 Study Utilities, Sharing & Export
- **Study Lock (`Lock` / `Unlock`):** Disables all editing tools and hides the formatting bar to prevent accidental taps while reading on desktop or mobile.
- **Study Timer (`StudyTimer.tsx`):** Floating/header Pomodoro & stopwatch timer.
- **Calendar & Schedule (`CalendarModal.tsx`):** Monthly study calendar with custom color-coded events persisted in MongoDB.
- **Global Search (`Ctrl+K`, `SearchModal.tsx`):** Full-text search across topic names, note blocks, and Q&A items.
- **View-Only Sharing (`ShareModal.tsx`):** Share a Subject, Unit, or Topic with another InkBook user by username (read-only access enforced by backend middleware).
- **Trash & Restore (`TrashModal.tsx`):** Soft-delete recovery for Subjects, Units, and Topics.
- **PDF / Print Export (`PrintExportModal.tsx`):** Export a single Topic, entire Unit, or entire Subject/Book with clean rendering for text, tables, KaTeX formulas, drawings, images, and YouTube links.
- **Mobile Responsive UI:** Slide-over drawers for Left Hierarchy and Right Q&A on screens `< 768px`, and horizontally scrollable compact top header actions.
