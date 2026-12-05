# StateSync Architecture & API Reference

## Persistence Layers

| Layer | Technology | Scope | Purpose |
|---|---|---|---|
| **Local Cache & Queue** | IndexedDB (`Dexie v2`) | Single browser + `userId` | Offline workspace/task/note reads, live keystroke drafts (`drafts`), `pendingOperations` FIFO queue, and unresolved `conflicts` |
| **Live Cloud Context** | PostgreSQL (`workspace_contexts`) | Account-wide across devices | Stores sanitized `JSONB` working state (`navigation`, `selection`, `uiState`, `workflow`, `temporaryState`, `preferences`, `taskContext`, `drafts`) |
| **Idempotency Log** | PostgreSQL (`sync_events`) | Account-wide | `UNIQUE (user_id, op_id)` ensures retried offline sync batches never duplicate mutations |
| **Point-in-Time Checkpoints** | PostgreSQL (`workspace_snapshots`) | Account-wide | Versioned immutable snapshots with safer newer-state rollback protection |

---

## REST API Endpoints (`/api/v1`)

### Health & Auth
- `GET /health` — Server + PostgreSQL connectivity check
- `POST /auth/otp/send` — Generate, hash, and email a 6-digit OTP via Gmail SMTP (`signup` or `login`, `10m` TTL)
- `POST /auth/otp/verify` — Verify 6-digit OTP (`5`-attempt lockout, issues single-use signup `verificationToken` or logs in)
- `POST /auth/otp/login` — Authenticate using verified 6-digit login OTP and set HTTP-only JWT cookie
- `POST /auth/signup` — Create user (enforcing strong password + single-use OTP `verificationToken`), set HTTP-only JWT cookie
- `POST /auth/login` — Authenticate credentials, set cookie
- `POST /auth/logout` — Clear session cookie
- `GET /auth/me` — Return authenticated user profile

### Workspaces
- `GET /workspaces` — List owned workspaces
- `POST /workspaces` — Create workspace
- `GET /workspaces/:id` — Fetch owned workspace
- `PATCH /workspaces/:id` — Rename/update workspace (`version` increments)
- `DELETE /workspaces/:id` — Delete owned workspace & cascade children
- `POST /workspaces/:id/open` — Record `last_opened_at`

### Tasks & Notes
- `GET /workspaces/:workspaceId/tasks` / `POST .../tasks`
- `PATCH .../tasks/:taskId` *(supports optional `baseVersion` → returns `409 VERSION_CONFLICT` if stale)*
- `DELETE .../tasks/:taskId`
- `GET /workspaces/:workspaceId/notes` / `POST .../notes`
- `PATCH .../notes/:noteId` *(supports optional `baseVersion` → returns `409 VERSION_CONFLICT` if stale)*
- `DELETE .../notes/:noteId`

### Context, Recovery, Sync & Snapshots
- `GET /recovery/latest` — Latest updated cloud context across the user's workspaces
- `GET /workspaces/:workspaceId/context` / `PUT .../context` *(supports optional `baseVersion` → returns `409 VERSION_CONFLICT`)*
- `POST /sync/operations` — Transactional per-operation FIFO replay (`applied`, `duplicate_skipped`, `conflict`, `rejected`, `failed`)
- `GET /workspaces/:workspaceId/snapshots` / `POST .../snapshots`
- `GET .../snapshots/:snapshotId` / `DELETE .../snapshots/:snapshotId`
- `POST .../snapshots/:snapshotId/restore` *(enforces `409 NEWER_CLOUD_STATE` guard unless `confirmOverwriteNewer: true`)*
