# Tasks: Go Force Game Metadata Format

**Input**: Design documents from `/specs/016-go-force-metadata-format/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [import contract](./contracts/go-force-game-metadata-import.md), and [quickstart.md](./quickstart.md)

**Tests**: Included because the project constitution requires unit and integration coverage for feature changes.

**Organization**: Tasks are grouped by the P1 and P2 user stories in the feature specification.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other marked tasks because they change different files and have no incomplete dependencies.
- **[Story]**: User story label from `spec.md`.
- Every task includes the target file path; constrained metadata tasks cite the canonical entity fields in `data-model.md`.

## Phase 1: Setup

**Purpose**: Use the existing `apps/web` Go Force import flow; no new project initialization, dependencies, or environment configuration are required.

No setup tasks are required.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Persist and type the new metadata before implementing the story-specific import behavior.

- [X] T001 Add nullable `release_date`, `platforms`, and `youtube_video_trailer` columns to annual games and matching snapshot columns to session games; extend the game-detail snapshot trigger in `supabase/migrations/0018_go-force-game-metadata.sql`. Canonical fields: `data-model.md` — Go Force Annual Game.release_date, Go Force Annual Game.platforms, Go Force Annual Game.youtube_video_trailer, Go Force Session Game Snapshot.release_date_snapshot, Go Force Session Game Snapshot.platforms_snapshot, Go Force Session Game Snapshot.youtube_video_trailer_snapshot.
- [X] T002 [P] Extend the annual-game and session snapshot TypeScript types in `apps/web/src/features/go-force/types.ts`. Canonical fields: `data-model.md` — Go Force Annual Game.release_date, Go Force Annual Game.platforms, Go Force Annual Game.youtube_video_trailer, Go Force Session Game Snapshot.release_date_snapshot, Go Force Session Game Snapshot.platforms_snapshot, Go Force Session Game Snapshot.youtube_video_trailer_snapshot.
- [X] T003 Add database coverage for new annual-game storage and snapshot isolation in `supabase/tests/database/go-force-game-metadata.test.sql`, applying the migration from `supabase/migrations/0018_go-force-game-metadata.sql`. Canonical fields: `data-model.md` — Go Force Annual Game.release_date, Go Force Annual Game.platforms, Go Force Annual Game.youtube_video_trailer, Go Force Session Game Snapshot.release_date_snapshot, Go Force Session Game Snapshot.platforms_snapshot, Go Force Session Game Snapshot.youtube_video_trailer_snapshot.

**Checkpoint**: Database fields and application types are ready for both user stories.

---

## Phase 3: User Story 1 — Ingest games in the current metadata format (Priority: P1) 🎯 MVP

**Goal**: An authorized admin can preview and add game records in the 11-field format, with all values retained on the annual game.

**Independent Test**: Import a valid JSON array with all 11 fields, review every value, confirm, and verify that the annual game record preserves the supplied metadata.

### Tests for User Story 1

- [X] T004 [P] [US1] Add parser tests for valid 11-field records and exact field normalization in `apps/web/tests/unit/go-force/annual-game-import-format.test.ts`. Canonical fields: `data-model.md` — Go Force Annual Game.title, Go Force Annual Game.gotyYear, Go Force Annual Game.genre, Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.developer, Go Force Annual Game.publisher, Go Force Annual Game.eligibilityState, Go Force Annual Game.displayOrder, Go Force Annual Game.cover_art, Go Force Annual Game.youtube_video_trailer.
- [X] T005 [P] [US1] Add an import action test asserting that all new metadata values reach the annual-game insert payload in `apps/web/tests/unit/go-force/annual-game-import-action.test.ts`. Canonical fields: `data-model.md` — Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.cover_art, Go Force Annual Game.youtube_video_trailer.
- [X] T006 [P] [US1] Add an end-to-end scenario that reviews and confirms a valid 11-field JSON import in `apps/web/tests/e2e/go-force-import-metadata.spec.ts`. Canonical fields: `data-model.md` — Game Metadata File.records, Go Force Annual Game.title, Go Force Annual Game.gotyYear, Go Force Annual Game.genre, Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.developer, Go Force Annual Game.publisher, Go Force Annual Game.eligibilityState, Go Force Annual Game.displayOrder, Go Force Annual Game.cover_art, Go Force Annual Game.youtube_video_trailer, Import Review.records, Import Review.addCount.

### Implementation for User Story 1

- [X] T007 [US1] Extend parsing and normalized import record types in `apps/web/src/features/go-force/annual-game-import.ts` for all 11 fields, existing import limits, one-year files, and review counts. Canonical fields: `data-model.md` — Go Force Annual Game.title, Go Force Annual Game.gotyYear, Go Force Annual Game.genre, Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.developer, Go Force Annual Game.publisher, Go Force Annual Game.eligibilityState, Go Force Annual Game.displayOrder, Go Force Annual Game.cover_art, Go Force Annual Game.youtube_video_trailer, Game Metadata File.fileBytes, Game Metadata File.records, Game Metadata File.gotyYear, Import Review.records, Import Review.invalidRecords, Import Review.duplicateRecords, Import Review.addCount, Import Review.skipCount.
- [X] T008 [US1] Map parsed `platforms`, `release_date`, and `youtube_video_trailer` values into the authorized annual-game batch insert in `apps/web/src/features/go-force/admin-actions.ts`; retain the existing mapping for the other fields.
- [X] T009 [US1] Expand the import review table to show platforms, release date, and trailer alongside the existing fields in `apps/web/src/components/go-force/annual-games-import.tsx`. Canonical fields: `data-model.md` — Import Review.records, Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.youtube_video_trailer.

**Checkpoint**: A valid new-format file can be reviewed and confirmed, and its metadata is persisted and visible in the review.

---

## Phase 4: User Story 2 — Correct invalid metadata before ingestion (Priority: P2)

**Goal**: The admin gets record- and field-specific errors, sees duplicate findings, and cannot save invalid or cancelled imports.

**Independent Test**: Review malformed and invalid files, verify each affected record and field is named and confirmation is unavailable, then cancel or submit a valid file with duplicates and verify only unique valid records are added.

### Tests for User Story 2

- [X] T010 [P] [US2] Add validation tests for required fields, date validity, platform array entries, HTTP(S) cover art, YouTube-host trailer URLs, eligibility, display order zero/negative/range boundaries, and duplicate handling in `apps/web/tests/unit/go-force/annual-game-import-validation.test.ts`. Canonical fields: `data-model.md` — Go Force Annual Game.title, Go Force Annual Game.gotyYear, Go Force Annual Game.genre, Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.developer, Go Force Annual Game.publisher, Go Force Annual Game.eligibilityState, Go Force Annual Game.displayOrder, Go Force Annual Game.cover_art, Go Force Annual Game.youtube_video_trailer, Game Metadata File.fileBytes, Game Metadata File.records, Game Metadata File.gotyYear, Import Review.invalidRecords, Import Review.duplicateRecords.
- [X] T011 [P] [US2] Add server action tests proving malformed records are rejected, unauthorized imports are denied, and failed batch writes do not partially persist in `apps/web/tests/unit/go-force/annual-game-import-validation-action.test.ts`. Canonical fields: `data-model.md` — Game Metadata File.records, Import Review.invalidRecords, Import Review.duplicateRecords, Import Review.addCount, Import Review.skipCount.
- [X] T012 [P] [US2] Add end-to-end cases for field errors, duplicate reporting, disabled confirmation, and cancellation in `apps/web/tests/e2e/go-force-import-validation.spec.ts`. Canonical fields: `data-model.md` — Game Metadata File.records, Import Review.invalidRecords, Import Review.duplicateRecords, Import Review.addCount, Import Review.skipCount.

### Implementation for User Story 2

- [X] T013 [US2] Return field-specific validation findings for invalid dates, platform arrays, enums, negative or above-range display orders, malformed HTTP(S) cover links, and non-YouTube trailer hosts in `apps/web/src/features/go-force/annual-game-import.ts`; accept display order zero. Canonical fields: `data-model.md` — Go Force Annual Game.title, Go Force Annual Game.gotyYear, Go Force Annual Game.genre, Go Force Annual Game.platforms, Go Force Annual Game.release_date, Go Force Annual Game.developer, Go Force Annual Game.publisher, Go Force Annual Game.eligibilityState, Go Force Annual Game.displayOrder, Go Force Annual Game.cover_art, Go Force Annual Game.youtube_video_trailer, Game Metadata File.records, Import Review.invalidRecords.
- [X] T014 [US2] Revalidate the current metadata shape and duplicate set on the server before the atomic write in `apps/web/src/features/go-force/admin-actions.ts`; preserve admin authorization and the no-partial-save response.
- [X] T015 [US2] Render field-specific errors and duplicate details in the import review, and keep confirmation disabled while errors remain in `apps/web/src/components/go-force/annual-games-import.tsx`. Canonical fields: `data-model.md` — Import Review.invalidRecords, Import Review.duplicateRecords, Import Review.addCount, Import Review.skipCount.

**Checkpoint**: Invalid data cannot be confirmed; duplicates are reported and skipped; cancelling or persistence failure leaves the annual list unchanged.

---

## Phase 5: User Story 3 — Use game metadata during the GOTY session (Priority: P2)

**Goal**: Players and the game master can use captured cover art and game details, including a direct trailer link, during live selections and when reviewing session results.

**Independent Test**: Start a session with an imported game that has cover art, platforms, release date, and a trailer URL. Verify the player and game-master views and the results page display those captured values, and verify missing optional values use a fallback or are omitted.

### Tests for User Story 3

- [X] T016 [P] [US3] Add shared game-details-card tests for cover art on the left, platform, release date, missing-value fallbacks, and a YouTube link that opens in a new window with safe link attributes in `apps/web/tests/unit/go-force/game-details-card.test.tsx`. Canonical fields: `data-model.md` — Session Game Details View.cover_art_url_snapshot, Session Game Details View.platforms_snapshot, Session Game Details View.release_date_snapshot, Session Game Details View.youtube_video_trailer_snapshot.
- [X] T017 [P] [US3] Add session-query tests proving snapshot platform, release-date, and trailer values are retained for selections and finalists in `apps/web/tests/unit/go-force/session-queries.test.ts`. Canonical fields: `data-model.md` — Go Force Session Game Snapshot.release_date_snapshot, Go Force Session Game Snapshot.platforms_snapshot, Go Force Session Game Snapshot.youtube_video_trailer_snapshot.
- [X] T018 [P] [US3] Add an end-to-end scenario verifying the player's open-voting screen places imported cover art to the left of game details and opens the YouTube link in a new window; verify the captured values also appear on results in `apps/web/tests/e2e/go-force-session-metadata.spec.ts`. Canonical fields: `data-model.md` — Session Game Details View.cover_art_url_snapshot, Session Game Details View.platforms_snapshot, Session Game Details View.release_date_snapshot, Session Game Details View.youtube_video_trailer_snapshot.

### Implementation for User Story 3

- [X] T019 [US3] Extend session view and finalist types/mapping to carry `release_date_snapshot`, `platforms_snapshot`, and `youtube_video_trailer_snapshot` from the captured game record in `apps/web/src/features/go-force/types.ts` and `apps/web/src/features/go-force/session-queries.ts`. Canonical fields: `data-model.md` — Go Force Session Game Snapshot.title_snapshot, Go Force Session Game Snapshot.developer_snapshot, Go Force Session Game Snapshot.publisher_snapshot, Go Force Session Game Snapshot.genre_snapshot, Go Force Session Game Snapshot.cover_art_url_snapshot, Go Force Session Game Snapshot.release_date_snapshot, Go Force Session Game Snapshot.platforms_snapshot, Go Force Session Game Snapshot.youtube_video_trailer_snapshot, Session Game Details View.cover_art_url_snapshot, Session Game Details View.platforms_snapshot, Session Game Details View.release_date_snapshot, Session Game Details View.youtube_video_trailer_snapshot.
- [X] T020 [US3] Extend the shared game-details card to place cover art on the left, show available platforms and release date, and provide a labeled keyboard-accessible YouTube link that opens in a new window with safe link attributes; retain the cover-art fallback in `apps/web/src/components/go-force/game-details-card.tsx`. Canonical fields: `data-model.md` — Session Game Details View.title_snapshot, Session Game Details View.developer_snapshot, Session Game Details View.publisher_snapshot, Session Game Details View.genre_snapshot, Session Game Details View.cover_art_url_snapshot, Session Game Details View.platforms_snapshot, Session Game Details View.release_date_snapshot, Session Game Details View.youtube_video_trailer_snapshot.
- [X] T021 [US3] Pass captured snapshot and finalist metadata into the shared details card for player, game-master, and results displays in `apps/web/src/components/go-force/player-session.tsx`, `apps/web/src/components/go-force/facilitator-session.tsx`, and `apps/web/src/components/go-force/results-page.tsx`. Canonical fields: `data-model.md` — Go Force Session Game Snapshot.cover_art_url_snapshot, Go Force Session Game Snapshot.release_date_snapshot, Go Force Session Game Snapshot.platforms_snapshot, Go Force Session Game Snapshot.youtube_video_trailer_snapshot.

**Checkpoint**: The live session and results views show each game's captured cover art and available metadata without reading current annual-list values.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Check the final user flow against the project standards and planned validation guide.

- [X] T022 [P] Add accessibility and responsive-layout coverage for the expanded import review and session metadata cards in `apps/web/tests/e2e/go-force-accessibility.spec.ts`.
- [X] T023 Run the automated checks and admin/session scenarios from `specs/016-go-force-metadata-format/quickstart.md`, then record results and any remaining limitations in that file.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No project setup is needed; it uses existing application configuration.
- **Foundational (Phase 2)**: Starts immediately; database and type work unblock the user-story implementation.
- **User Story 1 (Phase 3)**: Depends on Phase 2. It delivers the valid ingestion path and MVP.
- **User Story 2 (Phase 4)**: Depends on User Story 1 because it extends the parser, review screen, and action created there.
- **User Story 3 (Phase 5)**: Depends on Phase 2 and User Story 1 because it consumes metadata stored and captured by the ingestion/session flow; it can proceed in parallel with User Story 2 after User Story 1 is complete.
- **Polish (Phase 6)**: Depends on all three user stories.

### User Story Dependencies

- **User Story 1 (P1)**: Starts after Phase 2; independent test is valid 11-field import, preview, and persistence.
- **User Story 2 (P2)**: Starts after User Story 1; it builds on the import flow to add comprehensive error and duplicate behavior.
- **User Story 3 (P2)**: Starts after User Story 1; it reads the imported metadata from fixed session snapshots and does not depend on the validation improvements in User Story 2.

### Within Each User Story

- Add tests before their corresponding implementation tasks.
- Parser/types precede action persistence; parser values precede review rendering.
- Invalid-input parser behavior precedes server revalidation and error presentation.
- Each story must satisfy its independent test criteria before proceeding.

### Parallel Opportunities

- **Foundational**: T002 can run in parallel with T001; T003 follows T001.
- **User Story 1**: T004, T005, and T006 can be authored in parallel because they use separate test files. Implementation proceeds T007 → T008 and T009.
- **User Story 2**: T010, T011, and T012 can be authored in parallel in separate test files. Implementation proceeds T013 → T014 and T015.
- **User Story 3**: T016, T017, and T018 can be authored in parallel in separate test files. Implementation proceeds T019 → T020 → T021.
- **Cross-story**: User Stories 2 and 3 can be implemented in parallel after User Story 1 because they touch different parser/import and session display paths.
- **Polish**: T022 can run alongside final implementation review; T023 follows all feature work.

---

## Parallel Example: User Story 1

```text
Task: T004 — Add valid-format parser tests in apps/web/tests/unit/go-force/annual-game-import-format.test.ts
Task: T005 — Add persisted-metadata action test in apps/web/tests/unit/go-force/annual-game-import-action.test.ts
Task: T006 — Add valid 11-field import journey in apps/web/tests/e2e/go-force-import-metadata.spec.ts
```

## Parallel Example: User Story 2

```text
Task: T010 — Add invalid-field and duplicate parser tests in apps/web/tests/unit/go-force/annual-game-import-validation.test.ts
Task: T011 — Add server safety tests in apps/web/tests/unit/go-force/annual-game-import-validation-action.test.ts
Task: T012 — Add invalid-review and cancellation journey in apps/web/tests/e2e/go-force-import-validation.spec.ts
```

## Parallel Example: User Story 3

```text
Task: T016 — Add game-details-card tests in apps/web/tests/unit/go-force/game-details-card.test.tsx
Task: T017 — Add snapshot query tests in apps/web/tests/unit/go-force/session-queries.test.ts
Task: T018 — Add the session and results journey in apps/web/tests/e2e/go-force-session-metadata.spec.ts
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Apply the schema/type foundation in Phase 2.
2. Implement the valid new-format parser, persistence mapping, and review table in Phase 3.
3. Validate the complete import journey independently using T004–T009.
4. Deliver the valid 11-field import path as the MVP.

### Incremental Delivery

1. Complete Phase 2 so the model can store the new metadata.
2. Complete User Story 1 for a successful upload and review.
3. Complete User Story 2 for field errors, duplicate feedback, cancellation, and safe server rejection.
4. Complete User Story 3 so imported details are visible throughout the live GOTY session and results.
5. Complete accessibility, responsive layout, and quickstart checks.

## Notes

- `[P]` tasks touch separate files and have no incomplete dependencies.
- Every constrained field defined in `data-model.md` is explicitly cited by at least one parser, schema, migration, review, or test task.
- User Story 3 consumes session snapshots, including existing cover-art snapshots and the new platform, release-date, and trailer values; it displays trailer URLs as links rather than embedded or autoplaying videos.
- First-deployment test rows are disposable and may be recreated before production use; no legacy metadata backfill, duplicate merge mode, or test-session snapshot refresh is planned.
- No tasks introduce new libraries, endpoints, or import-history persistence.
