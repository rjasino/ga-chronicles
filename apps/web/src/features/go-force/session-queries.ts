import { createClient } from "@/lib/supabase/server";
import { getVerifiedSession } from "@/lib/supabase/session";
import { reportFailure } from "@/lib/error-logging";
import { buildPlayerGoVoteQuotas } from "@/features/go-force/player-go-vote-quotas";
import { buildRoundAdvancementSummaries } from "@/features/go-force/round-advancement-summary";
import type {
  ActiveGoForceAccountOption,
  FacilitatorSessionView,
  FinalBallotVote,
  FinalistWithTitle,
  GameSelection,
  GameVote,
  GoForceGotyCall,
  GoForceGotyEndorsement,
  GoForcePack,
  GoForcePackCard,
  GoForcePackVote,
  GoForceRound,
  GoForceSession,
  GOTYResult,
  GotyCallReveal,
  PackCardWithDetails,
  PackWithCards,
  PlayerSessionView,
  SelectionWithVotes,
  SessionGameSnapshot,
  SessionParticipant,
  SessionView,
} from "@/features/go-force/types";

const PAGE_SIZE = 1000;
const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getActiveGoForceAccountOptions(
  sessionId: string,
): Promise<{ accounts: ActiveGoForceAccountOption[]; canAdd: boolean }> {
  if (!SESSION_ID_PATTERN.test(sessionId)) return { accounts: [], canAdd: false };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_active_account_options", {
    target_session: sessionId,
  });
  if (error?.message.includes("BALLOT_CLOSED") || error?.message.includes("SESSION_NOT_ACTIVE")) {
    return { accounts: [], canAdd: false };
  }
  if (error) {
    reportFailure({
      operation: "go-force.session.addable-account-options",
      error,
      context: { sessionId },
    });
    return { accounts: [], canAdd: false };
  }

  return { accounts: (data ?? []) as ActiveGoForceAccountOption[], canAdd: true };
}

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown | null }>,
  errorMessage: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(errorMessage, { cause: error });
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

function roundPoolGameIds(
  roundNumber: number,
  games: SessionGameSnapshot[],
  rounds: GoForceRound[],
  selections: GameSelection[],
  packs: PackWithCards[],
  sessionMode: "selections" | "packs",
): Set<string> {
  if (roundNumber === 1) return new Set(games.map((game) => game.id));
  const priorRound = rounds.find((round) => round.round_number === roundNumber - 1);
  if (!priorRound) return new Set();

  if (sessionMode === "packs") {
    return new Set(
      packs
        .filter((pack) => pack.round_id === priorRound.id)
        .flatMap((pack) => pack.cards)
        .filter((card) => card.advancement_outcome === "advanced")
        .map((card) => card.session_game_id),
    );
  }

  return new Set(
    selections
      .filter(
        (selection) =>
          selection.round_id === priorRound.id && selection.advancement_outcome === "advanced",
      )
      .map((selection) => selection.session_game_id),
  );
}

function withSelections(
  selections: GameSelection[],
  rounds: GoForceRound[],
  games: SessionGameSnapshot[],
  votes: GameVote[],
): SelectionWithVotes[] {
  const roundsById = new Map(rounds.map((round) => [round.id, round]));
  const gamesById = new Map(games.map((game) => [game.id, game]));
  return selections.map((selection) => ({
    ...selection,
    round: roundsById.get(selection.round_id) ?? null,
    game: gamesById.get(selection.session_game_id) ?? null,
    votes: votes.filter((vote) => vote.selection_id === selection.id),
  }));
}

function withPacks(
  packs: GoForcePack[],
  packCards: GoForcePackCard[],
  packVotes: GoForcePackVote[],
  rounds: GoForceRound[],
  games: SessionGameSnapshot[],
  participants: SessionParticipant[],
  activeParticipantCount: number,
  openPackCounts: { lockedActiveCount: number; activeParticipantCount: number } | null,
): PackWithCards[] {
  const roundsById = new Map(rounds.map((round) => [round.id, round]));
  const gamesById = new Map(games.map((game) => [game.id, game]));
  const participantNames = new Map(
    participants.map((p) => [p.account_id, p.display_name_snapshot]),
  );

  return packs.map((pack) => {
    const isClosed = pack.closed_at !== null;
    const cards: PackCardWithDetails[] = packCards
      .filter((card) => card.pack_id === pack.id)
      .sort((a, b) => a.card_order - b.card_order)
      .map((card) => {
        const cardVotes = isClosed
          ? packVotes.filter((v) => v.pack_card_id === card.id)
          : [];
        return {
          ...card,
          game: gamesById.get(card.session_game_id) ?? null,
          goCount: cardVotes.length,
          goVoters: cardVotes.map(
            (v) => participantNames.get(v.participant_account_id) ?? "Player",
          ),
        };
      });

    return {
      ...pack,
      isExtraPack: Boolean(pack.is_extra_pack),
      round: roundsById.get(pack.round_id) ?? null,
      cards,
      lockedActiveCount: !isClosed && openPackCounts ? openPackCounts.lockedActiveCount : 0,
      activeParticipantCount:
        !isClosed && openPackCounts ? openPackCounts.activeParticipantCount : activeParticipantCount,
    };
  });
}

function finalistsFrom(
  selections: SelectionWithVotes[],
  packs: PackWithCards[],
  rounds: GoForceRound[],
  finalBallotVotes: FinalBallotVote[],
  sessionMode: "selections" | "packs",
  endorsementCountsByGameId: Readonly<Record<string, number>> = {},
): FinalistWithTitle[] {
  const roundThree = rounds.find((round) => round.round_number === 3);
  if (!roundThree) return [];

  const finalists =
    sessionMode === "packs"
      ? packs
          .filter((pack) => pack.round_id === roundThree.id)
          .flatMap((pack) => pack.cards)
          .filter((card) => card.advancement_outcome === "advanced")
          .map((card) => ({
            gameId: card.session_game_id,
            title: card.game?.title_snapshot ?? "Unknown game",
            developer: card.game?.developer_snapshot ?? null,
            publisher: card.game?.publisher_snapshot ?? null,
            genre: card.game?.genre_snapshot ?? null,
            platforms: card.game?.platforms_snapshot ?? null,
            releaseDate: card.game?.release_date_snapshot ?? null,
            coverArtUrl: card.game?.cover_art_url_snapshot ?? null,
            youtubeVideoTrailer: card.game?.youtube_video_trailer_snapshot ?? null,
          }))
      : selections
          .filter(
            (selection) =>
              selection.round_id === roundThree.id && selection.advancement_outcome === "advanced",
          )
          .map((selection) => ({
            gameId: selection.session_game_id,
            title: selection.game?.title_snapshot ?? "Unknown game",
            developer: selection.game?.developer_snapshot ?? null,
            publisher: selection.game?.publisher_snapshot ?? null,
            genre: selection.game?.genre_snapshot ?? null,
            platforms: selection.game?.platforms_snapshot ?? null,
            releaseDate: selection.game?.release_date_snapshot ?? null,
            coverArtUrl: selection.game?.cover_art_url_snapshot ?? null,
            youtubeVideoTrailer: selection.game?.youtube_video_trailer_snapshot ?? null,
          }));

  const ordinaryTally = finalBallotVotes.reduce<Record<string, number>>((counts, vote) => {
    if (!vote.submitted_at || !vote.finalist_game_id) return counts;
    counts[vote.finalist_game_id] = (counts[vote.finalist_game_id] ?? 0) + 1;
    return counts;
  }, {});

  return finalists.map((finalist) => {
    const ordinaryVotes = ordinaryTally[finalist.gameId] ?? 0;
    const endorsementVotes = endorsementCountsByGameId[finalist.gameId] ?? 0;
    return {
      ...finalist,
      ordinaryVotes,
      endorsementVotes,
      votes: ordinaryVotes + endorsementVotes,
    };
  });
}

export function finalistsForView(view: SessionView): FinalistWithTitle[] {
  return finalistsFrom(
    view.selections,
    view.packs,
    view.rounds,
    view.finalBallotVotes,
    view.session.session_mode,
    view.endorsementCountsByGameId ?? {},
  );
}

type LoadedSessionBundle = {
  view: SessionView;
  packVotes: GoForcePackVote[];
  gotyCalls: GoForceGotyCall[];
};

async function loadSessionBundle(sessionId: string): Promise<LoadedSessionBundle | null> {
  if (!SESSION_ID_PATTERN.test(sessionId)) return null;
  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from("go_force_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (error) throw new Error("Could not load this Go Force session.", { cause: error });
  if (!session) return null;

  const shouldLoadFinalBallotVotes =
    session.status === "final_ballot" || session.status === "complete";
  const shouldLoadResult = session.status === "complete";

  const [
    { data: participants },
    { data: games },
    { data: rounds },
    { data: finalBallotVotes },
    { data: result },
    { data: gotyCallsData },
    { data: gotyEndorsementsData },
  ] = await Promise.all([
    supabase
      .from("go_force_session_participants")
      .select("*")
      .eq("session_id", sessionId)
      .order("roster_order", { ascending: true }),
    supabase
      .from("go_force_session_games")
      .select("*")
      .eq("session_id", sessionId)
      .order("display_order", { ascending: true }),
    supabase
      .from("go_force_rounds")
      .select("id,session_id,round_number,status,pack_size,go_limit,started_at,ended_at,created_at")
      .eq("session_id", sessionId)
      .order("round_number", { ascending: true }),
    shouldLoadFinalBallotVotes
      ? supabase.from("go_force_final_ballot_votes").select("*").eq("session_id", sessionId)
      : Promise.resolve({ data: [] as FinalBallotVote[], error: null }),
    shouldLoadResult
      ? supabase.from("go_force_results").select("*").eq("session_id", sessionId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("go_force_goty_calls")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true }),
    supabase
      .from("go_force_goty_endorsements")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true }),
  ]);

  const gotyCallRows = (gotyCallsData ?? []) as GoForceGotyCall[];
  const endorsementRows = (gotyEndorsementsData ?? []) as GoForceGotyEndorsement[];

  const roundRows = (rounds ?? []) as GoForceRound[];
  const roundIds = roundRows.map((round) => round.id);
  const participantRows = (participants ?? []) as SessionParticipant[];
  const gameRows = (games ?? []) as SessionGameSnapshot[];
  const sessionMode = ((session as GoForceSession).session_mode ?? "selections") as
    | "selections"
    | "packs";

  let sessionSelections: GameSelection[] = [];
  const votes: GameVote[] = [];
  let packRows: GoForcePack[] = [];
  const packCardRows: GoForcePackCard[] = [];
  const packVoteRows: GoForcePackVote[] = [];
  let openPackCounts: { lockedActiveCount: number; activeParticipantCount: number } | null = null;

  if (sessionMode === "packs" && roundIds.length > 0) {
    packRows = await fetchAllPages<GoForcePack>(
      (from, to) =>
        supabase
          .from("go_force_packs")
          .select("*")
          .in("round_id", roundIds)
          .order("pack_number", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "Could not load Go Force packs.",
    );

    const packIds = packRows.map((pack) => pack.id);
    if (packIds.length > 0) {
      for (let start = 0; start < packIds.length; start += PAGE_SIZE) {
        const packIdBatch = packIds.slice(start, start + PAGE_SIZE);
        const [cardsPage, votesPage] = await Promise.all([
          fetchAllPages<GoForcePackCard>(
            (from, to) =>
              supabase
                .from("go_force_pack_cards")
                .select("*")
                .in("pack_id", packIdBatch)
                .order("card_order", { ascending: true })
                .range(from, to),
            "Could not load Go Force pack cards.",
          ),
          fetchAllPages<GoForcePackVote>(
            (from, to) =>
              supabase
                .from("go_force_pack_votes")
                .select("*")
                .in("pack_id", packIdBatch)
                .order("id", { ascending: true })
                .range(from, to),
            "Could not load Go Force pack votes.",
          ),
        ]);
        packCardRows.push(...cardsPage);
        packVoteRows.push(...votesPage);
      }

      const openPack = packRows.find((p) => p.closed_at === null);
      if (openPack) {
        const { data: countsData } = await supabase.rpc("go_force_pack_lock_in_counts", {
          target_pack: openPack.id,
        });
        if (countsData) {
          openPackCounts = countsData as {
            lockedActiveCount: number;
            activeParticipantCount: number;
          };
        }
      }
    }
  } else if (roundIds.length > 0) {
    sessionSelections = await fetchAllPages<GameSelection>(
      (from, to) =>
        supabase
          .from("go_force_selections")
          .select("*")
          .in("round_id", roundIds)
          .order("selection_order", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "Could not load Go Force selections.",
    );
    const selectionIds = sessionSelections.map((selection) => selection.id);
    for (let start = 0; start < selectionIds.length; start += PAGE_SIZE) {
      const selectionIdBatch = selectionIds.slice(start, start + PAGE_SIZE);
      votes.push(
        ...(await fetchAllPages<GameVote>(
          (from, to) =>
            supabase
              .from("go_force_game_votes")
              .select("*")
              .in("selection_id", selectionIdBatch)
              .order("id", { ascending: true })
              .range(from, to),
          "Could not load Go Force votes.",
        )),
      );
    }
  }

  const activeParticipantCount = participantRows.filter((p) => p.active).length;

  const participantNameById = new Map(
    participantRows.map((p) => [p.account_id, p.display_name_snapshot]),
  );
  const gameTitleById = new Map(gameRows.map((g) => [g.id, g.title_snapshot]));

  const endorsementCountsByGameId = endorsementRows.reduce<Record<string, number>>((acc, row) => {
    acc[row.session_game_id] = (acc[row.session_game_id] ?? 0) + 1;
    return acc;
  }, {});

  const packCallRevealsByPackId: Record<string, GotyCallReveal[]> = {};
  const finalBallotCallReveals: GotyCallReveal[] = [];

  for (const call of gotyCallRows) {
    if (call.outcome === "pending") continue;
    const reveal: GotyCallReveal = {
      callId: call.id,
      callerAccountId: call.caller_account_id,
      callerName: participantNameById.get(call.caller_account_id) ?? "Player",
      gameId: call.session_game_id,
      gameTitle: gameTitleById.get(call.session_game_id) ?? "Unknown game",
      outcome: call.outcome,
      resolvedAt: call.resolved_at,
      roundNumber: call.round_number,
      packId: call.pack_id,
      isFinalBallot: call.is_final_ballot,
    };
    if (call.is_final_ballot) {
      finalBallotCallReveals.push(reveal);
    } else if (call.pack_id) {
      packCallRevealsByPackId[call.pack_id] = [
        ...(packCallRevealsByPackId[call.pack_id] ?? []),
        reveal,
      ];
    }
  }

  return {
    view: {
      session: session as GoForceSession,
      participants: participantRows,
      games: gameRows,
      rounds: roundRows,
      selections: withSelections(sessionSelections, roundRows, gameRows, votes),
      packs: withPacks(
        packRows,
        packCardRows,
        packVoteRows,
        roundRows,
        gameRows,
        participantRows,
        activeParticipantCount,
        openPackCounts,
      ),
      finalBallotVotes: (finalBallotVotes ?? []) as FinalBallotVote[],
      result: (result as GOTYResult | null) ?? null,
      endorsementCountsByGameId,
      packCallRevealsByPackId,
      finalBallotCallReveals,
    },
    packVotes: packVoteRows,
    gotyCalls: gotyCallRows,
  };
}

export async function getSessionView(sessionId: string): Promise<SessionView | null> {
  const bundle = await loadSessionBundle(sessionId);
  return bundle?.view ?? null;
}

export async function getFacilitatorSessionView(
  sessionId: string,
): Promise<FacilitatorSessionView | null> {
  const bundle = await loadSessionBundle(sessionId);
  if (!bundle) return null;
  const { view, packVotes } = bundle;

  const account = await getVerifiedSession();
  const canManageSession = Boolean(
    account && (account.roles.includes("admin") || account.userId === view.session.game_master_id),
  );
  const currentRound = view.rounds.find((round) => round.status === "active") ?? null;
  const currentRoundSelections = currentRound
    ? view.selections.filter((selection) => selection.round_id === currentRound.id)
    : [];
  const currentSelection =
    currentRoundSelections.find((selection) => selection.voting_closed_at === null) ?? null;
  const closingSelection =
    !currentSelection && currentRoundSelections.length
      ? currentRoundSelections[currentRoundSelections.length - 1]
      : null;

  const currentRoundPacks = currentRound
    ? view.packs
        .filter((pack) => pack.round_id === currentRound.id)
        .sort((a, b) => a.pack_number - b.pack_number)
    : [];
  const currentPack = currentRoundPacks.find((pack) => pack.closed_at === null) ?? null;
  const closingPack =
    !currentPack && currentRoundPacks.length
      ? currentRoundPacks[currentRoundPacks.length - 1]
      : null;

  const pool = currentRound
    ? roundPoolGameIds(
        currentRound.round_number,
        view.games,
        view.rounds,
        view.selections,
        view.packs,
        view.session.session_mode,
      )
    : new Set<string>();

  const drawnGameIds =
    view.session.session_mode === "packs"
      ? new Set(currentRoundPacks.flatMap((pack) => pack.cards.map((card) => card.session_game_id)))
      : new Set(currentRoundSelections.map((selection) => selection.session_game_id));

  const remainingGames = view.games.filter((game) => pool.has(game.id) && !drawnGameIds.has(game.id));

  const roundThree = view.rounds.find((round) => round.round_number === 3);
  const roundThreeGoCounts = roundThree
    ? view.session.session_mode === "packs"
      ? packVotes
          .filter((vote) =>
            view.packs.some((p) => p.round_id === roundThree.id && p.id === vote.pack_id && p.closed_at !== null),
          )
          .reduce<Record<string, number>>((counts, vote) => {
            counts[vote.participant_account_id] = (counts[vote.participant_account_id] ?? 0) + 1;
            return counts;
          }, {})
      : view.selections
          .filter((selection) => selection.round_id === roundThree.id)
          .flatMap((selection) => selection.votes)
          .filter((vote) => vote.choice === "go" && vote.submitted_at)
          .reduce<Record<string, number>>((counts, vote) => {
            counts[vote.participant_account_id] = (counts[vote.participant_account_id] ?? 0) + 1;
            return counts;
          }, {})
    : {};

  let minimumRoundThreeGoVoters = 1;
  if (currentRound?.round_number === 3) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("go_force_page_settings")
      .select("minimum_round_three_go_voters")
      .eq("id", true)
      .maybeSingle();
    if (error) throw new Error("Could not load the Round 3 Go-vote minimum.", { cause: error });
    minimumRoundThreeGoVoters = data?.minimum_round_three_go_voters ?? 1;
  }

  let selectionProgress: FacilitatorSessionView["selectionProgress"] = null;
  let finalBallotProgress: FacilitatorSessionView["finalBallotProgress"] = null;
  if (canManageSession && (currentSelection || view.session.status === "final_ballot")) {
    const supabase = await createClient();
    if (currentSelection) {
      const { data, error } = await supabase.rpc("go_force_selection_progress", {
        target_selection: currentSelection.id,
      });
      if (error) throw new Error("Could not load current vote progress.", { cause: error });
      selectionProgress = (data as FacilitatorSessionView["selectionProgress"]) ?? null;
    }
    if (view.session.status === "final_ballot") {
      const { data, error } = await supabase.rpc("go_force_final_ballot_progress", {
        target_session: view.session.id,
      });
      if (error) throw new Error("Could not load final-ballot progress.", { cause: error });
      finalBallotProgress = (data as FacilitatorSessionView["finalBallotProgress"]) ?? null;
    }
  }

  const packProgress = currentPack
    ? {
        eligible: currentPack.activeParticipantCount,
        submitted: currentPack.lockedActiveCount,
      }
    : null;

  return {
    ...view,
    currentRound,
    currentSelection,
    closingSelection,
    currentPack,
    closingPack,
    remainingGames,
    selectionProgress,
    packProgress,
    finalBallotProgress,
    roundAdvancementSummaries: buildRoundAdvancementSummaries(
      view.rounds,
      view.selections,
      undefined,
      view.packs,
    ),
    finalists: finalistsFrom(
      view.selections,
      view.packs,
      view.rounds,
      view.finalBallotVotes,
      view.session.session_mode,
      view.endorsementCountsByGameId ?? {},
    ),
    ballotSubmittedCount: finalBallotProgress?.submitted ?? 0,
    roundThreeGoCounts,
    minimumRoundThreeGoVoters,
  };
}

export async function getPlayerSessionView(
  sessionId: string,
  userId: string,
): Promise<PlayerSessionView | null> {
  const bundle = await loadSessionBundle(sessionId);
  if (!bundle) return null;
  const { view, packVotes, gotyCalls } = bundle;

  const rosterEntry = view.participants.find((row) => row.account_id === userId) ?? null;
  const participant = rosterEntry?.active ? rosterEntry : null;
  const isSpectator = !participant;

  const currentRound = view.rounds.find((round) => round.status === "active") ?? null;
  const currentSelection = currentRound
    ? (view.selections.find(
        (selection) =>
          selection.round_id === currentRound.id && selection.voting_closed_at === null,
      ) ?? null)
    : null;
  const ownVote = currentSelection
    ? (currentSelection.votes.find((vote) => vote.participant_account_id === userId) ?? null)
    : null;

  const currentRoundPacks = currentRound
    ? view.packs
        .filter((pack) => pack.round_id === currentRound.id)
        .sort((a, b) => a.pack_number - b.pack_number)
    : [];
  const currentPack = currentRoundPacks.find((pack) => pack.closed_at === null) ?? null;
  const closingPack =
    !currentPack && currentRoundPacks.length
      ? currentRoundPacks[currentRoundPacks.length - 1]
      : null;

  const ownPackVotes = packVotes.filter((vote) => vote.participant_account_id === userId);
  let ownPackSelectedGameIds: string[] = [];
  let ownPackLockedIn = false;

  if (currentPack && userId) {
    const cardGameById = new Map(currentPack.cards.map((c) => [c.id, c.session_game_id]));
    ownPackSelectedGameIds = ownPackVotes
      .filter((vote) => vote.pack_id === currentPack.id)
      .map((vote) => cardGameById.get(vote.pack_card_id))
      .filter((id): id is string => Boolean(id));

    const supabase = await createClient();
    const { data: lockRow } = await supabase
      .from("go_force_pack_lock_ins")
      .select("pack_id")
      .eq("pack_id", currentPack.id)
      .eq("participant_account_id", userId)
      .maybeSingle();
    ownPackLockedIn = Boolean(lockRow);
  }

  const closedSelectionSummaries: PlayerSessionView["closedSelectionSummaries"] = {};
  if (participant && view.selections.some((selection) => selection.voting_closed_at !== null)) {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("go_force_closed_selection_summaries", {
      target_session: sessionId,
    });
    if (error) {
      throw new Error("Could not load closed game result summaries.", { cause: error });
    }
    for (const { selectionId, ...summary } of (data ?? []) as Array<
      NonNullable<PlayerSessionView["closedSelectionSummaries"][string]> & { selectionId: string }
    >) {
      closedSelectionSummaries[selectionId] = summary;
    }
  }

  const goVotesUsedInRound = currentRound
    ? view.session.session_mode === "packs"
      ? ownPackVotes.filter((vote) => {
          const pack = view.packs.find((p) => p.id === vote.pack_id);
          return pack?.round_id === currentRound.id;
        }).length
      : view.selections
          .filter((selection) => selection.round_id === currentRound.id)
          .flatMap((selection) => selection.votes)
          .filter(
            (vote) =>
              vote.participant_account_id === userId && vote.choice === "go" && vote.submitted_at,
          ).length
    : 0;

  const viewerPendingCallGameId =
    currentPack && userId
      ? (gotyCalls.find(
          (c) =>
            c.pack_id === currentPack.id &&
            c.caller_account_id === userId &&
            c.outcome === "pending",
        )?.session_game_id ?? null)
      : view.session.status === "final_ballot" && userId
        ? (gotyCalls.find(
            (c) =>
              c.is_final_ballot &&
              c.caller_account_id === userId &&
              c.outcome === "pending",
          )?.session_game_id ?? null)
        : null;

  return {
    ...view,
    participant,
    rosterEntry,
    isSpectator,
    currentRound,
    currentSelection,
    currentPack,
    closingPack,
    ownVote,
    ownPackSelectedGameIds,
    ownPackLockedIn,
    viewerPendingCallGameId,
    ownFinalBallotVote:
      view.finalBallotVotes.find((vote) => vote.participant_account_id === userId) ?? null,
    goVotesUsedInRound,
    goVoteQuotas: rosterEntry
      ? buildPlayerGoVoteQuotas(userId, view.rounds, view.selections, view.packs, ownPackVotes)
      : [],
    roundAdvancementSummaries: buildRoundAdvancementSummaries(
      view.rounds,
      view.selections,
      closedSelectionSummaries,
      view.packs,
    ),
    closedSelectionSummaries,
    finalists: finalistsFrom(
      view.selections,
      view.packs,
      view.rounds,
      view.finalBallotVotes,
      view.session.session_mode,
      view.endorsementCountsByGameId ?? {},
    ),
  };
}
