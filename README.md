# InkBook

A full-stack notebook-style notes web app that looks and feels like a real paper notebook.

## Features
- **3-Layer Stacked Hierarchy**: Subject → Unit → Topic (`NOTES` or `PYQ`) with inline add, rename, colour tabs, drag-and-drop reorder, pin, duplicate, and Trash restore.
- **Infinite Block-Based Notes Page**: Softly coloured pastel blocks with TipTap rich text, black & blue ink (`Alt+1` / `Alt+2`), ruled/grid/dotted/plain paper, spiral binding & red margin line, undo/redo, and debounced autosave with 2-tab version conflict handling (`409`).
- **Topic Q&A Panel & PYQ Pages**: Red question → green/blue answer cards, editable colours, collapsible answers, Test Mode (click to reveal), tags, completion tracking, and bulk question entry.
- **Floating Layer**: Upload, drag, resize (free stretch or `Shift` aspect ratio lock), z-order, snap-to-grid images, and lazy-loaded Excalidraw drawing frames with transparent paper background and SVG preview.
- **View-Only Sharing**: Share whole notebook, Subject, Unit, or Topic by username; server enforces read-only access on every content and upload route.
- **Convenience**: Global search (`Ctrl+K`), Day/Night notebook theme, self-hosted handwriting fonts (`Kalam`, `Patrick Hand`, `Caveat`), Print/PDF export, and keyboard shortcuts (`?`).

## Prerequisites
- Node.js 20+
- MongoDB (local `mongodb://127.0.0.1:27017/inkbook` or MongoDB Atlas)

## Setup & Run
```bash
cp server/.env.example server/.env
# Edit server/.env to set MONGODB_URI and JWT_SECRET
npm install
npm run dev
```

- Client: `http://localhost:5173`
- Server: `http://localhost:4000`

## Environment Variables (`server/.env`)
| Variable | Description | Default |
|---|---|---|
| `PORT` | Express server port | `4000` |
| `MONGODB_URI` | Primary MongoDB (users, settings, hierarchy, shares, calendar) | `mongodb://127.0.0.1:27017/inkbook` |
| `MONGODB_URI_2` | Optional 2nd MongoDB (notes pages & Q&A; defaults to Primary) | — |
| `MONGODB_URI_3` | Optional 3rd MongoDB (uploaded images; defaults to DB #2 or Primary) | — |
| `JWT_SECRET` | Secret for signing auth cookies (min 16 chars) | — |
| `CLIENT_ORIGIN` | Allowed CORS origin | `http://localhost:5173` |
| `NODE_ENV` | `development` \| `production` \| `test` | `development` |

## Scripts
- `npm run dev` — Run client and server concurrently
- `npm run build` — Build server TypeScript and client Vite bundle
- `npm run typecheck` — Typecheck both workspaces
- `npm run lint` — Run ESLint across the monorepo

## Architecture
- `client/` — React 18, Vite, TypeScript, Tailwind CSS, Zustand + Immer, TanStack Query, TipTap, Excalidraw, react-rnd, dnd-kit.
- `server/` — Node.js, Express, TypeScript, Mongoose, Zod, bcrypt, JWT httpOnly cookies, multer + sharp.
