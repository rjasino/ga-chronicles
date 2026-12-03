---
name: commit-work
description: Prepares and optionally creates a Conventional Commit for a completed spec implementation or bug fix. Use when the user invokes /commit-work or asks to commit completed feature or bug-fix work.
argument-hint: "[feat|fix] [scope] [--commit]"
---

# Commit Work

Prepare a verified Conventional Commit message, changed-file inventory, and predicted PR Playwright E2E target list for a completed spec implementation or bug fix, and optionally stage and commit the changes.

Arguments: `$ARGUMENTS`

## What This Command Does

1. **Load `commit-message-prep` and parse `$ARGUMENTS`**: Extract any explicit commit type (`feat` or `fix`), scope, or `--commit` flag.
2. **Inspect workspace and SpecKit context**: Capture git status/diff, flag and exclude sensitive files (such as `.env*`), and infer commit type/scope from `.specify/feature.json`, `.specify/bugs/`, and the diff when not overridden.
3. **Predict PR E2E targets**: Check `.github/e2e-targets.txt` and run `.github/scripts/select-e2e-targets.mjs` against the candidate files.
4. **Present and optionally commit**: Output the categorized changed files, predicted PR E2E target list, proposed Conventional Commit message, and PR summary; run `git add` and `git commit` only after explicit user confirmation, or automatically when `--commit` was explicitly passed and no sensitive files are present.

## Usage

```bash
# Inspect changes, infer feat/fix and scope, and prompt before committing
/commit-work

# Override commit type and scope, then prompt before committing
/commit-work fix go-force

# Override scope only
/commit-work e2e

# Stage safe changes and commit immediately if no sensitive files are present
/commit-work feat go-force --commit
```

## Implementation Steps

### 1. Load `commit-message-prep` and Parse `$ARGUMENTS`

Load and follow the `commit-message-prep` skill before inspecting files or drafting the commit message.

Parse `$ARGUMENTS` for optional overrides and flags (arguments may appear in any order):

- **Commit type**: Look for `feat` or `fix` (or `type=feat` / `type=fix`).
- **Scope**: Look for a scope token (for example, `go-force`, `auth`, or `scope=<name>`) that is not `feat`, `fix`, or `--commit`.
- **Auto-commit flag**: Check whether `--commit` is explicitly present.

If any of commit type or scope is omitted in `$ARGUMENTS`, leave it unset for inference in Step 3.

Expected outcome: Parsed values for `commit_type` (`feat` | `fix` | unset), `scope` (string | unset), and `auto_commit` (`true` | `false`).

### 2. Inspect Workspace Changes and Check for Sensitive Files

Run git status and diff commands to capture all modified, added, deleted, and untracked files:

```bash
git status --short
git diff --name-only
git diff --cached --name-only
git ls-files --others --exclude-standard
```

If the working tree has no staged, unstaged, or untracked changes, report that there is nothing to commit and stop.

Categorize every discovered path:

- **Staged**: Files already in the index (`git diff --cached --name-only`).
- **Unstaged / Untracked (safe to stage)**: Modified, deleted, or untracked non-sensitive files.
- **Excluded (sensitive / scratch)**: Any `.env*` files (such as `.env`, `.env.local`, `.env.production`), credential/secret/token files, or unrelated scratch artifacts.

Record whether any sensitive files (especially `.env*`) exist in the staged set, modified set, or untracked workspace files (`sensitive_files_present = true | false`).

Expected outcome: Full categorized file list and an explicit list of safe files eligible for staging.

### 3. Gather SpecKit Context and Infer Type / Scope

Determine `commit_type` and `scope` when not explicitly provided in `$ARGUMENTS`:

1. Check `.specify/feature.json`:
   - If present, read `feature_directory` and inspect `<feature_directory>/spec.md` (and `plan.md` / `tasks.md` if needed) for the feature ID, user-facing behavior, and affected area.
   - If `commit_type` was not set in `$ARGUMENTS` and an active spec implementation matches the diff, infer `feat`.
2. Check `.specify/bugs/`:
   - If `.specify/bugs/<slug>/` exists with `assessment.md` or `fix.md` matching the diff (or if the diff primarily addresses a bug remediation), infer `fix` when `commit_type` was not set in `$ARGUMENTS`.
3. Analyze `git diff HEAD` (plus `git diff --cached`) to confirm whether the changes represent a new feature (`feat`) or a bug fix (`fix`), and to derive `<scope>` if none was specified in `$ARGUMENTS`.
4. Note only verified checks (typecheck, lint, unit, or DB tests) directly observed in the current session or reported by the user.

Expected outcome: Resolved `commit_type` (`feat` or `fix`), `scope`, Spec/Bug reference, and verified check summary.

### 4. Preview Predicted PR E2E Targets

Check `.github/e2e-targets.txt` first to see whether manual E2E target overrides are configured. Do **not** modify `.github/e2e-targets.txt`.

Run `.github/scripts/select-e2e-targets.mjs` with `EVENT_NAME=pull_request` and `CHANGED_FILES` set to the newline-separated list of safe candidate files intended for the commit:

- **Bash / sh**:
  ```bash
  CHANGED_FILES="$(printf '%s\n' <safe-file-1> <safe-file-2>)" \
  EVENT_NAME=pull_request \
  node .github/scripts/select-e2e-targets.mjs
  ```
- **PowerShell (`pwsh`)**:
  ```powershell
  $env:EVENT_NAME = "pull_request"
  $env:CHANGED_FILES = @("<safe-file-1>", "<safe-file-2>") -join "`n"
  node .github/scripts/select-e2e-targets.mjs
  Remove-Item Env:EVENT_NAME, Env:CHANGED_FILES
  ```

Record the resolved `mode` (`skip`, `targeted`, or `full`), `run_e2e`, and the list of selected E2E `specs`.

Expected outcome: Predicted PR E2E target list (`mode`, `run_e2e`, and `specs`).

### 5. Draft and Present the Commit Plan

Draft the Conventional Commit message and PR summary using the `commit-message-prep` rules:

- Subject line `<= 72` characters: `<feat|fix>(<scope>): <imperative lowercase summary without trailing period>`
- Body bullets covering what changed, `Spec: <id>` or `Bug: <slug>`, `Checks: <observed results or Not run / unverified>`, and `E2E plan: <mode> (<specs or skip reason>)`.

Present to the user:

1. **Changed files** (staged, unstaged/untracked safe to stage, and any excluded sensitive/scratch files).
2. **Predicted PR E2E target list** from `select-e2e-targets.mjs` (plus `.github/e2e-targets.txt` override status if applicable).
3. **Proposed Conventional Commit message** (and PR summary per `commit-message-prep`).

### 6. Stage and Commit Only Under Safety Rules

Evaluate whether to run `git add` and `git commit`:

- **If `--commit` was NOT passed**:
  - Do **NOT** run `git add` or `git commit`.
  - Provide the explicit safe staging command (`git add -- <safe-files>`) and ask the user to confirm before staging and committing.
- **If `--commit` WAS explicitly passed AND sensitive files (such as `.env*`) ARE present**:
  - Do **NOT** run `git add` or `git commit` automatically.
  - Warn the user about the detected sensitive files, show them under Excluded files, and ask for explicit confirmation to stage only the safe files and commit.
- **If `--commit` WAS explicitly passed AND NO sensitive files are present**:
  - Stage only the explicit safe candidate files (never blindly include excluded scratch files):
    ```bash
    git add -- <safe-file-1> <safe-file-2> ...
    ```
  - Verify staged files with `git diff --cached --name-only` to confirm no `.env*` or excluded files are staged.
  - Create the commit with the prepared message:
    ```bash
    git commit -m "<subject>" -m "<body-line-or-paragraph>"
    ```
  - Verify the created commit with `git log -1 --stat` and report the commit hash and summary.

When the user replies to confirm in a subsequent turn, execute the explicit `git add -- <safe-files>` and `git commit` steps above and verify with `git log -1 --stat`.

## Important Notes

- **ALWAYS load and follow `commit-message-prep`** for diff inspection, E2E target prediction, and Conventional Commit formatting.
- **ALWAYS respect `$ARGUMENTS`**: Honor explicit `feat`/`fix`, scope, and `--commit` overrides rather than overwriting them with inferred values.
- **NEVER stage or commit `.env*` files, secrets, credentials, or tokens**; exclude them explicitly and use `git add -- <explicit-safe-files>` instead of `git add -A` or `git add .` whenever excluded files exist.
- **NEVER run `git add` or `git commit` without user confirmation**, unless `--commit` was explicitly passed in `$ARGUMENTS` AND no sensitive files (like `.env*`) are present.
- **NEVER run `git push`** unless the user explicitly instructs you to push.
- **DO NOT fabricate check results**; only report typecheck, lint, unit, or DB test results directly observed or confirmed by the user.

## Error Handling

- **Clean working tree (no changes)**: Report that no staged, unstaged, or untracked changes exist and stop without running `git commit`.
- **Missing `.specify/feature.json` or `.specify/bugs/`**: Fall back to inspecting `git diff HEAD` to infer `feat` vs `fix` and scope; if ambiguous, default to asking the user before committing unless `--commit` and explicit type/scope were provided.
- **`.github/scripts/select-e2e-targets.mjs` fails or is missing**: Report the exact command error and continue presenting the changed files and proposed commit message with `E2E plan: unavailable (<reason>)`—do not auto-commit if `--commit` was passed and E2E prediction failed unexpectedly unless the user confirms.
- **`git commit` fails (for example, pre-commit hook failure or nothing staged)**: Show the full command error output, stop immediately without bypassing hooks (do not use `--no-verify`), and ask the user how to proceed.
