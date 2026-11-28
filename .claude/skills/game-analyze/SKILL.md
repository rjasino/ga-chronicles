---
name: "game-analyze"
description: "Evaluates a single game or game entry against target-year eligibility and reception criteria—including early-access graduates, spin-offs, expansions, and remakes vs. ports/remasters, plus controversies, niche/cult appeal, and critic-versus-fan splits or polarized reactions. Use whenever the user or an agent asks to analyze, assess, or check whether a specific game qualifies (without needing to clean a CSV file) and sum up its eligibility/reception or provide a brief summary or concise 2–3 sentence write-up."
---
# Game Analyze

Evaluate a single game—or each entry in a cleaned CSV list passed by `game-analyzer`—for target-year eligibility and notable reception/community dynamics, and produce a concise 2–3 sentence summary or write-up (plus off-list recommendations when reviewing a CSV list).

## Workflow

### 1. Identify the Game(s) and Target Criteria
- **Single-game evaluation**: If evaluating a specific game from a user prompt or agent step, identify the title and target year directly without requiring a CSV file, and verify its release status, edition type, and reception details.
- **CSV list evaluation**: If evaluating a CSV list (such as from `game-analyzer`), locate and read the CSV file, identify the target year from the user's request, CSV metadata/columns, or filename, and verify any rows missing release status, edition type, or reception details before filtering or summarizing.

### 2. Filter and Check Release and Edition Eligibility
Determine whether the game (or each entry in the list) qualifies as a genuine target-year release so the final summary reflects what actually defined that year:
- **Target year only**: Include only games released in the target year.
- **Exclude**: Mark as ineligible / remove re-releases, titles still in early access, ports, and remasters.
- **Early access graduates**: If a game first launched in early access earlier but received its full 1.0 release in the target year, **mark it eligible / keep it**.
- **Remakes, expansions, and spin-offs**: Standalone spin-offs, remakes, and major expansions released in the target year are accepted—**mark them eligible / keep them**.

### 3. Analyze Reception and Community Dynamics
For the qualifying game (or each game remaining on the list), evaluate it against the following criteria where applicable:
- **Niche following**: Identify games with a niche or cult following and check how their fans received them.
- **Controversies**: Keep controversial games eligible/in the list and clearly identify the source of the controversy.
- **Critic vs. fan divide**: Note polarized reactions—including games loved by fans but disliked by critics, as well as games praised by critics but disliked by fans—or hype-driven discourse.

### 4. Identify Off-List Recommendations (CSV Lists Only)
- When reviewing a CSV list, check for notable games from the target year that are missing from the CSV (for example, overlooked standouts, strong niche titles, major expansions/remakes, or significant critic-vs-fan/controversial releases).
- Select strong candidates worth including and note the key details explaining why each belongs.
- Skip this step when evaluating a single standalone game unless the user asks for recommendations.

## Output Format

- **Single Game**: Provide a concise **2–3 sentence** summary or write-up stating its target-year eligibility (or ineligibility), relevant release context (e.g., full release out of early access, remake, expansion, or spin-off), and applicable reception/community points (niche appeal, specific controversy, or critic-vs-fan split).
- **CSV Game List**: Present the final analysis clearly in two parts:

1. **Game Summaries**
   - Provide a brief summary for each qualifying game in the list using **2–3 short sentences** per game.
   - Include relevant release context (e.g., full release out of early access, remake, expansion, or spin-off) and the applicable analysis points (niche fan reception, specific controversy, or critic-vs-fan split).

2. **Recommendations (Not on the List)**
   - At the end of the brief summaries, add a short, concise list of recommended games that were not in the CSV.
   - For each recommendation, include the essential details and briefly explain why it is worth including.

### Example Structure

```markdown
## Game Summaries

- **Game A**: Released in full during the target year after leaving early access, this tactical RPG built a dedicated niche following. Fans praised its deep combat systems and replayability despite modest mainstream awareness.
- **Game B**: This major expansion drew polarized reactions upon launch. While critics praised its presentation and ambition, fans criticized monetization changes and technical issues at release.

## Recommendations (Not on the List)

- **Game C** *(Target Year, Action RPG)*: Worth including for its strong word-of-mouth fan reception despite mixed critic reviews, making it a notable omission from the list.
```
