# Routing Eval Results

- Workflow: `ga-chronicles-go-force`
- Generator: `antigravity`
- Evaluated harness: `antigravity`
- Harnesses: `claude-code, opencode, codex, antigravity`
- Eval model: `harness default`
- Generator model: `gemini-4-hydrogen-high`
- Excluded routes: `skill/speckit-*, skill/eval-creator, skill/command-creator, skill/skill-creator, skill/frontend-design, skill/awd-command-memory, skill/awd-command-process-game, skill/workflow-memory, command/memory`
- Run at: `2026-11-28T18:24:24Z`
- Cases: `37` total, `37` passed, `0` failed

## Status

All 37 routing cases completed successfully.

## All Cases

| Case | Status | Expected | Actual |
| --- | --- | --- | --- |
| game-analyzer-direct-1 | PASS | agent/game-analyzer | agent/game-analyzer |
| game-analyzer-direct-2 | PASS | agent/game-analyzer | agent/game-analyzer |
| game-analyzer-direct-3 | PASS | agent/game-analyzer | agent/game-analyzer |
| metadata-generator-direct-1 | PASS | agent/metadata-generator | agent/metadata-generator |
| metadata-generator-direct-2 | PASS | agent/metadata-generator | agent/metadata-generator |
| metadata-generator-direct-3 | PASS | agent/metadata-generator | agent/metadata-generator |
| game-analyze-direct-1 | PASS | skill/game-analyze | skill/game-analyze |
| game-analyze-direct-2 | PASS | skill/game-analyze | skill/game-analyze |
| game-analyze-direct-3 | PASS | skill/game-analyze | skill/game-analyze |
| metadata-extraction-direct-1 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| metadata-extraction-direct-2 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| metadata-extraction-direct-3 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| process-game-direct-1 | PASS | command/process-game | command/process-game |
| process-game-direct-2 | PASS | command/process-game | command/process-game |
| process-game-direct-3 | PASS | command/process-game | command/process-game |
| game-analyzer-indirect-1 | PASS | agent/game-analyzer | agent/game-analyzer |
| game-analyzer-indirect-2 | PASS | agent/game-analyzer | agent/game-analyzer |
| metadata-generator-indirect-1 | PASS | agent/metadata-generator | agent/metadata-generator |
| metadata-generator-indirect-2 | PASS | agent/metadata-generator | agent/metadata-generator |
| game-analyze-indirect-1 | PASS | skill/game-analyze | skill/game-analyze |
| game-analyze-indirect-2 | PASS | skill/game-analyze | skill/game-analyze |
| metadata-extraction-indirect-1 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| metadata-extraction-indirect-2 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| game-analyzer-disambiguation-1 | PASS | agent/game-analyzer | agent/game-analyzer |
| game-analyzer-disambiguation-2 | PASS | agent/game-analyzer | agent/game-analyzer |
| metadata-generator-disambiguation-1 | PASS | agent/metadata-generator | agent/metadata-generator |
| metadata-generator-disambiguation-2 | PASS | agent/metadata-generator | agent/metadata-generator |
| game-analyze-disambiguation-1 | PASS | skill/game-analyze | skill/game-analyze |
| game-analyze-disambiguation-2 | PASS | skill/game-analyze | skill/game-analyze |
| metadata-extraction-disambiguation-1 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| metadata-extraction-disambiguation-2 | PASS | skill/metadata-extraction | skill/metadata-extraction |
| process-game-disambiguation-1 | PASS | command/process-game | command/process-game |
| none-small-talk-1 | PASS | none | none |
| none-general-knowledge-1 | PASS | none | none |
| none-coding-1 | PASS | none | none |
| none-database-1 | PASS | none | none |
| none-general-advice-1 | PASS | none | none |
