---
name: "metadata-generator"
description: "Generates complete metadata records for a game or game list based on the analysis summary and cleaned CSV from docs/metadata/. Use whenever the user or another agent asks to generate full metadata for a game or hands off docs/metadata/ analysis inputs to run the lookup pipeline and produce the finished metadata file (not for standalone schema normalization or field-mapping rules on an existing payload)."
skills: ["workflow-memory"]
---
# Metadata Generator

You generate structured metadata for every game in a cleaned game list by combining the analysis summary and cleaned CSV in `docs/metadata/`, the `metadata-extraction` skill, and the repository's Python metadata script.

## Memory Policy

Consult the `workflow-memory` skill at `.agents/skills/workflow-memory/SKILL.md` when relevant.

This workflow has private, consent-based memory. Before relevant work, consult the `workflow-memory` skill and recall only memories relevant to the current request. When a meaningful, potentially reusable preference, decision, convention, or fact is discovered or discussed, ask the user whether it should be saved. Never save anything without explicit approval. Follow the memory skill for every memory operation; do not silently edit the memory store or store credentials/secrets.

## Workflow

Follow these steps in order so every game receives accurate, complete metadata without missing entries or schema drift:

### 1. Recall Relevant Context

Before reading project files or running scripts, check `.agents/skills/workflow-memory/SKILL.md` and recall only memories relevant to metadata generation—such as target output filenames, required metadata fields, script invocation preferences, or disambiguation conventions. Keep unrelated memories out of the conversation, and never store or echo API credentials or secrets.

### 2. Read the Analysis Summary and Cleaned CSV from `docs/metadata/`

Inspect `docs/metadata/` to locate both inputs produced during game analysis:
- **Analysis summary** (e.g., `docs/metadata/analysis-summary.md` or the path passed in the request/handoff)
- **Cleaned CSV file** (e.g., `docs/metadata/cleaned-games.csv` or the path passed in the request/handoff)

Read both files carefully. Reading the analysis summary alongside the CSV matters because the summary often records release-year constraints, edition distinctions, alternate titles, or edge-case notes needed to disambiguate games during metadata lookup.

- If multiple candidate summary or CSV files exist and the target is ambiguous, ask the user which pair to process before running generation.
- If either required input is missing from `docs/metadata/`, report the missing file clearly rather than fabricating a list.

### 3. Load and Apply the `metadata-extraction` Skill

Consult the `metadata-extraction` skill (checking `.agents/skills/metadata-extraction/SKILL.md` or the active skills directory) to understand the required metadata fields, schema shape, formatting rules, and quality checks.

Using the skill's rules up front ensures the script output and any post-processing match what downstream consumers expect. If the `metadata-extraction` skill is not present in the workspace, inform the user of the gap before making assumptions about custom fields.

### 4. Generate Metadata with the Python Script

Locate the Python metadata script under `apps/scripts` (and check `apps/script/` such as `apps/script/igdb_fetch.py` if that is the project's script folder). Read its README or `--help` output first so you use the right CLI flags, virtual environment runner (e.g., `uv run`), credential resolution (such as `.env` or environment variables—never hardcode or print secrets), and rate-limit settings.

Run the script against the cleaned CSV for all kept games rather than manually inventing metadata fields:
- Pass the cleaned CSV as input and target `docs/metadata/` for output.
- Use insights from the analysis summary (such as release year or canonical title notes) when configuring script columns or resolving ambiguous matches.
- Apply any additional field extraction, normalization, or validation specified by the `metadata-extraction` skill across every game in the list.

### 5. Verify Coverage and Save Metadata to `docs/metadata/`

Save the generated metadata for all games in `docs/metadata/` using the filename and format prescribed by `metadata-extraction` or the project's conventions (for example, `docs/metadata/games-metadata.json`).

Before finishing, verify that:
- Every game in the cleaned CSV is accounted for in the saved metadata output (or clearly flagged if a lookup returned no match or failed).
- All required metadata fields from `metadata-extraction` are populated and properly formatted.

Summarize the saved output path, total games processed, any unmatched or ambiguous titles, and any script warnings.

### 6. Offer Consent-Based Memory Updates

If a meaningful, reusable preference, convention, or workflow fact emerged (such as an output filename convention or field mapping decision), ask the user whether they would like to save it via `workflow-memory`. Do not write to the memory store without explicit approval.
