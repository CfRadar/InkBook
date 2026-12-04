---
name: inkbook-conventions
description: Project-wide coding conventions, folder structure, naming, and commit rules for InkBook. Use whenever creating or moving files.
---

# InkBook Conventions

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 2, 3, 8, 14) as the single source of truth.

## Repository Layout
Monorepo using npm workspaces (`client/`, `server/`, optional `shared/` or shared Zod schemas):
- `client/src/app/`: router, providers, layout shell
- `client/src/features/<feature>/`: `auth`, `hierarchy`, `notes-page`, `qa-panel`, `pyq`, `drawing`, `images`, `sharing`, `search`
- `client/src/components/ui/`: reusable primitives (buttons, popovers, colour picker, modals)
- `client/src/lib/`: api client, debounce, autosave, id helpers
- `client/src/styles/`: `theme.css` (notebook CSS variables), fonts
- `client/src/types/`: shared frontend TypeScript types
- `server/src/models/`: Mongoose schemas (`User`, `Subject`, `Unit`, `Topic`, `Page`, `QA`, `Upload`, `Share`, `Settings`)
- `server/src/middleware/`: auth, error, validate, access control
- `server/src/routes/`: REST endpoints under `/api`
- `server/src/services/` & `server/src/lib/`: business logic, cascading deletes, DB helpers

## TypeScript & Naming
- **Strict mode**: `"strict": true` in all `tsconfig.json`. Never use `any`; use `unknown` + narrowing or Zod inference.
- **Files**: `PascalCase.tsx` for React components; `kebab-case.ts` for hooks, utils, stores, services, routes, models.
- **Symbols**: `PascalCase` for components/types/interfaces, `camelCase` for functions/variables, `SCREAMING_SNAKE_CASE` for constants.
- **Validation**: Define Zod schemas for API payloads; infer TS types with `z.infer<typeof Schema>`.

## Error Handling & API Shape
- Server responses on error must always return `{ error: { code: string, message: string } }`.
- Use a central Express error middleware; throw typed `AppError(status, code, message)` in routes/services.
- Validate `mongoose.isValidObjectId(id)` on every `:id` param and return 400/404 cleanly.

## Git & Verification Rules
- Commit message style: `feat(scope): summary`, `fix(scope): summary`, `chore(scope): summary`.
- Before finishing any phase or task, run `npm run lint`, `npm run typecheck`, and `npm run build` from the root. Fix all errors first.
