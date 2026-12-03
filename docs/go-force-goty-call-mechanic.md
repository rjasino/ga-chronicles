# Go Force GOTY Call: Proposed Mechanic

**Status:** Proposed for design review  
**Pairs with:** [Go Force v2 TCG Pack Plan](go-force-v2-tcg-pack-plan.md)

## Goal

Add a once-per-session wager that makes pack reveals tense and can affect the final GOTY result, without making ordinary `Go` votes less meaningful. The wager should reward timing and reading the room, while leaving the final tally easy to explain.

## Recommended rule: GOTY Call

Every participating voter starts the session with one unused **GOTY Call** token. During a pack vote, a voter may secretly attach their Call to one card they are voting `Go` on. A voter may make at most one Call in a pack. Calls are revealed together when the pack closes.

Resolve all Calls in that pack as one reveal:

| Calls submitted in the pack | Result |
| --- | --- |
| None | No effect. |
| Exactly one | The Call succeeds. Spend that player's token and put one **GOTY Endorsement** on the chosen game. |
| Two or more | The Calls clash. Cancel every Call in the pack, spend no tokens, and place no Endorsements. |

The clash applies even when callers chose different cards. It creates a shared timing game: a Call is strongest when used alone, so players must decide whether to commit now or save it for a later reveal.

### What an Endorsement does

An Endorsement follows its game through later rounds. It does not change pack advancement, consume a `Go` from the player's round budget, or protect a game from elimination. If the game reaches the Final Ballot, each Endorsement on it adds **one bonus point** to its final tally. If the game is eliminated, its Endorsement has no effect; the accepted Call remains spent.

At the Final Ballot, a voter with an unused token may make a GOTY Call for one finalist, separate from their ordinary ballot choice. Resolve those final-ballot Calls together using the same rule: one Call succeeds and adds one bonus point; two or more clash and are all refunded. This gives players who saved their Call a final chance to influence the result.

The result page should show the ordinary ballot total and GOTY Endorsements separately, as well as the combined total. GOTY Calls do not break ties: tied top combined totals remain co-winners under the existing rule.

## Why this creates useful tension

- **Use it early:** A lone Call can bank a bonus for a promising game, but that game may be eliminated before the final.
- **Wait:** A later pack or Final Ballot reduces the risk of backing an eliminated game, but other voters may Call at the same reveal and cancel the effect.
- **Coordinate without certainty:** Players may talk about a Call, but hidden submissions mean nobody can know whether another player followed through until the reveal.
- **Keep the main game intact:** Calls add a visible final-tally modifier; they do not bypass the `Go`/`No-go` advancement rules.

## Examples

1. **A solo Call lands.** Maya Calls *Starfall* during a Round 1 pack, and nobody else Calls. Maya's token is spent and *Starfall* gets an Endorsement. If it reaches the Final Ballot, that is one bonus point.
2. **The pack becomes a standoff.** Maya Calls *Starfall* and Lee Calls *Castle Circuit* in the same pack. Both Calls cancel, both tokens stay available, and neither game gets an Endorsement. Their regular `Go` votes still count normally.
3. **An early favorite falls short.** A Call on *Starfall* succeeds, but the game is eliminated in Round 2. The token stays spent and no final point is awarded. The result history can still show the Call and where it was made.
4. **A late Call changes the winner.** The regular Final Ballot is 4–3. One successful Call for the trailing finalist makes the combined tally 4–4, resulting in co-winners under the existing tie rule.

## Operating details

- Only joined, Active voters may submit a Call for an open pack. Spectators cannot Call.
- A Call is submitted as part of the same lock-in as the player's pack choices, remains hidden until close, and can be edited or withdrawn while that pack is open.
- A player cannot Call a card unless they also vote `Go` for that card. In the Final Ballot, a Call may target any finalist and may differ from the player's ordinary ballot choice.
- A successful Call is irreversible and spends the token. A clash is not a spend; players whose Calls clashed may try again in a later pack or the Final Ballot.
- A voter who becomes Away before pack close is treated according to the pack's existing Active/Away close rules; their locked Call is included only if their submission is included in that close.
- Reconnects and repeated submissions must preserve one current Call per voter per open pack, and one successful Call per voter per session.
- The reveal history records the pack, caller, target, and outcome (success or clash). Public results show successful Endorsements and their source round; the live reveal may show caller names if the session's existing vote-reveal policy allows it.

## Tuning knobs for a playtest

Start with **one bonus point per successful Call**, no cap on Endorsements per finalist, and no tie-break effect. This is the easiest version to teach and keeps the once-per-player token as the only limit. If testing shows early Calls are too risky or bonus stacking is too strong, adjust one variable at a time:

- **Gentler risk:** If a Called game is eliminated, return the token at the start of the next round. This weakens the wager and is not recommended for the first playtest.
- **Lower bonus ceiling:** Count at most two Endorsements per finalist. This limits pile-ons while keeping multiple successful Calls relevant.
- **More dramatic clash:** Refund a clashing Call only if the caller's chosen game received a `Go`. This couples the special action to pack outcomes, but adds an extra rule and is not recommended initially.

## Questions to settle before implementation

1. Should successful Endorsements stack without a per-game cap? **Recommended: yes** for the first playtest.
2. Should callers' names be public at each reveal, or only in session history/results? **Recommended: names on reveal**, subject to the existing vote privacy choice.
3. Is an extra final tally point the intended impact, or should a successful Call instead serve as a tie-break? **Recommended: extra point only** so every effect is visible in the arithmetic and existing ties remain co-winners.
