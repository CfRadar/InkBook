---
name: auth-and-sharing-security
description: Username/password auth, cookie sessions, access control and view-only sharing. Use for any auth, route protection, or sharing work.
---

# Auth & Sharing Security

Reference `context/NOTEBOOK_APP_CONTEXT.md` (sections 6.1, 6.8, 8, 10).

## Authentication
- Username: 3–20 chars, `/^[a-z0-9_]+$/`, stored lowercase, unique index.
- Password: min 8 chars, hashed with `bcrypt` (cost `>= 10`). Never return `passwordHash` in any response.
- Session: JWT signed with `JWT_SECRET`, stored in `httpOnly` cookie (`SameSite=Lax`, `secure` in production).
- Rate-limit `POST /api/auth/login` and `POST /api/auth/register` using `express-rate-limit`.
- Never leak whether a username exists on login failure (return generic "Invalid username or password").

## Access Control (`server/src/middleware/access.ts`)
- Every content and upload route MUST call `assertCanRead(userId, topicId)` or `assertCanWrite(userId, topicId)`:
  - **Write**: requires `doc.userId.equals(userId)`.
  - **Read**: allowed if owner OR a `Share` exists matching `(ownerId, sharedWithId: userId)` with scope `ALL`, `SUBJECT` (`topic.subjectId`), `UNIT` (`topic.unitId`), or `TOPIC` (`topic._id`).
- **Uploads**: `GET /api/uploads/:id` must verify the requester is the uploader OR has read access to a shared topic/page/QA that references that upload (or share scope covers the uploader's content). Serve with `Content-Type` and `X-Content-Type-Options: nosniff`.

## View-Only Sharing Rules
- Owner creates share via `POST /api/shares` `{ username, scopeType, scopeId? }`.
- Shared routes (`GET /api/shared/tree`, `GET /api/shared/topics/:id/page`, `GET /api/shared/topics/:id/qa`) are strictly GET-only.
- All `POST/PATCH/PUT/DELETE` on subjects, units, topics, pages, qas, uploads require ownership.
- Verify with automated or manual tests that a viewer receives `403` on any mutation attempt.
