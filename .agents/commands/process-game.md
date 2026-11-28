---
name: process-game
description: Processes a game based on the analysis summary and generates metadata. Use when the agent needs to process a game and generate metadata for it.
argument-hint: [csv-file-or-criteria]
---

# Process Game

Analyze a game list CSV in `docs/`, produce a cleaned list and brief analysis summary with the `game-analyzer` agent, and generate complete game metadata using the `metadata-generator` agent.

## Arguments

Arguments passed by the user: `$ARGUMENTS`

- Interpret `$ARGUMENTS` as an optional CSV filename/path (e.g., `docs/annual-games-2026.csv`), a specific game title or filter criteria (e.g., target release year, edition rules), or both.
- If `$ARGUMENTS` is empty, inspect `docs/` for available CSV files and proceed with default analysis criteria.

## What This Command Does

1. **Verify source CSV**: Check `docs/` (or the path specified in `$ARGUMENTS`) for the required game list CSV file, and ask the user to provide one if missing.
2. **Analyze games**: Invoke the `game-analyzer` agent to clean, filter, and evaluate the CSV entries and generate a brief analysis summary and cleaned CSV in `docs/metadata/`.
3. **Generate metadata**: Pass the brief analysis summary and cleaned CSV path to the `metadata-generator` agent to produce structured metadata for each kept game in `docs/metadata/`.
4. **Report results**: Summarize the analysis summary, generated metadata file path, total games processed, and any warnings or unmatched titles.

## Usage

```bash
# Auto-detect the CSV file in docs/ and process all games
/process-game

# Specify a CSV file and/or analysis criteria
/process-game docs/annual-games-2026.csv include only 2026 releases
```

## Implementation Steps

When this command is invoked, execute the following steps in order:

### 1. Check for the Required CSV File in `docs/`

Inspect the `docs/` directory for `.csv` files (and check any explicit CSV path provided in `$ARGUMENTS`).

- **If a specific CSV path is provided in `$ARGUMENTS`**:
  - Verify that the file exists and is readable.
  - If it does not exist, fall back to checking `docs/` or inform the user that the specified path was not found and ask them to provide the CSV file.
- **If no CSV path is provided in `$ARGUMENTS`**:
  - List `.csv` files directly inside `docs/` (excluding generated outputs under `docs/metadata/`).
  - If exactly one source CSV file exists (e.g., `docs/annual-games-2026.csv`), select it as the input file.
  - If multiple source CSV files exist and `$ARGUMENTS` does not disambiguate which one to process, list the candidates and ask the user which CSV file to use before proceeding.
- **If no source CSV file is available in `docs/`**:
  - Stop immediately, clearly report that no source CSV file was found in `docs/`, and ask the user to provide or place the CSV file in `docs/` before re-running `/process-game`.

### 2. Invoke `game-analyzer` to Analyze Games and Generate a Brief Summary

Delegate game cleaning and evaluation to the `game-analyzer` agent using `invoke_subagent` with `TypeName="game-analyzer"`.

Include in the subagent prompt:
- The verified source CSV file path in `docs/`.
- Any criteria, game focus, or constraints extracted from `$ARGUMENTS`.
- Explicit instructions to:
  1. Clean and normalize the CSV entries.
  2. Evaluate the games against the criteria using the `game-analyze` skill.
  3. Save the cleaned CSV (e.g., `docs/metadata/cleaned-games.csv`) and the brief analysis summary (e.g., `docs/metadata/analysis-summary.md`) inside `docs/metadata/`.
  4. Return the brief analysis summary along with the exact saved file paths for both the summary and the cleaned CSV.

Wait for `game-analyzer` to finish before proceeding. Verify that both the brief analysis summary and the cleaned CSV file path were returned and exist on disk.

### 3. Invoke `metadata-generator` Using the Brief Summary

Delegate metadata generation to the `metadata-generator` agent using `invoke_subagent` with `TypeName="metadata-generator"`.

Include in the subagent prompt:
- The brief analysis summary returned by `game-analyzer` (including release-year constraints, edition distinctions, alternate titles, or disambiguation notes).
- The exact file paths to the saved analysis summary and cleaned CSV in `docs/metadata/`.
- Any relevant game-specific instructions from `$ARGUMENTS`.
- Explicit instructions to generate complete, validated metadata for every game in the cleaned list and save the output in `docs/metadata/` (e.g., `docs/metadata/games-metadata.json`).

Wait for `metadata-generator` to finish before reporting completion.

### 4. Report Results

Present a concise final summary to the user containing:
- **Source CSV**: Path to the input CSV file in `docs/`.
- **Analysis Summary**: Key counts (reviewed, kept, excluded) and path to the saved summary file in `docs/metadata/`.
- **Generated Metadata**: Path to the saved metadata file in `docs/metadata/`, total games processed, and any unmatched titles or script warnings.

## Important Notes

- **ALWAYS check `docs/` for the CSV file first** before invoking any agent.
- **DO NOT fabricate game lists, summaries, or metadata** if the CSV file or upstream outputs are missing.
- **DO NOT bypass `game-analyzer` or `metadata-generator`** by manually performing their work directly; keep each stage delegated to its specialized agent.
- **Pass the full brief summary and exact `docs/metadata/` file paths** from `game-analyzer` into `metadata-generator` so disambiguation notes are preserved.

## Error Handling

- **Missing CSV in `docs/`**: Stop at Step 1 and ask the user to provide the CSV file in `docs/`.
- **`game-analyzer` fails or omits outputs**: Report the failure or missing output files (`docs/metadata/` summary or cleaned CSV) and ask the user how to proceed; do not invoke `metadata-generator` without valid analysis outputs.
- **`metadata-generator` fails or reports unmatched games**: Surface the exact error, warnings, or unmatched titles to the user along with any partial output paths.

## When to Stop

- **SUCCESS**: Stop once `game-analyzer` has produced the brief analysis summary and cleaned CSV, `metadata-generator` has generated metadata for each game in `docs/metadata/`, and the final report has been shared with the user.
- **BLOCKED**: Stop immediately and ask the user if the required CSV file is missing from `docs/`, multiple ambiguous CSV files exist, or either agent reports a blocking error.
