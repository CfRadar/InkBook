# InkBook — Notebook-Style Notes Web App (Project Context)

> This file is the single source of truth for the project. Read it fully before writing any code.
> Build in the phases listed in section 14. Do not skip the skill-creation step in section 15.

---

## 1. Product Summary

**InkBook** is a full-stack notes web app that looks and feels like a real paper notebook.
Students organise study material as **Subject → Unit → Topic**. Each Topic has:

- an **infinite-length notes page** (centre) made of coloured blocks, floating images and Excalidraw drawings,
- a **Q&A panel** (right) for topic-specific questions and answers,
- a special **PYQ topic type** whose main page is entirely Question/Answer pairs.

Users sign in with **username + password**, and can **share notes view-only** with other users by username.

**Quality bar:** it must feel smooth, instant and convenient. Autosave everywhere, no "Save" buttons, keyboard shortcuts, undo/redo, optimistic UI.

---

## 2. Tech Stack (fixed)

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite + TypeScript |
| Routing | react-router-dom |
| State | Zustand (UI + document state), TanStack Query (server data) |
| Rich text in blocks | TipTap (ProseMirror) |
| Drawing | `@excalidraw/excalidraw` |
| Image move/resize | `react-rnd` |
| Block reordering | `@dnd-kit/core` + `@dnd-kit/sortable` |
| Styling | Tailwind CSS + CSS variables for theme (no heavy UI kit) |
| Backend | Node.js + Express + TypeScript |
| DB | **MongoDB** via **Mongoose** (local `mongodb://127.0.0.1:27017/inkbook` or MongoDB Atlas; connection string in `MONGODB_URI`) |
| Auth | Username + password, `bcrypt`, JWT in **httpOnly cookie**, CSRF-safe (SameSite=Lax) |
| Validation | Zod (shared schemas on both sides where possible) |
| Uploads | `multer`, files stored in `server/uploads/`, served via authorised route |
| Tooling | ESLint, Prettier, npm workspaces (monorepo: `client/`, `server/`) |

---

## 3. Repository Structure

```
inkbook/
├─ context/                  # this file lives here
├─ .agent/
│  └─ skills/                # Antigravity skills (see section 15)
├─ client/
│  └─ src/
│     ├─ app/                # router, providers, layout
│     ├─ features/
│     │  ├─ auth/
│     │  ├─ hierarchy/       # left layered sidebar
│     │  ├─ notes-page/      # centre canvas, blocks
│     │  ├─ qa-panel/        # right sidebar
│     │  ├─ pyq/             # PYQ topic page
│     │  ├─ drawing/         # excalidraw integration
│     │  ├─ images/          # upload + rnd
│     │  ├─ sharing/
│     │  └─ search/
│     ├─ components/ui/      # buttons, popovers, colour picker, modals
│     ├─ lib/                # api client, debounce, autosave, ids
│     ├─ styles/             # theme.css (notebook theme), fonts
│     └─ types/
├─ server/
│  ├─ src/models/            # Mongoose models (User, Subject, Unit, Topic, Page, QA, Upload, Share, Settings)
│  └─ src/
│     ├─ index.ts
│     ├─ middleware/         # auth, error, validate, access control
│     ├─ routes/             # auth, subjects, units, topics, pages, qa, uploads, shares, search
│     ├─ services/
│     └─ lib/
└─ README.md
```

---

## 4. Core Concepts & Data Model

### 4.1 Hierarchy
`User → Subject → Unit → Topic`. Each level has `name`, `color` (optional accent), `order`, timestamps.

### 4.2 Topic types
- `NOTES` — normal topic: notes page + Q&A right panel.
- `PYQ` — Previous-year-question topic: main page is a Q&A document; right panel shows nothing (or hint "this topic is all Q&A").

### 4.3 Page document (JSON, per topic)
A topic's notes page is one JSON document stored in `Page.content`:

```ts
type PageDoc = {
  version: 1;
  blocks: Block[];          // vertical flow, reorderable
  floating: FloatingItem[]; // absolutely positioned items (images, drawings)
  ink: 'black' | 'blue';    // default ink for new text
  paper: 'ruled' | 'grid' | 'dotted' | 'plain';
};

type Block = {
  id: string;
  color: string;            // any hex; user-changeable, default from palette
  content: object;          // TipTap JSON
  ink?: 'black' | 'blue';   // per-block override
  collapsed?: boolean;
};

type FloatingItem =
  | { id: string; type: 'image'; src: string; x: number; y: number; w: number; h: number; z: number; rotation?: number }
  | { id: string; type: 'drawing'; x: number; y: number; w: number; h: number; z: number;
      scene: object /* excalidraw elements+appState subset */; svgPreview?: string };
```

### 4.4 Q&A document (right panel & PYQ page)
```ts
type QADoc = {
  version: 1;
  items: QAItem[];
  floating: FloatingItem[]; // same as above, so images/drawings work here too
};

type QAItem = {
  id: string;
  question: { color: string; content: object };   // default reddish
  answer:   { color: string; content: object; collapsed?: boolean }; // default green (or blue)
  tag?: string;           // e.g. "PYQ 2022", "Important"
  done?: boolean;
};
```

### 4.5 MongoDB collections (Mongoose models, minimum)

All `_id`s are ObjectIds (exposed to the client as string `id`). Use `timestamps: true` on every schema.

```
users      { username (unique, lowercase), passwordHash }
subjects   { userId, name, color, order, deletedAt? }
units      { userId, subjectId, name, color, order, deletedAt? }
topics     { userId, unitId, subjectId, name, type: 'NOTES'|'PYQ', color?, order, pinned, deletedAt? }
pages      { topicId (unique), userId, content: Mixed (PageDoc), version: Number, searchText: String }
qas        { topicId (unique), userId, content: Mixed (QADoc),  version: Number, searchText: String }
uploads    { userId, filename, mime, size, path }
shares     { ownerId, sharedWithId, scopeType: 'ALL'|'SUBJECT'|'UNIT'|'TOPIC', scopeId?, hidden: Boolean }
settings   { userId (unique), defaultInk, paper, theme, fontFamily, sidebarWidths: Mixed }
```

Rules:
- Denormalise `userId` (and `subjectId` on topics) onto child documents so ownership and share checks are a single indexed query.
- **Cascading deletes are manual**: deleting a subject/unit/topic must delete (or soft-delete) its descendants plus their `pages`, `qas` and `uploads` in a service-layer function. Use a MongoDB transaction only if running a replica set (Atlas does); otherwise order operations safely and make them idempotent.
- Page/QA `content` is stored as a single embedded document (keep well under the 16 MB BSON limit; the API caps it at 5 MB). Never store image binaries in it, only URLs.
- Optimistic concurrency: update with `findOneAndUpdate({ topicId, version: baseVersion }, { $set: {...}, $inc: { version: 1 } })`. No match means return 409.
- Indexes: `users.username` unique; `subjects {userId, order}`; `units {subjectId, order}`; `topics {unitId, order}`; `pages.topicId` unique; `qas.topicId` unique; `shares {sharedWithId}` and unique compound `{ownerId, sharedWithId, scopeType, scopeId}`; text index on `pages.searchText`, `qas.searchText`, and on subject/unit/topic `name`.
- Reordering: send the full ordered id list and apply with `bulkWrite` (`updateOne` setting `order`).
- Validate ObjectIds in every route (`mongoose.isValidObjectId`) and return 400/404 cleanly.

---

## 5. Layout & Navigation

```
┌──────────────┬───────────────────────────────────────┬──────────────┐
│ LEFT         │ CENTRE – Notes page (infinite scroll) │ RIGHT        │
│ Layered      │ toolbar on top (sticky)               │ Topic Q&A    │
│ hierarchy    │ blocks + floating images/drawings     │ panel        │
└──────────────┴───────────────────────────────────────┴──────────────┘
```

- All three columns are resizable; left and right collapsible (shortcut + button). Widths persisted in Settings.
- Top bar: logo, breadcrumb (Subject › Unit › Topic), search, share button, ink toggle, user menu.
- Responsive: on narrow screens sidebars become slide-over drawers.

---

## 6. Feature Spec

### 6.1 Auth
- Register: username (3–20 chars, `[a-z0-9_]`, case-insensitive unique) + password (min 8).
- Login / logout. Session via httpOnly cookie. Rate-limit login (`express-rate-limit`).
- Passwords hashed with bcrypt (cost ≥ 10). Never return `passwordHash`.
- Notebook-themed login page (a notebook cover with a label for username/password).

### 6.2 Left Sidebar — Layered Hierarchy
"Layers stacked on each other", each clickable to drill down:

1. **Layer 1 – Subjects**: list of subjects. Clicking one selects it and reveals Layer 2 stacked beneath/next to it.
2. **Layer 2 – Units** of the selected subject.
3. **Layer 3 – Topics** of the selected unit.

Behaviour:
- Visual metaphor: stacked notebook tabs / index dividers. The active item in each layer is highlighted; selected path is always visible (breadcrumb-like stack).
- Each layer has a **"+ Add"** button at its bottom (inline input, Enter to create, Esc to cancel). Adding a topic lets user choose type: Notes or PYQ.
- Per-item actions (hover menu / right-click): rename (inline), change colour, delete (confirm), duplicate, move up/down; drag to reorder.
- Clicking a topic opens it in centre + right panel. URL reflects it: `/s/:subjectId/u/:unitId/t/:topicId`.
- Remember last opened topic per user.
- Collapse a layer to a thin tab strip.

### 6.3 Centre — Notes Page (infinite, block-based)
- Page is **infinitely long**: it grows as content is added; always keep a small empty area at the bottom. Scrolling is native and smooth (virtualise long block lists if >200 blocks).
- Paper style: ruled / grid / dotted / plain (switchable). Notebook margin line optional.
- **No separate "text box" element.** The user writes directly inside blocks. Clicking empty space below the last block creates/focuses a new block.
- **Blocks**: vertical stack, each a rounded, softly coloured "highlighter/sticky-paper" strip whose **height adapts to content** (auto-grow). Colour is purely for visual grouping.
  - "+ Block" button (and `Ctrl+Enter` / `/` menu) with a **colour swatch picker**: pick the colour first, then block is created in that colour.
  - Change colour any time (click the block's colour dot → palette + custom colour picker). Colours are never fixed.
  - Delete, duplicate, collapse/expand, drag-handle to reorder (dnd-kit), merge/split optional.
- Inside a block, TipTap with: bold, italic, underline, strike, highlight, headings (H1–H3), bullet/numbered/checklist, inline code, code block, links, tables, quote, horizontal rule, simple math (KaTeX optional in phase 7).
- **Ink theme (pen feel)**: all text renders in a handwriting-style font (e.g. *Caveat*, *Kalam*, *Patrick Hand*; user can choose). Two ink colours:
  - **Black ink** (`#1a1a1a`, slightly soft)
  - **Blue ink** (`#1f3fbf`-ish, ballpoint blue)
  - Toolbar toggle switches the **current ink**; applies to newly typed text and can be applied to a selection. Shortcut: `Alt+1` black, `Alt+2` blue.
  - A subtle "ink bleed" text-shadow and paper texture for realism (keep performant).
- **Floating layer** sits above blocks (see 6.5, 6.6).
- **Autosave**: debounced (~800 ms) PATCH of the page; show tiny "Saved ✓ / Saving…" indicator; save on blur/unload (`sendBeacon`). Optimistic concurrency via `version` to prevent clobbering from another tab (show "newer version available" toast).
- Undo/redo (`Ctrl+Z/Y`) across blocks and floating items.

### 6.4 Right Sidebar — Topic Q&A Panel
- A **single layer** specific to the open topic (not stacked hierarchy), listing Q&A items for that topic.
- Each item = **Question block** (default **reddish**) with **Answer block** directly below (default **green**; user may choose **blue**, any colour).
- "+ Add Q&A" creates a pair; answer can be collapsed/revealed (great for self-testing); "Test mode" hides all answers until clicked.
- Colours editable per question/answer; palette same as blocks.
- Items reorderable; optional tag; mark as done/needs-revision.
- Supports images and drawings (floating layer or inline attach) like the notes page.
- Panel width resizable; also "expand to full-centre" button for focus.

### 6.5 PYQ Topics
- When a topic is created with type `PYQ`, **the centre page is a Q&A page** (same `QADoc` model, larger layout): red question block → green/blue answer block, repeated.
- Features: tags like year/paper/marks, "Add multiple questions" quick-entry, filter by tag/done, test mode, per-question images and drawings (e.g. diagrams in answers), numbering.
- Right panel on a PYQ topic is hidden/collapsed by default.

### 6.6 Drawing (Excalidraw-like tool)
- Use `@excalidraw/excalidraw`. Available **anywhere**: notes page, Q&A items, PYQ page.
- Flow: toolbar button "✏️ Draw" → inserts a **drawing frame** (floating item) at viewport centre, or user drags to define its area. Double-click frame to enter edit mode (full Excalidraw toolbar appears in-frame or in a large modal); click outside to exit and render an SVG preview.
- Frames can be moved, resized (react-rnd), layered (z-index), duplicated, deleted.
- Excalidraw's default stroke palette must include **black and blue ink** as first options; transparent background by default so it blends with paper.
- Persist `elements` + minimal `appState` + `files` in the item `scene`; store an `svgPreview` for fast read-only render (and for shared viewers).
- Lazy-load Excalidraw (`React.lazy`) so initial load stays fast.

### 6.7 Images
- Upload via button, drag-and-drop onto page, or paste from clipboard.
- Server validates mime (png/jpeg/webp/gif) and size (≤10 MB), strips EXIF, returns a URL.
- Each image is a **floating item**: drag to any position, **resize from corners/edges (stretch free or hold Shift to keep aspect ratio)**, optional rotate, bring-forward/send-back, lock, delete, replace, caption (optional).
- Images can sit over blocks or in the margin; the page height should expand if an item is dragged below the current end.
- Snap guides / grid snapping (toggle) for neat arrangement.

### 6.8 Sharing (view-only)
- Owner opens **Share** dialog → enters another user's **username** → chooses scope: whole notebook, a Subject, a Unit, or a Topic.
- Recipient sees a **"Shared with me"** section at the top of the left sidebar (separate tree grouped by owner). Opening shows everything read-only: no add buttons, no editing, no toolbar mutations, drawing frames in preview mode only.
- Owner can list and revoke shares. Recipients can "hide" a share from their list.
- **Server enforces access on every route** (never rely on the UI). Shared-access GETs allowed; all mutations require ownership.
- Shared uploads/images must be viewable by recipients through authorised route checks.

### 6.9 Convenience Features ("fully fledged")
- Global search (`Ctrl+K`): subjects/units/topics by name + full-text in blocks and Q&A (extract plain text on save into the `searchText` field and use MongoDB text indexes with `$text` queries, scoped to the user's own and shared content).
- Keyboard shortcuts cheat-sheet (`?`).
- Recent topics, pin/favourite topics.
- Export topic to **PDF** (print stylesheet) and Markdown/JSON; import JSON backup.
- Trash / soft delete with restore (30 days).
- Dark "night notebook" theme optional; paper themes.
- Offline-tolerant editing: queue saves in IndexedDB if network drops, sync when back (phase 7, optional).
- Version history snapshots (last N versions per page) — optional.
- Empty states with friendly notebook-style illustrations.
- Toasts for errors; never lose user data silently.

---

## 7. Notebook Theme (Design System)

- **Paper**: warm off-white `#fbf8f1`, subtle paper grain (CSS gradient/noise), ruled lines `#cfd8e8` every 32px, red margin line `#e8a0a0`, spiral binding / hole punches on the left edge of the centre page.
- **Sidebars**: look like leather/cardboard notebook cover & index tabs; layers rendered as stacked dividers with slight overlap and shadow.
- **Ink**: black `#1a1a1a`, blue `#1f3fbf`. Handwriting fonts self-hosted (no runtime CDN dependency).
- **Block palette defaults** (pastel, ink-readable): red `#f9d6d5`, orange `#fde4c8`, yellow `#fff3b0`, green `#d4efd2`, teal `#cdeeea`, blue `#d6e6fa`, purple `#e4d9f5`, pink `#f8d9ea`, grey `#e7e5e0`. Q default = red, A default = green.
- Motion: short, subtle (150–200 ms) transitions; respect `prefers-reduced-motion`.
- Accessibility: contrast checks on ink vs block colours, focus rings, keyboard navigation, aria labels.
- All colours via CSS variables so themes switch instantly.

---

## 8. API Design (REST, JSON, all under `/api`)

Auth
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`

Hierarchy (owner)
- `GET /tree` → full tree of subjects/units/topics (lightweight, no content)
- `POST /subjects` · `PATCH /subjects/:id` · `DELETE /subjects/:id` · `POST /subjects/reorder`
- `POST /subjects/:id/units` · `PATCH /units/:id` · `DELETE /units/:id` · reorder
- `POST /units/:id/topics` (body: `name`, `type`) · `PATCH /topics/:id` · `DELETE /topics/:id` · reorder

Content
- `GET /topics/:id/page` · `PUT /topics/:id/page` (body: `content`, `baseVersion`; 409 on version conflict)
- `GET /topics/:id/qa` · `PUT /topics/:id/qa` (same pattern)

Uploads
- `POST /uploads` (multipart) → `{ id, url }`
- `GET /uploads/:id` → streams file after access check

Sharing
- `POST /shares` `{ username, scopeType, scopeId }` · `GET /shares/outgoing` · `DELETE /shares/:id`
- `GET /shares/incoming` · `GET /shared/tree` · `GET /shared/topics/:id/page|qa` (read-only)

Misc
- `GET /search?q=` · `GET/PATCH /settings` · `POST /topics/:id/export`

Conventions: Zod-validated bodies, consistent error shape `{ error: { code, message } }`, central error middleware, request size limits (page JSON ≤ 5 MB), helmet, CORS restricted to client origin, cookies `httpOnly`, `secure` in production.

---

## 9. Frontend State & Performance Rules

- Document editing state in Zustand with immer; server sync via an `useAutosave` hook (debounce, retry with backoff, flush on unload).
- TanStack Query for tree, settings, shares; optimistic updates for create/rename/reorder/delete.
- Memoise block components (`React.memo`), avoid re-rendering the whole page on keystroke (each block owns its TipTap instance; store only on debounce).
- Virtualise very long pages; lazy-load images (`loading="lazy"`) and Excalidraw.
- Keep initial bundle small; code-split by route.
- Floating-item drag/resize must stay at 60fps (use transforms, commit to store on drag end).

---

## 10. Security Checklist
- bcrypt, rate-limiting, helmet, strict CORS, cookie flags, input validation everywhere.
- Authorisation helper `assertCanRead(userId, topicId)` / `assertCanWrite(userId, topicId)` used in every content route.
- Upload hardening: mime sniffing, size limit, random filenames, no path traversal, serve with correct `Content-Type` and `X-Content-Type-Options: nosniff`.
- Sanitise any HTML (TipTap JSON is stored, not raw HTML; sanitise on export/render).
- Don't leak whether a username exists on login errors; but share dialog may confirm a username exists (acceptable).

---

## 11. Keyboard Shortcuts (initial)
`Ctrl+K` search · `Ctrl+Enter` new block · `Alt+1/2` black/blue ink · `Ctrl+\` toggle left sidebar · `Ctrl+Shift+\` toggle right panel · `Ctrl+Z/Y` undo/redo · `Ctrl+D` duplicate block · `Del` delete selected floating item · `?` shortcuts help.

---

## 12. Acceptance Criteria (must pass)
1. Register, log in, log out; refresh keeps session.
2. Create Subject → Unit → Topic via "+ Add" in each of the three left layers; selection stack is visible and clickable.
3. Open a topic; write in coloured blocks; change a block's colour; reorder blocks; page scrolls indefinitely.
4. Toggle black/blue ink and see text change; ink applies to selection and new text.
5. Add Q&A in right panel: red question, green answer; change colours; collapse answers.
6. Create a PYQ topic; main page shows Q&A pairs with tags and test mode.
7. Insert a drawing frame on notes page, Q&A and PYQ pages; draw, exit, reopen later with data intact.
8. Upload, drag, resize (free stretch and Shift for ratio) and layer an image anywhere; it persists.
9. Autosave works; reloading shows the same page; two-tab conflict is handled gracefully.
10. Share a topic with another username; that user sees it read-only; cannot modify (UI and API both block). Revoke works.
11. Search finds topics and note text.
12. No console errors; `npm run build` passes for both client and server; lint clean.

---

## 13. Out of Scope (for now)
Real-time collaboration, comments, mobile native apps, OAuth/social login, AI features.

---

## 14. Build Phases (follow in order, commit after each)

1. **Scaffold** — monorepo, Vite TS client, Express TS server, MongoDB + Mongoose connection (`MONGODB_URI`), lint/format, env files, README.
2. **Auth** — register/login/logout/me, protected routes, notebook-cover login UI.
3. **Hierarchy** — Mongoose models and indexes, `/tree` + CRUD + reorder, left layered sidebar with inline add, rename, colour, delete, routing.
4. **Notes page** — block model, TipTap, block colour picker, reorder, ink toggle, paper themes, autosave + versioning.
5. **Q&A + PYQ** — right panel, Q/A colour blocks, collapse/test mode, PYQ topic type page.
6. **Floating layer** — image upload + react-rnd move/resize/z-order, Excalidraw frames with SVG preview.
7. **Sharing + polish** — share dialog, shared tree, read-only mode, search, export, shortcuts, trash, empty states, a11y, performance pass, optional offline queue.
8. **QA** — walk through acceptance criteria in section 12, fix issues, write README with setup and screenshots notes.

After each phase: run the app, verify manually, fix errors before continuing.

---

## 15. Antigravity Skills to Create (do this in Phase 1, before feature code)

Create these skill folders under `.agent/skills/`. Each skill is a folder containing a `SKILL.md` with YAML frontmatter (`name`, `description`) followed by concise, actionable instructions. Use them throughout the build; keep each under ~120 lines and reference this context file for details.

### 15.1 `inkbook-conventions`
**description:** Project-wide coding conventions, folder structure, naming, and commit rules for InkBook. Use whenever creating or moving files.
**Content must cover:** monorepo layout from section 3; TypeScript strict mode; feature-folder architecture; naming (`PascalCase` components, `camelCase` functions, `kebab-case` files for non-components); no `any`; shared Zod schemas; error-handling pattern; commit message style (`feat(scope): …`); run lint + typecheck before finishing a task.

### 15.2 `notebook-theme`
**description:** Notebook look-and-feel design system (paper, ink, block palette, motion). Use when building or styling any UI.
**Content must cover:** all tokens from section 7 as CSS variables; paper variants; spiral/margin decorations; ink colours and handwriting fonts; stacked-tab layer visuals for the left sidebar; rules for contrast and reduced motion; a checklist to verify a new component "feels like a notebook".

### 15.3 `layered-hierarchy-sidebar`
**description:** Build and maintain the 3-layer Subject/Unit/Topic left sidebar. Use for any hierarchy UI or API work.
**Content must cover:** data flow (`/tree`), selection stack behaviour, inline add pattern, rename/colour/delete/reorder, routing scheme, optimistic updates, shared-with-me tree variant (read-only).

### 15.4 `block-editor`
**description:** Implement the infinite block-based notes page with TipTap, colour blocks, ink toggle, and autosave. Use for anything in the centre page.
**Content must cover:** `PageDoc`/`Block` types, block creation with colour-first flow, auto-grow height, dnd-kit reorder, per-block TipTap instances with debounced store commits, ink marks (black/blue), undo/redo strategy, virtualisation threshold, autosave hook with version conflict handling.

### 15.5 `qa-pyq-module`
**description:** Build the right-panel Q&A and the PYQ topic page. Use for question/answer features.
**Content must cover:** `QADoc`/`QAItem` types, red question → green/blue answer defaults and editable colours, collapse and test mode, tags/filter/done, PYQ layout differences, shared component reuse between panel and PYQ page.

### 15.6 `floating-canvas`
**description:** Floating images and Excalidraw drawing frames with move/resize/z-order. Use for anything positioned freely on a page.
**Content must cover:** `FloatingItem` model, react-rnd configuration (free stretch vs Shift ratio lock), image upload flow (button, drag-drop, paste), Excalidraw lazy loading, edit/preview modes, SVG preview generation, ink palette defaults in Excalidraw, page height growth, snapping, performance rules (commit on drag end).

### 15.7 `auth-and-sharing-security`
**description:** Username/password auth, cookie sessions, access control and view-only sharing. Use for any auth, route protection, or sharing work.
**Content must cover:** register/login rules, bcrypt, JWT httpOnly cookie, rate limiting, `assertCanRead/Write` helpers, Share model scopes, mandatory server-side enforcement on every content and upload route, security checklist from section 10, tests to prove a viewer cannot mutate.

### 15.8 `qa-verification`
**description:** Verification workflow to test the app against acceptance criteria. Use at the end of every phase and before declaring done.
**Content must cover:** commands (`npm run lint`, `typecheck`, `build`, dev servers), manual walkthrough mapped 1:1 to section 12, browser checks for console errors, a short "phase done" report template (what works, what's missing, next step).

---

## 16. Definition of Done
All acceptance criteria in section 12 pass, skills in section 15 exist and were used, the app runs with `npm install && npm run dev` from the repo root, and README documents setup, env variables, scripts and architecture.
