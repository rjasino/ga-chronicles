# Game Analysis Summary (2026)

## Source & Criteria
- **Source CSV:** `docs/annual-games-2026.csv`
- **Target Year & Criteria:** 2026 (no saved memory preferences found in `.awd-builder/memory/memories.json`; applied standard `game-analyze` eligibility rules: keep original 2026 full releases, 2026 Early Access-to-1.0 graduations, and substantial 2026 remakes/expansions; remove pre-2026 releases, standalone ports/remasters, and titles still in Early Access).

## Data Cleanup
- Parsed 86 comma-separated titles from a single-line CSV with no header into a normalized `title` column (one game per row).
- Trimmed whitespace and corrected formatting/spelling anomalies: `Phantom  Blade Zero` -> `Phantom Blade Zero`, `Shrodinger's Call` -> `Schrodinger's Call`, and `Code Vien II` -> `Code Vein II`.
- No blank entries or duplicate titles were found.

## Results Overview
- **Total Games Reviewed:** 86
- **Qualifying Games Included:** 85
- **Excluded Games:** 1

## Included Games (Highlights & Key Themes)
- **Grand Theft Auto VI** (*Full Release — Nov 19, 2026*): Launched to massive commercial records (over 39M players on PlayStation) and near-universal critical acclaim. However, it sparked a sharp critic-vs-fan divide and review-bombing over its 30 FPS console cap, lack of a simultaneous PC launch, $79.99 price point, and culture-war backlash around its protagonists' relationship.
- **Crimson Desert** (*Full Release — Mar 19, 2026*): Pearl Abyss's open-world action-RPG sold over 6M copies in three months and won PC Game of the Year at the Golden Joystick Awards. Critics praised its scale and BlackSpace Engine visuals, while players pushed back on cluttered UI and complex controls, creating a noticeable critic-vs-fan split.
- **Resident Evil Requiem** (*Full Release — Feb 27, 2026*): Capcom's ninth mainline entry blended psychological horror with Leon S. Kennedy's action, selling 8M+ copies and winning Ultimate Game of the Year at the Golden Joysticks. Both critics and fans praised its return to Raccoon City.
- **Phantom Blade Zero** (*Full Release — Oct 29, 2026*): S-Game's wuxia "kungfupunk" action-RPG earned an 88 Metacritic score and sold 4M+ copies in three days. Reviewers and fans alike celebrated its motion-captured martial arts combat and visual polish.
- **The Legend of Zelda: Ocarina of Time Remake** (*Remake — Nov 5, 2026*): A ground-up Switch 2 remake that earned a 96 Metacritic score and a TGA GOTY nomination. Universally praised by critics and longtime fans for modernizing the N64 classic without losing its identity.
- **Assassin's Creed: Black Flag Resynced** (*Remake — Jul 9, 2026*): Rebuilt in a modern Anvil Engine with no RPG bloat and the modern-day Abstergo framing removed. Fans warmly received the pacing improvements, holding an 84–94% positive rating on Steam.
- **Marvel's Wolverine** (*Full Release — Sep 15, 2026*): Dominated September sales charts despite mixed-to-positive critical scores (75–78 Metacritic). Critics praised its visceral combat and acting but faulted repetitive loops and heavy QTE usage.
- **Marathon** (*Full Release — Mar 5, 2026*): Delayed from 2025 after harsh alpha feedback, Bungie relaunched the extraction shooter at $40 with solo queue and proximity chat. Extraction purists praised its gunplay and tension, though it faced ongoing live-service balancing debates.
- **Valheim** (*1.0 Graduation — Sep 9, 2026*): Left Early Access with the Deep North biome update alongside PS5 and Switch 2 cross-play, revitalizing its survival-crafting fanbase.
- **Mewgenics** (*Full Release — Feb 10, 2026 PC / Sep 8, 2026 Consoles*): Edmund McMillen and Tyler Glaiel's tactical cat-breeding roguelike became an indie breakout with "Overwhelmingly Positive" Steam reviews for its chaotic synergies and dark humor.
- **Pathologic 3** (*Full Release — Jan 9, 2026*): Ice-Pick Lodge's psychological plague survival game earned "Very Positive" Steam reviews from its dedicated niche audience for its stressful time-manipulation narrative.
- **2XKO** (*1.0 Graduation — Jan 20, 2026*): Riot's 2v2 tag fighter transitioned out of Early Access to consoles and PC with cross-play and a 20-event competitive circuit, earning strong FGC reception.
- **Code Vein II** (*Full Release — Jan 29/30, 2026*): Received mixed reviews; niche anime-Soulslike fans appreciated its build depth and time-manipulation companion mechanics, while critics noted technical jank and uneven pacing.
- **Pokemon Pokopia** (*Full Release — Mar 5, 2026*): Co-developed by Game Freak and Omega Force for Switch 2, this cozy Ditto crafting sim earned widespread acclaim for its inventive terraforming mechanics.
- **Other Qualifying 2026 Releases (71 additional titles):** Includes *Forza Horizon 6*, *Gears of War: E-Day*, *007 First Light*, *Control Resonant*, *Nioh 3*, *Pragmata*, *Onimusha: Way of the Sword*, *Monster Hunter Stories 3: Twisted Reflection*, *Fire Emblem: Fortune's Weave*, *Ace Combat 8: Wings of Theve*, *Call of Duty: Modern Warfare 4*, *Trails in the Sky 2nd Chapter*, *Final Fantasy Resonance*, *Nintendo Switch Sports Resort*, *Star Fox* (2026 remake), *Yoshi and the Mysterious Book*, *Tomodachi Life: Living the Dream*, *Silent Hill: Townfall*, *Arknights: Endfield*, *Esoteric Ebb*, *The Killing Stone* (1.0), *Starsand Island* (1.0), *Dragon's Dogma 2: Dark Arisen* (expansion + Switch 2 port), *Granblue Fantasy: Relink - Endless Ragnarok* (expansion + Switch 2 port), and 47 other verified 2026 full releases (`Mythmatch`, `Mina the Hollower`, `Schrodinger's Call`, `Lost and Found Co.`, `Queen's Domain`, `Big Walk`, `Hermit and Pig`, `Desktop Explorer`, `Village in the Shade`, `Sovereign Tower`, `Denshattack`, `Well Dweller`, `Opus: Prism Peak`, `Saros`, `Cairn`, `Servant of the Lake`, `Demon Tides`, `Tombwater`, `Marvel Tokon: Fighting Souls`, `Mixtape`, `Order of the Sinking Star`, `Star Wars Zero Company`, `Castlevania: Belmont's Curse`, `ZERO PARADES: For Dead Spies`, `The Blood of Dawnwalker`, `Rhythm Heaven Groove`, `Silver Pines`, `Mortal Shell II`, `Dressmaker`, `DragonSword: Awakening`, `Orbitals`, `MIO: Memories in Orbit`, `Planet of Lana II: Children of the Leaf`, `Corsair Cove`, `Resonance: A Plague Tale Legacy`, `MOUSE: P.I. For Hire`, `The Adventures of Elliot: The Millennium Tales`, `Replaced`, `Aniimo`, `Motorslice`, `Tides Of Tomorrow`, `Romeo Is a Dead Man`, `We Were Here Tomorrow`, `Clive Barker's Hellraiser: Revival`, `Beast of Reincarnation`, `Brigandine Abyss`, `ANOMALITH`).

## Excluded / Edge Cases
- **The Legend of Heroes: Trails Beyond the Horizon**: Removed (**outside target year / localization port**) — originally released in Japan on September 26, 2024 (PS4/PS5); its January 15, 2026 release is a Western localization and multi-platform port.
- **Expansion + Port Edge Cases (Kept)**: *Dragon's Dogma 2: Dark Arisen* (Oct 9, 2026) and *Granblue Fantasy: Relink - Endless Ragnarok* (Jul 9, 2026) both pair substantial 2026 expansions with Nintendo Switch 2 ports of 2024 base games; retained under the major expansion rule.

## Recommended Additions (Not on Original List)
- **Phonopolis** (*Full Release — May 20, 2026*): Amanita Design's hand-painted 3D cardboard puzzle-adventure earned ~93% positive Steam reviews for its distinctive art direction and avant-garde themes.
- **World of Warcraft: Forever** (*Full Release — Nov 4, 2026*): Blizzard's modernized 2004-era Azeroth branch broke franchise concurrent player records and marked the strongest new/returning player launch in 15 years.

## Output Paths
- Cleaned CSV: `docs/metadata/annual-games-2026-cleaned.csv`
- Analysis Summary: `docs/metadata/annual-games-2026-analysis.md`
