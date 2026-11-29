---
name: process-game
description: Processes a game based on the analysis summary and generates metadata. Use when the agent needs to process a game and generate metadata for it.
argument-hint: [csv-file-or-criteria]
---

# Process Game

Orchestrate the end-to-end game processing workflow: verify the source CSV file in `docs/`, delegate game analysis and summarization to the `game-analyzer` agent, and pass the resulting brief summary to the `metadata-generator` agent to produce structured metadata for each game.

Arguments: `$ARGUMENTS`

## What This Command Does

1. **Validate inputs**: Parse `$ARGUMENTS` and verify that the required source CSV file exists in `docs/`.
2. **Analyze games**: Invoke the `game-analyzer` agent to clean the CSV, evaluate games against criteria, and generate a brief analysis summary (along with a cleaned CSV) in `docs/metadata/`.
3. **Generate metadata**: Pass the brief summary and analysis outputs to the `metadata-generator` agent to generate structured metadata for each qualifying game.
4. **Report outcomes**: Summarize processed counts, output file paths, and any unresolved gaps.

## Usage

```bash
# Process using the CSV in docs/ with default or interactive criteria
/process-game

# Specify a CSV filename and filtering criteria
/process-game docs/annual-games-2026.csv "2026 PC and console releases only"

# Focus on specific criteria or a single game entry
/process-game "include only indie RPGs from annual-games-2026.csv"
```

## Implementation Steps

### 1. Parse Arguments and Check for the Required CSV File in `docs/`

Inspect `$ARGUMENTS` for any user-supplied CSV filename/path, target game, or filtering criteria.

Check the `docs/` directory for the required CSV file (for example, `docs/*.csv` or the specific filename referenced in `$ARGUMENTS`):

- **If `$ARGUMENTS` names a specific CSV file**:
  - Verify that `docs/<filename>` (or the exact path under `docs/`) exists.
  - If that file does not exist, stop and ask the user to provide the CSV file in `docs/` before continuing.
- **If `$ARGUMENTS` does not name a specific CSV file**:
  - Inspect `docs/` for `.csv` files.
  - If **no `.csv` file exists** in `docs/`: stop immediately and ask the user to provide the required CSV file in the `docs/` folder (do not fabricate sample data or proceed without it).
  - If **one `.csv` file exists** in `docs/`: select it as the required source CSV.
  - If **multiple `.csv` files exist** in `docs/`: select the primary game list CSV if unambiguous from context, or ask the user which CSV file in `docs/` to process.

Expected outcome: A verified, readable CSV file path inside `docs/` and clear criteria (either from `$ARGUMENTS` or noted for `game-analyzer` to confirm).

### 2. Invoke `game-analyzer` Agent

Delegate CSV cleanup and game evaluation to the `game-analyzer` agent.

Pass the following context to `game-analyzer`:
- The verified source CSV file path in `docs/`.
- Any criteria, target game filters, or output instructions extracted from `$ARGUMENTS` (if none were provided, instruct `game-analyzer` to apply saved workflow preferences or confirm criteria as needed).

Require `game-analyzer` to:
1. Clean and normalize the CSV data from `docs/`.
2. Analyze the games in the CSV file.
3. Save the cleaned CSV and a **brief analysis summary** in `docs/metadata/`.
4. Return the brief analysis summary along with the exact paths to the saved summary file and cleaned CSV file.

Before moving to Step 3, verify that `game-analyzer` returned:
- A brief analysis summary of the analyzed games.
- The exact path to the saved analysis summary in `docs/metadata/`.
- The exact path to the cleaned CSV in `docs/metadata/`.

If `game-analyzer` reports zero qualifying games, present the brief summary to the user and stop rather than invoking metadata generation on an empty set.

### 3. Invoke `metadata-generator` Agent with the Brief Summary

Use the brief analysis summary returned by `game-analyzer` to invoke the `metadata-generator` agent.

Pass the following context to `metadata-generator`:
- The **brief analysis summary** (both the summary content/key findings and its file path in `docs/metadata/`).
- The exact path to the cleaned CSV produced by `game-analyzer` in `docs/metadata/`.
- Any relevant output format, filename, or game-specific requirements from `$ARGUMENTS`.

Require `metadata-generator` to:
1. Read the analysis summary and cleaned CSV from `docs/metadata/`.
2. Generate complete, structured metadata for every qualifying game using the `metadata-extraction` workflow.
3. Reconcile unmatched or ambiguous entries against the brief analysis summary so no qualifying game is silently dropped.
4. Save the finalized metadata output in `docs/metadata/` and report all output file paths and coverage counts.

### 4. Verify and Report Final Results

After `metadata-generator` finishes, confirm the deliverables in `docs/metadata/` and present a concise final report to the user:

```markdown
## Process Game Results

- **Source CSV**: `<docs/...csv>`
- **Analysis Summary**: `<docs/metadata/...md>`
- **Cleaned CSV**: `<docs/metadata/...csv>`
- **Generated Metadata**: `<docs/metadata/...json>`
- **Summary**: `<total analyzed / qualifying games / metadata coverage and any remaining gaps>`
```

## Important Notes

- **ALWAYS check `docs/` for the required CSV file first**—never invoke `game-analyzer` without confirming the CSV exists, and never invent placeholder CSV entries.
- **ALWAYS delegate to `game-analyzer` and `metadata-generator`** in sequence rather than bypassing them manually.
- **ALWAYS pass the brief analysis summary** (plus the cleaned CSV path) from `game-analyzer` to `metadata-generator` so disambiguation notes and filtering context are preserved.
- **DO NOT silently drop games** between analysis and metadata generation; flag any unresolved entries explicitly.

## Error Handling

- **Missing CSV in `docs/`**: Stop before Step 2 and ask the user to add or provide the required CSV file in `docs/`.
- **Ambiguous criteria or multiple CSVs**: Ask the user to clarify which CSV file in `docs/` or which filtering criteria to apply before proceeding.
- **`game-analyzer` fails or produces no summary**: Report the exact failure or missing deliverable and stop without calling `metadata-generator`.
- **`metadata-generator` fails or has partial coverage**: Report the error details, which games succeeded vs. failed reconciliation, and ask the user how to proceed.
