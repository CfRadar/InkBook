# InkBook

**InkBook** is a full-stack, paper-notebook-style notes and exam-prep web application designed to feel like writing in a real physical notebook — with pastel sticky-note blocks, fountain-pen ink colors, spiral binding, red margin lines, embedded Excalidraw sketches, KaTeX math formulas, Q&A / PYQ flashcards, live-synced sharing, and a warm low-glare Night Mode.

---

## Table of Contents
1. [Core Features](#core-features)
2. [Keyboard Shortcuts](#keyboard-shortcuts)
3. [Architecture & Folder Structure](#architecture--folder-structure)
4. [How Data, Caching & Live Sync Work](#how-data-caching--live-sync-work)
5. [Tech Stack](#tech-stack)
6. [Prerequisites & Local Setup](#prerequisites--local-setup)
7. [Environment Variables](#environment-variables)
8. [Available Scripts](#available-scripts)
9. [API Overview](#api-overview)
10. [Client Routes](#client-routes)
11. [Deployment (Vercel + Render)](#deployment-vercel--render)

---

## Core Features

### 1. 3-Layer Stacked Notebook Hierarchy
- **Subject (Book) → Unit (Chapter) → Topic (`NOTES` or `PYQ`)** in a collapsible stacked-index left sidebar.
- **Inline Actions:** Add, rename, change tab color, pin, duplicate (including full Page, Q&A, and referenced images), soft-delete to Trash, and drag-and-drop reorder (`@dnd-kit`).
- **Cross-Layer Promote & Move:** Promote a Topic into a Unit, promote a Unit into a Subject, or move Topics/Units between parents from the `⋮` action menu.
- **Quick-Write Entry:** Start writing directly from a Subject or Unit screen with **Write Notes in this Subject / Unit** without manually creating all 3 layers first.
- **Hover Prefetching:** Hovering over any topic tab prefetches both its Notes page and Q&A data in the background.

### 2. Block-Based Rich Notes Editor (`NOTES` Topics)
- **Pastel Note Blocks:** Infinite stack of drag-reorderable, color-customizable blocks (9-color `BLOCK_PALETTE`), collapse/expand with automatic **first-line preview** when collapsed, duplicate (`Ctrl+D`), and **Star / Important** toggling with a **Starred** filter chip.
- **4 Ink Pens:** Switch between **Black**, **Blue**, **Red**, and **Green** ink (`Alt+1`..`Alt+4`); ink color persists smoothly across table cells and paragraphs.
- **Rich TipTap Formatting:**
  - Headings (`H1`–`H3`), Bold, Italic, Underline, Strikethrough, Highlight, Code & Code Blocks, Blockquote.
  - Bullet lists, Numbered lists, **Arrow lists (`→`)**, Checklists (`TaskList`), and `Tab` / `Shift-Tab` indentation.
  - **2-Column Side-by-Side Layout (`2 Cols`):** Split text/notes into two responsive columns inside any block.
  - **Tables:** Visual grid picker + custom row/column table builder.
  - **KaTeX Formulas:** Inline and block LaTeX equations with a quick-symbol palette and live preview.
  - **Tapered Pen-Stroke Dividers:** Horizontal rules styled to sit centered in the line and taper thin → thick → thin.
  - **YouTube Integration:** Paste a YouTube link to convert it into an inline side-by-side video card or pop it out into a draggable Picture-in-Picture floating player.
- **Slash Commands (`/`):** Type `/table`, `/2col`, `/formula`, `/draw`, `/todo`, `/divider`, `/quote`, or `/code` anywhere in a block for keyboard-first formatting.

### 3. Whole-Unit Study View
- Click **Study Unit** in the top bar (or **Study Whole Unit** on any Unit landing screen) to read an entire Unit's topics on **one continuous scrollable study page** — complete with a sticky topic quick-jump bar, **Starred** filter, **Q&A** toggle, and 1-click **Edit** links per topic.

### 4. Topic Q&A Panel & PYQ Mode
- **Right-Side Q&A Panel:** Always available beside your Notes (and expandable to full width), featuring color-customizable Question and Answer cards, collapsible answers, tags, completion checkboxes, and **Test Mode** (hide answers until clicked).
- **PYQ (Previous Year Questions) Topics:** Dedicated full-page Q&A layout with tag filtering, completion filtering (`All` / `Needs revision` / `Done`), and bulk multi-line question import.
- **Active-Recall Quiz Mode:** Launch **Quiz** from Q&A or PYQ for a distraction-free single-card flashcard session (`Space` to reveal, `1` for *Needs Revision*, `2` for *Mastered*).

### 5. Floating Canvas & Excalidraw Diagrams
- **Inline & Floating Excalidraw:** Insert hand-drawn diagrams directly inside a block (`mediaRow` side-by-side with text) or freely anywhere on the canvas (`FloatingLayer`) with transparent background and crisp SVG previews.
- **Floating Images:** Paste, drag-and-drop, or upload PNG/JPEG/WebP/GIF images (automatically compressed/stored via Sharp + MongoDB) with free drag, resize (`Shift` to lock aspect ratio), z-order (`Bring Forward` / `Send Backward`), lock, and optional 16px snap-to-grid.

### 6. Sharing & Live Sync
- **Granular View-Only Sharing:** Share your entire notebook, a Subject, a Unit, or a single Topic by username, with the ability to hide or revoke shares at any time.
- **Live Sync:** Shared viewers automatically poll lightweight `?sinceVersion=` checks every 2.5 seconds while the tab is visible and update seamlessly as the owner edits — no manual refreshing needed.

### 7. Themes, Paper Styles & Productivity Tools
- **Day & Night Mode:** Toggle between warm cream Day paper and a WCAG AA/AAA **Warm Paper & Charcoal** Night Mode (`#1A1816` canvas, desaturated dark cards, and low-glare luminous night inks) while keeping Day colors intact in the database.
- **4 Paper Styles:** Switch any Notes page between **Plain**, **Ruled**, **Grid**, and **Dotted** paper, plus 3 self-hosted handwriting fonts (**Kalam**, **Patrick Hand**, **Caveat**).
- **Study Timer:** Header Pomodoro / Countdown / Stopwatch timer with Web Audio chime.
- **Topic-Linked Study Calendar:** Monthly calendar for exams and deadlines; optionally link events to a specific topic to jump straight to it in 1 click.
- **Global Search (`Ctrl+K`):** Keyboard-navigable (`ArrowUp`/`ArrowDown`/`Enter`) search across topic titles, notes blocks, floating image captions, and Q&A items.
- **Export & Print:** Export any Topic, Unit, or entire Book as a **Coloured PDF** (including blocks, Q&A, and floating images/drawings) or **Markdown (`.md`)**.
- **Study Lock & Trash:** Lock editing to prevent accidental taps while revising, and restore or permanently delete items from Trash.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Enter` | Create and focus a new note block |
| `Ctrl + D` | Duplicate the active block |
| `Alt + 1` / `2` / `3` / `4` | Switch ink pen (Black / Blue / Red / Green) |
| `Tab` / `Shift + Tab` | Indent / unindent text (or navigate table cells / list items) |
| `/` (inside editor) | Open Slash Command menu |
| `Ctrl + K` | Open Global Search |
| `Ctrl + \` | Toggle Left Hierarchy Sidebar |
| `Ctrl + Shift + \` | Toggle Right Q&A Panel |
| `Space` / `1` / `2` (Quiz Mode) | Reveal answer / Needs Revision / Mastered |
| `?` | Open Keyboard Shortcuts modal |

---

## Architecture & Folder Structure

```text
Notes/
├── client/                         # React + Vite + TypeScript frontend
│   └── src/
│       ├── app/                    # App router, QueryClient, NotebookShell, ui-store
│       ├── components/ui/          # ColorPopover, ShortcutsModal
│       ├── features/
│       │   ├── auth/               # AuthPage (cursor-reactive notebook cover), auth-api, ProtectedRoute
│       │   ├── calendar/           # CalendarModal with topic links
│       │   ├── drawing/            # Lazy-loaded ExcalidrawModal
│       │   ├── hierarchy/          # HierarchySidebar, HierarchyLayer, hierarchy-api
│       │   ├── images/             # FloatingLayer, YouTubeFloatingPlayer, upload-image
│       │   ├── notes-page/         # NotesPageView, UnitStudyView, BlockCard, TipTapBlockEditor,
│       │   │                       # FormattingBar, TipTap extensions, page-store, use-page-autosave
│       │   ├── pyq/                # PYQPageView
│       │   ├── qa-panel/           # QAPanel, QAItemCard, QuizModal, qa-store, use-qa-autosave
│       │   ├── search/             # SearchModal
│       │   ├── sharing/            # ShareModal, TrashModal, PrintExportModal, sharing-api
│       │   └── timer/              # StudyTimer (portaled countdown/stopwatch)
│       ├── lib/                    # api.ts, local-cache.ts, ids.ts, youtube.ts
│       ├── styles/                 # fonts.css, theme.css (Day & Night tokens, paper styles)
│       └── types/                  # Shared TypeScript interfaces & color palettes
│
├── server/                         # Node.js + Express + Mongoose backend
│   └── src/
│       ├── lib/                    # env.ts, db.ts (multi-DB spillover pool), errors.ts, search-text.ts
│       ├── middleware/             # auth.ts (JWT cookie), access.ts (read/write ACL), error.ts
│       ├── models/                 # User, Settings, Subject, Unit, Topic, Page, QA, Upload, Share, CalendarEvent
│       ├── routes/                 # REST endpoints for auth, tree, hierarchy, pages, qa, uploads, shares, search, trash, calendar, settings
│       └── services/               # hierarchy-service.ts (cascade soft-delete & reference-safe hard-delete)
│
├── context/                        # Project design & implementation docs
├── vercel.json                     # Vite SPA config + /api rewrite to Render backend
└── package.json                    # npm workspaces root
```

---

## How Data, Caching & Live Sync Work

1. **Optimistic Local-First Cache (`client/src/lib/local-cache.ts`):**
   - `PersistentTopicCache` keeps an in-memory `Map` for 0ms reads mirrored to `localStorage` (with a 35-topic LRU per namespace and automatic quota eviction).
   - Switching back to a topic loaded within the last 60 seconds renders immediately with zero network requests; React Query also syncs `tree` and `settings` to `localStorage` via `queryClient.getQueryCache().subscribe`.
   - Switching away from a topic with unsaved edits flushes a `keepalive: true` `PUT` and updates the local cache with the server's new `version`.
2. **Optimistic Concurrency (`version` + `409` Conflict Recovery):**
   - Every `Page` and `QA` document stores an incrementing `version`. Autosave (~800ms debounce) sends `baseVersion`. If another tab/session modified the document, the server returns `409 VERSION_CONFLICT` and the UI offers **Reload** or **Keep mine**.
3. **Multi-Database MongoDB Spillover Pool (`server/src/lib/db.ts`):**
   - Supports up to 3 MongoDB URIs (`MONGODB_URI`, `MONGODB_URI_2`, `MONGODB_URI_3`) with automatic spillover when `DB_MAX_MB` is reached, while keeping auth, hierarchy, and shares on the primary database.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 7, Tailwind CSS, Zustand + Immer, TanStack React Query v5, TipTap (`@tiptap/react`, `@tiptap/html`), Excalidraw, KaTeX, `@dnd-kit`, `react-rnd`, `lucide-react`.
- **Backend:** Node.js 20+, Express, TypeScript, Mongoose (MongoDB), Zod, `bcrypt`, `jsonwebtoken` (`httpOnly` cookies), `multer`, `sharp`, `helmet`, `cors`.

---

## Prerequisites & Local Setup

- **Node.js** 20+
- **MongoDB** (local `mongodb://127.0.0.1:27017/inkbook` or MongoDB Atlas)

```bash
# 1. Install dependencies across both workspaces
npm install

# 2. Configure environment variables
cp server/.env.example server/.env
# Edit server/.env and set MONGODB_URI and JWT_SECRET (min 16 chars)

# 3. Start both client and server in development mode
npm run dev
```

- **Frontend:** `http://localhost:5173` (Vite proxies `/api` to the backend)
- **Backend:** `http://localhost:4000`

---

## Environment Variables (`server/.env`)

| Variable | Description | Default |
|---|---|---|
| `PORT` | Express server port | `4000` |
| `MONGODB_URI` | Primary MongoDB URI (auth, settings, hierarchy, shares, calendar) | `mongodb://127.0.0.1:27017/inkbook` |
| `MONGODB_URI_2` | Optional secondary MongoDB URI (pages & Q&A) | — |
| `MONGODB_URI_3` | Optional tertiary MongoDB URI (uploads) | — |
| `JWT_SECRET` | Secret key for signing JWT `httpOnly` auth cookies (min 16 chars) | *(required)* |
| `CLIENT_ORIGIN` | Allowed CORS origin | `http://localhost:5173` |
| `NODE_ENV` | `development` \| `production` \| `test` | `development` |

---

## Available Scripts

Run from the repository root:

| Command | Description |
|---|---|
| `npm run dev` | Run `server` and `client` concurrently in watch mode |
| `npm run build` | Compile `server` TypeScript and build `client` production Vite bundle |
| `npm run typecheck` | Run `tsc --noEmit` across both `server` and `client` |
| `npm run lint` | Run ESLint across the monorepo |
| `npm run format` | Format code with Prettier |

---

## API Overview

All API routes are mounted under `/api`:

| Prefix | Purpose |
|---|---|
| `/api/health` | Health and MongoDB pool status |
| `/api/auth` | Register, login, logout, current user (`me`) |
| `/api/tree` | Fetch full active hierarchy (`subjects`, `units`, `topics`) |
| `/api/subjects` | Create, update, soft-delete, reorder subjects; create units |
| `/api/units` | Update, soft-delete, reorder, move/promote units; create topics |
| `/api/topics` | Update, soft-delete, duplicate, reorder, move/promote topics |
| `/api/topics/:id/page` | `GET` / `PUT` Notes page JSON + version check |
| `/api/topics/:id/qa` | `GET` / `PUT` Q&A / PYQ document + version check |
| `/api/uploads` | `POST` image upload (Sharp) and scoped `GET` with `ETag` caching |
| `/api/shares` | Create, list, hide/unhide, and revoke shares |
| `/api/shared` | Shared tree (`GET /tree`) and live-sync `GET /topics/:id/page` & `/qa` (`?sinceVersion=`) |
| `/api/search` | Full-text regex search across active topics, notes, captions, and Q&A |
| `/api/trash` | List, restore, and permanently delete trashed items |
| `/api/calendar` | CRUD for study calendar events with optional `topicId` link |
| `/api/settings` | `GET` / `PATCH` user preferences (`theme`, `fontFamily`, `sidebarWidths`, `lastTopicId`) |

---

## Client Routes

- `/login` — Animated cursor-reactive notebook login/register screen
- `/` — Notebook workspace (auto-restores `lastTopicId` if set)
- `/s/:subjectId` — Subject view (with quick **Write Notes in this Subject**)
- `/s/:subjectId/u/:unitId` — Unit view (with **Study Whole Unit** and **Write Notes in this Unit**)
- `/s/:subjectId/u/:unitId/t/:topicId` — Topic Notes or PYQ editor + right Q&A panel
- `/shared/:ownerId/...` — View-only shared notebook routes with live sync

---

## Deployment (Vercel + Render)

- **Frontend (Vercel):** Configured in [vercel.json](file:///d:/ALL_USER_DATA/Notes/vercel.json) with `"framework": "vite"`, `"buildCommand": "npm run build --workspace=client"`, `"outputDirectory": "client/dist"`, and rewrites `/api/(.*)` to the Render backend.
- **Backend (Render):** Build with `npm run build --workspace=server` and start with `node server/dist/index.js`, setting `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `NODE_ENV=production`.
