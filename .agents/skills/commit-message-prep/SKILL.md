---
name: "commit-message-prep"
description: "Generates a Conventional Commit message and PR summary for a completed spec implementation or bug fix. Use when the user or agent needs a commit message, wants to review staged/unstaged changes before committing, or has just finished /speckit-implement or /speckit-bug-fix."
---
# Commit Message Prep

Inspect current workspace changes, active SpecKit context, and CI Playwright E2E target selection to prepare a verified Conventional Commit message and PR summary ready for user confirmation.

## Workflow

### 1. Inspect workspace changes
Run these git commands to capture the full working tree state (modified, added, deleted, and untracked files):

```bash
git status --short
git diff --name-only
git diff --cached --name-only
```

Review every listed path before drafting or suggesting staging commands:
- Separate already-staged changes from unstaged and untracked files so the user can see exactly what would be committed.
- Flag and **exclude** any `.env*` files, credentials, tokens, or unrelated scratch/temp artifacts from suggested `git add` commands so secrets and noise are never committed accidentally.

### 2. Gather SpecKit context
Determine the change's intent and reference identifier from active SpecKit artifacts:
- **Feature implementations**: Check `.specify/feature.json` (if present) for `feature_directory` under `specs/`, then read `<feature_directory>/spec.md` (and `tasks.md` or `plan.md` if needed for scope) to capture the feature ID, user-facing behavior, and scope.
- **Bug fixes**: Check `.specify/bugs/<slug>/` (if present) for `assessment.md` and `fix.md` (or any referenced bug assessment/fix report) to capture the root cause, remediation, and bug slug.
- **Workflow/tooling or general changes**: If neither an active feature spec nor a bug report applies, derive the scope and summary directly from the git diff.

Also note any verified checks (such as typecheck, lint, unit, or DB tests) that were actually run in the current session or reported by the user. Do not claim checks passed unless you directly observed their results.

### 3. Preview CI Playwright E2E targets
Check `.github/e2e-targets.txt` first to see whether manual E2E overrides are set. Do **not** modify `.github/e2e-targets.txt` unless the user explicitly asks to override auto-detection.

Next, preview what CI will run for the changed files using `.github/scripts/select-e2e-targets.mjs`. Because `select-e2e-targets.mjs` splits `CHANGED_FILES` on newlines (`\r?\n`), pass newline-separated paths:

- **Bash / sh**:
  ```bash
  CHANGED_FILES="$(git diff --name-only; git diff --cached --name-only; git ls-files --others --exclude-standard | sort -u)" \
  EVENT_NAME=pull_request \
  node .github/scripts/select-e2e-targets.mjs
  ```
- **PowerShell (pwsh)**:
  ```powershell
  $env:EVENT_NAME = "pull_request"
  $env:CHANGED_FILES = ((git diff --name-only) + (git diff --cached --name-only) + (git ls-files --others --exclude-standard) | Sort-Object -Unique) -join "`n"
  node .github/scripts/select-e2e-targets.mjs
  Remove-Item Env:EVENT_NAME, Env:CHANGED_FILES
  ```

Alternatively, pass an explicit newline-separated list in `CHANGED_FILES="..."` matching the files intended for the commit. Record the resolved `mode` (`skip`, `targeted`, or `full`), `run_e2e`, and any selected `specs`.

### 4. Draft the Conventional Commit message and PR summary
Follow these formatting rules:

- **Subject line (`<= 72` characters)**:
  - `feat(<scope>): <summary>` for spec implementations
  - `fix(<scope>): <summary>` for bug fixes
  - `chore(<scope>): <summary>` for workflow, CI, or tooling updates
  - Keep `<summary>` in imperative, lowercase mood without a trailing period.
- **Commit body**:
  - Concise bullet points summarizing what changed and why.
  - Spec or bug reference (for example, `Spec: 018-goty-call-mechanic` or `Bug: <slug>`).
  - Verified checks (typecheck, lint, unit/DB tests—list only observed results, or note `Not run / unverified` if none were run).
  - Targeted E2E plan from `select-e2e-targets.mjs` (mode and spec list, or `skip` for docs/specs/unit-only changes).
- **PR summary**:
  - Short overview of the change, SpecKit/bug reference, key file groups changed, verification status, and the CI E2E plan.

### 5. Present for confirmation and follow safety rules
Before running any commit command:
- Present the categorized file list (staged, unstaged/untracked to stage, and any excluded `.env*`/credentials/scratch files).
- Provide a safe `git add -- <explicit-files>` suggestion if files still need staging (never `git add -A` or `git add .` when excluded/untracked scratch or `.env*` files exist).
- Show the proposed Conventional Commit message and PR summary, then ask the user to confirm before running `git commit`.
- **Never** run `git commit` without explicit user confirmation.
- **Never** run `git push` unless the user explicitly asks you to push.

## Output Template

ALWAYS structure the response clearly using this layout:

````markdown
## Workspace Changes
- **Staged**: ...
- **Unstaged / Untracked (safe to stage)**: ...
- **Excluded (sensitive / scratch — do not stage)**: ... (omit if none)

Suggested staging command (if needed):
```bash
git add -- <safe-file-1> <safe-file-2>
```

## Proposed Commit Message
```text
<type>(<scope>): <imperative summary <= 72 chars>

- <what changed>
- Spec: <feature-id-or-bug-ref>
- Checks: <observed typecheck / lint / unit / db test results>
- E2E plan: <mode> (<selected specs or skip reason>)
```

## Proposed PR Summary
### Summary
- <1-3 concise bullets on behavior/fix and motivation>
- Reference: `<Spec or Bug ID>`

### Verification & E2E Plan
- **Checks**: <observed checks>
- **CI E2E (`select-e2e-targets.mjs`)**: `mode=<mode>`, `run_e2e=<true|false>`, specs: `<list or none>`

---
Reply to confirm if you want me to stage these files and run `git commit` with this message (I will not push unless you explicitly ask).
````

## Example

**Scenario:** Active feature `specs/018-goty-call-mechanic/spec.md`, modified `apps/web/src/components/go-force/call-panel.tsx` and `apps/web/tests/unit/call-mechanic.test.ts`, typecheck + unit tests passed, `select-e2e-targets.mjs` returned `mode=targeted` with `tests/e2e/go-force-live-player.spec.ts`.

```text
feat(go-force): add GOTY call mechanic controls to live panel

- Add call trigger action and state handling in the Go Force live panel
- Add unit coverage for call state transitions
- Spec: 018-goty-call-mechanic
- Checks: typecheck passed; unit tests passed (call-mechanic.test.ts)
- E2E plan: targeted (tests/e2e/go-force-live-player.spec.ts)
```
