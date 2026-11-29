---
name: "game-analyze"
description: "Analyzes a game based on user criteria. Use when the agent needs to analyze a game and provide a brief summary."
---
# Game Analyze

Analyze a CSV list of games against release-eligibility and reception criteria, produce a concise summary for each qualifying game, and recommend notable missing titles.

## Workflow

### 1. Read the CSV and establish the target year
Read the CSV file containing the list of games to analyze. If the data contains formatting issues (blank lines, extra whitespace, single-line comma-separated values, or duplicates), normalize it before evaluating entries so no title is skipped or misread.

Confirm the **target year** (and any extra user criteria) from the user's prompt, memory/project context, or CSV metadata. If the target year is missing and cannot be inferred from context, ask or note the gap clearly before filtering.

### 2. Filter games by release eligibility
Evaluate each game against the target year and release-type rules. Applying these rules consistently keeps the final list focused on substantial new releases for the target year rather than minor repackages:

| Release Category | Action | Notes |
| --- | --- | --- |
| Original full release in target year | **Keep** | Must release within the target year. |
| Early Access -> full (1.0) release in target year | **Keep** | Include if it first launched in Early Access earlier and reached full release by/in the target year. |
| Remake or expansion in target year | **Keep** | Substantial new builds and major expansions qualify. |
| Early Access (still not full release) | **Remove** | Exclude if it has not reached full release by/in the target year. |
| Re-release, port, or remaster | **Remove** | Exclude repackaged, ported, or remastered editions. |
| Released outside target year | **Remove** | Exclude games whose qualifying release did not occur in the target year. |

If a title's release date or release type (for example, remake vs. remaster, or Early Access graduation date) is ambiguous, note the ambiguity briefly rather than silently guessing.

### 3. Analyze reception, niche appeal, and controversy
For every qualifying game, examine its reception and community footprint across these dimensions:
- **Niche following**: Identify titles with a dedicated or niche fanbase and summarize how fans actually received the game.
- **Controversies**: Keep controversial games that meet the release criteria and clearly identify what sparked the controversy (such as launch issues, monetization, creative shifts, or community backlash).
- **Critic vs. fan divide**: Highlight games that are loved by fans yet disliked by critics, as well as games praised by critics yet poorly received by fans, noting the main reason for the split.

### 4. Generate brief summaries
Write a brief summary for each game in the qualifying list using **2–3 short sentences**. Each summary should concisely cover:
1. Release context (target-year release status—such as full launch, Early Access graduation, remake, or expansion).
2. Key analysis points (reception, niche fanbase reaction, controversy, or critic-vs-fan split).

Keep language direct and grounded in verifiable facts. If excluded titles are listed for transparency, keep them in a brief separate note so they do not clutter the game summaries.

### 5. Recommend games missing from the list
At the end of the brief summary, add a short, concise **Recommendations** section for games that are **not** on the CSV list but are worth including.
- Ensure each recommended game satisfies the same target-year and release-type eligibility rules.
- For each recommendation, explain in 1–2 short sentences why it belongs on the list (for example, major target-year release, standout niche reception, notable controversy, or a sharp critic-vs-fan divide).

## Output Structure

Use a clean, scannable layout like this:

```markdown
## Game Analysis Summary (<Target Year>)

### Included Games
- **<Game Title>** (<Release Type, e.g., Full Release / 1.0 Graduation / Remake / Expansion>): <2–3 short sentences covering the game, fan/critic reception, niche appeal, and any controversy or critic-vs-fan divide.>

### Removed / Ineligible Games (Optional Brief Note)
- **<Game Title>**: Removed (<reason: port / remaster / re-release / still in Early Access / outside target year>).

### Recommended Additions (Not on Original List)
- **<Game Title>**: <Short, concise explanation of why it meets the criteria and is worth including.>
```
