# Quickstart: Validate Balanced Pack Distribution

Prerequisites: `cd apps/web; npm install`; local Supabase running (`supabase start`) for database/E2E tests.

1. Unit tests: `npm run test:unit`
   - Verifies `pack-shuffle.test.ts` (draw rules, 5,000-round uniform simulation, small-round extra packs, `isBalanced` flags), `balanced-games.test.ts`, `admin-controls.test.tsx` (Balanced checkbox toggle), and `game-actions.test.ts`.
2. Database tests: `npm run test:database`
   - Runs `supabase/tests/database/go-force-balanced-packs.test.sql`: short packs, single-card extra packs, extra-pack GOTY apply vs `void`, and normal-pack clash unchanged.
3. Admin UI & live session:
   - Open `/admin/go-force` → **Annual games** tab, toggle the **Balanced** checkbox on desired games, start a session, and open packs to confirm no pack contains two balanced games and trailing extra packs auto-resolve GOTY Calls when a Go vote is cast.

References: [contract](./contracts/balanced-draw.md), [data model](./data-model.md).
