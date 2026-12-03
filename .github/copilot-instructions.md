# GitHub Code Review Guidelines

When reviewing pull requests in this repository, apply these checks across both `apps/web/` and `supabase/`:

## Database & Supabase (`supabase/migrations/`, `supabase/tests/`)
- **RLS & Secrecy**: Every new table MUST enable Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) and define explicit `SELECT` (and mutation, if applicable) policies. Secret/pending player submissions (votes, GOTY Calls) MUST NOT be readable by other players before the relevant pack or ballot closes.
- **RPC Safety**: All `SECURITY DEFINER` functions MUST include `SET search_path = ''`, qualify all table/function references with `public.`, validate `auth.uid()` and role/participant permissions, and explicitly `REVOKE ALL ... FROM PUBLIC` and `GRANT EXECUTE ... TO authenticated` (or `anon` only when intentionally public).
- **Signature Changes**: Modifying an existing RPC's parameter list MUST `DROP FUNCTION IF EXISTS` with the old signature before `CREATE OR REPLACE FUNCTION` to avoid ambiguous PostgreSQL function overloads.
- **Concurrency & Idempotency**: State-changing RPCs (closing packs, closing ballots, spending single-use tokens) MUST lock parent rows (`FOR UPDATE`) and guard against duplicate execution.
- **Migration Hygiene**: Never edit already-applied migrations; add a new sequentially numbered migration file.

## Web Application (`apps/web/`)
- **Server Boundaries**: Keep `SUPABASE_SERVICE_ROLE_KEY` and server-only helpers (`@/lib/env`, `@/lib/error-logging`) out of `"use client"` components.
- **Validation & Error Handling**: Validate all Server Action inputs with Zod (`schemas.ts`) and map known domain errors cleanly via `messages.ts` / `withKnownGoForceFailure`.
- **Testing**: New domain rules, schemas, server actions, queries, and UI behaviors should include corresponding unit tests in `apps/web/tests/unit/`.
- **Targeted PR E2E (`.github/e2e-targets.txt`)**: PRs may list relevant `tests/e2e/*.spec.ts` files in `.github/e2e-targets.txt` to run only those Playwright specs before merge; check that listed paths exist and avoid leaving unrelated specs in `.github/e2e-targets.txt` when merging to `main`.
