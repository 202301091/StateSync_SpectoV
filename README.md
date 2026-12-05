# StateSync — Never Lose Your Flow

An offline-first, context-preserving workspace web application built around the principle **StateSync Web: Websites That Resume Themselves**. Instead of merely saving final form records, StateSync captures, synchronizes, and reconstructs where you stopped, what you selected, unfinished drafts, temporary inputs/calculations, and multi-step workflow progress across refreshes, crashes, network drops, and device switches.

---

## Problem Statement

Modern web applications lose working context whenever users:
- Refresh or accidentally close the browser
- Switch between laptops, tablets, or browser sessions
- Drop internet connectivity mid-task
- Edit shared records across multiple tabs/devices concurrently

StateSync reconstructs **what the user was doing, where they stopped, what they had selected, what they had not saved yet, and what comes next**.

---

## Key Features Implemented

### Core Workspace & Productivity
1. **Authentication, Strong Password & Email OTP Security:** 2-step signup with 6-digit HMAC-hashed Email OTP verification (`10m` expiry, `5`-attempt lockout), strong password validation (`8+` chars with uppercase, lowercase, digit, special char, no spaces) + live strength meter, optional Email OTP passwordless login, `bcryptjs` hashing (`12` rounds), and HTTP-only JWT cookies.
2. **Workspaces Dashboard:** Create, rename, open, delete, and list workspaces sorted by recent activity (`last_opened_at`).
3. **Workspace Shell & Responsive Navigation:** Collapsible sidebar (`WorkspaceSidebar`), quick workspace switcher, mobile drawer, and multi-view tabs (`Overview`, `Tasks`, `Notes`, `Builder`, `Snapshots`).
4. **Task Management & Kanban Board:** Full task CRUD across `To Do`, `In Progress`, and `Completed` columns with priority badges (`low`, `medium`, `high`), inline status moves, and slide-over detail editing.
5. **Search, Filters & Sorting:** Live search, status/priority filtering, sorting, and per-workspace filter persistence.
6. **Notes & Draft Protection:** Immediate local draft capture on every keystroke (`800ms` debounced cloud autosave), unsaved-draft recovery, discard draft, and safe delete confirmation.

### State Capture, Offline Resilience & Cross-Device Recovery
7. **Device-Local Persistence (`IndexedDB` / Dexie):** Scoped by `userId` (`statesync_local_db` v2) across `workspaces`, `tasks`, `notes`, `drafts`, `workspaceContexts`, `snapshots`, `pendingOperations`, `conflicts`, and `syncMeta`.
8. **Structured Context Capture & Workflow Recovery:** Multi-step **Dashboard & Metric Builder** workflow (`Step 1` → `Step 5`) capturing active route/tab, selected task/component/note, scroll position, filters, temporary numeric inputs/projections, and unfinished drafts; restores automatically via **Welcome Back / Resume Work** banners.
9. **PostgreSQL Cloud Persistence:** Relational tables + `JSONB` `workspace_contexts` with entity versioning (`version`) and server-side ownership revalidation + sensitive-field stripping.
10. **Offline Mode:** Real-time connectivity awareness (`SyncStatusBadge` & `OfflineNoticeBanner`), offline reads from IndexedDB, local task/note/workflow mutations, and queued operations. Never shows `Synced` when unconfirmed offline changes exist.
11. **Synchronization Engine (`POST /api/v1/sync/operations`):**
    - Sequential FIFO queue replay in chunks up to 50 operations
    - Per-operation PostgreSQL transactions (`BEGIN / COMMIT / ROLLBACK`) for isolated partial-failure handling
    - Idempotent `sync_events` deduplication (`UNIQUE (user_id, op_id)`)
    - Confirm-before-delete local queue cleanup, exponential backoff retries, auto-sync on `online` reconnect & startup, and manual **Sync now / Retry** controls.
12. **Optimistic Concurrency Conflict Detection & Resolution UI:**
    - Atomic SQL `WHERE version = $expected` version checks (`409 VERSION_CONFLICT` on REST endpoints and `status: "conflict"` in batch sync)
    - Persistent Dexie `conflicts` queue + inline **Resolve** actions in Note/Task Save bars + `ConflictNoticeBanner` + side-by-side `ConflictResolutionModal` (**Use Cloud Version**, **Keep Local Changes**, **Merge Manually**).
13. **Versioned Snapshots & Cross-Device Recovery:**
    - Named immutable checkpoints (`/api/v1/workspaces/:workspaceId/snapshots`) with sequential version tracking and server metadata
    - Newer-cloud-state safety guard (`409 NEWER_CLOUD_STATE`) requiring explicit confirmation before restoring an older snapshot over newer cloud changes
    - Clear separation between browser-local IndexedDB state and shared PostgreSQL cloud checkpoints.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, JavaScript (`.js` only), Tailwind CSS v4, shadcn/ui + Base UI, Zustand, Axios, React Hook Form, Zod, Dexie.js (`IndexedDB`), Lucide Icons
- **Backend:** Node.js, Express 5, JavaScript (ESM), Zod, Helmet, CORS, Cookie Parser, JWT (`jsonwebtoken`), `bcryptjs`, Nodemailer (`nodemailer`), `pg`
- **Database:** PostgreSQL (`JSONB`, relational foreign keys, `pgcrypto` UUIDs)

---

## Architecture Overview

```mermaid
flowchart LR
  UI["Next.js + React 19 UI"] --> Stores["Zustand Feature Stores"]
  Stores --> LocalDB["IndexedDB (Dexie v2)\nCaches · Drafts · Queue · Conflicts"]
  Stores --> API["Axios Client (/api/v1)"]
  LocalDB --> SyncEngine["Frontend Sync Engine\nFIFO · Backoff · Reconciliation"]
  SyncEngine --> API
  API --> Express["Express 5 API + Auth / Zod Middleware"]
  Express --> Controllers["Controllers → Services → Repositories"]
  Controllers --> PG[("PostgreSQL\nusers · otp_verifications · workspaces · tasks · notes\nworkspace_contexts · workspace_snapshots · sync_events")]
```

Detailed API routes and persistence layer responsibilities are documented in [docs/README.md](docs/README.md).

---

## Database Overview

Defined in [backend/src/db/schema.sql](backend/src/db/schema.sql):

| Table | Purpose |
|---|---|
| `users` | Registered accounts (`id`, `name`, `email`, `password_hash`) |
| `otp_verifications` | HMAC-SHA256 hashed 6-digit signup/login OTP codes (`attempts`, `expires_at`, `verified_at`) |
| `workspaces` | User-owned project containers (`version`, `last_opened_at`) |
| `tasks` | Kanban tasks (`todo` \| `in_progress` \| `completed`, `priority`, `version`) |
| `notes` | Markdown/text notes (`title`, `content`, `version`) |
| `workspace_contexts` | Live `JSONB` working context per `(user_id, workspace_id)` with `version` & `device_label` |
| `workspace_snapshots` | Named immutable checkpoints (`label`, `snapshot_data` JSONB, `version`) |
| `sync_events` | Idempotency ledger enforcing `UNIQUE (user_id, op_id)` across offline sync retries |

---

## Environment Variables

### Backend (`backend/.env`)
Copy from `backend/.env.example`:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/statesync
JWT_SECRET=replace_with_a_long_random_secret_in_env
JWT_EXPIRES_IN=7d

# Gmail SMTP for OTP Verification (use a 16-character Google App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_16_char_gmail_app_password
SMTP_FROM="StateSync <your_gmail@gmail.com>"
```

### Frontend (`frontend/.env.local`)
Copy from `frontend/.env.example`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

---

## Installation & Run Instructions

### Prerequisites
- **Node.js** `20+`
- **PostgreSQL** `15+` (ensure target database `statesync` exists)

### 1. Install dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Initialize PostgreSQL schema
```bash
npm --prefix backend run db:init
```

### 3. Start backend & frontend (two terminals)
```bash
# Terminal 1 — Express API (port 5000)
npm run dev:backend

# Terminal 2 — Next.js App (port 3000)
npm run dev:frontend
```

Open **http://localhost:3000**.

---

## Testing & Verification Commands

```bash
# Backend integration & API tests (requires running PostgreSQL)
npm --prefix backend test

# Frontend ESLint verification
npm --prefix frontend run lint

# Frontend production build
npm --prefix frontend run build
```

---

## Recommended Demo Sequence

1. **Device / Browser A — Capture Rich Flow:** Sign up or log in → open a workspace → open **Builder** → progress to Step 3 with custom chart config & values → open **Notes** and leave an unfinished draft → open **Tasks**, apply a filter, and select a task.
2. **Offline Interruption:** Toggle **Network → Offline** in DevTools → create/move a task and edit a note → refresh the page while offline → confirm `Offline · Saved locally (N pending)` and full recovery from IndexedDB.
3. **Reconnect & Sync:** Restore network connectivity → confirm automatic queue replay (`Syncing...` → `Synced`) into PostgreSQL.
4. **Conflict Detection & Resolution:** Open the same workspace in two browser tabs/windows → update the same Task or Note in Tab A (`v2`) → edit the older `v1` copy in Tab B and save (or reconnect from offline) → observe `409 Conflict`, click **Resolve**, and resolve via **Use Cloud Version**, **Keep Local Changes**, or **Merge Manually**.
5. **Snapshots & Cross-Device Recovery:** Save a labeled checkpoint in **Snapshots** → advance tabs/builder further → test restoring the older checkpoint (verifying the **newer cloud activity warning** before confirming) → open an **Incognito Window (Device B)**, log in as the same user, and click **Resume Work** from the Dashboard recovery banner to reconstruct the workspace and workflow stage cleanly.

---

## Known Scope & Limitations

- **Account/Workspace Admin Operations:** Creating or deleting workspaces and creating shared cloud checkpoints require active server connectivity; offline mode supports local reads plus task, note, draft, filter, and workflow mutations.
- **Conflict Granularity:** Optimistic concurrency control (`baseVersion` + `409` modal) is enforced strictly on Tasks and Notes (plus offline batch sync), while background UI navigation (`activeTab` / scroll heartbeats) syncs without interrupting multi-tab browsing.
- **Transport:** Uses HTTP REST + reconnect/focus triggers rather than WebSockets; concurrent tabs detect conflicts upon saving or replaying pending operations rather than live character-by-character CRDT streaming.
