import type { GoForceSessionStatus, GoForceVoteChoice, GoForceRoundNumber } from "@/features/go-force/types";

export const DEFAULT_PACK_SIZES: Record<GoForceRoundNumber, number> = { 1: 10, 2: 5, 3: 2 };
export const DEFAULT_GO_LIMITS: Record<GoForceRoundNumber, number> = { 1: 3, 2: 2, 3: 1 };

export function goLimitForRound(round: number, customLimit?: number): number {
  if (customLimit !== undefined) {
    if (!Number.isInteger(customLimit) || customLimit < 1 || customLimit > 20) {
      throw new Error(`Go limit must be an integer between 1 and 20, received: ${customLimit}`);
    }
    return customLimit;
  }
  if (round === 1 || round === 2 || round === 3) return DEFAULT_GO_LIMITS[round];
  throw new Error(`Unknown Go Force round: ${round}`);
}

export function packSizeForRound(round: number, customPackSize?: number): number {
  if (customPackSize !== undefined) {
    if (!Number.isInteger(customPackSize) || customPackSize < 1 || customPackSize > 100) {
      throw new Error(`Pack size must be an integer between 1 and 100, received: ${customPackSize}`);
    }
    return customPackSize;
  }
  if (round === 1 || round === 2 || round === 3) return DEFAULT_PACK_SIZES[round];
  throw new Error(`Unknown Go Force round: ${round}`);
}

export function remainingGoVotes(round: number, usedGo: number, customLimit?: number): number {
  return Math.max(0, goLimitForRound(round, customLimit) - Math.max(0, usedGo));
}

export function canSpendGo(round: number, usedGo: number, customLimit?: number): boolean {
  return remainingGoVotes(round, usedGo, customLimit) > 0;
}

export function canSelectPackGoVotes(
  round: number,
  usedGoInEarlierPacks: number,
  selectedGoInPack: number,
  customLimit?: number,
): boolean {
  if (!Number.isInteger(selectedGoInPack) || selectedGoInPack < 0) return false;
  return Math.max(0, usedGoInEarlierPacks) + selectedGoInPack <= goLimitForRound(round, customLimit);
}

export function packCountForPool(poolSize: number, packSize: number): number {
  if (poolSize <= 0 || packSize <= 0) return 0;
  return Math.ceil(poolSize / packSize);
}

export function shouldAutoClosePack(lockedActiveCount: number, activeParticipantCount: number): boolean {
  return activeParticipantCount > 0 && lockedActiveCount >= activeParticipantCount;
}

export function shouldAutoCloseFinalBallot(submittedActiveCount: number, activeParticipantCount: number): boolean {
  return activeParticipantCount > 0 && submittedActiveCount >= activeParticipantCount;
}

export function gameAdvances(goVotes: number): boolean {
  return goVotes > 0;
}

export function roundPoolSize(round: number, sessionGameCount: number, priorRoundAdvancedCount: number): number {
  return round === 1 ? sessionGameCount : priorRoundAdvancedCount;
}

export function roundIsComplete(poolSize: number, selectedCount: number): boolean {
  return poolSize > 0 && selectedCount >= poolSize;
}

export type RoundCompletionStatus =
  | { status: "live"; nextRound: GoForceRoundNumber }
  | { status: "stopped_no_finalists"; nextRound: null }
  | { status: "final_ballot"; nextRound: null }
  | { status: "incomplete_vote_threshold"; nextRound: null };

/**
 * Applies the round-end rules. A round with no advancing game stops the session;
 * Round 3 ends in the final ballot once the active Round 3 go-voter minimum is met.
 */
export function roundCompletionStatus(
  roundNumber: number,
  advancedCount: number,
  roundThreeGoVoterCount: number,
  minimumRoundThreeGoVoters = 1,
  activeParticipantCount?: number,
): RoundCompletionStatus {
  if (advancedCount <= 0) return { status: "stopped_no_finalists", nextRound: null };
  if (roundNumber === 1) return { status: "live", nextRound: 2 };
  if (roundNumber === 2) return { status: "live", nextRound: 3 };
  if (roundNumber === 3) {
    const effectiveMinimum =
      activeParticipantCount !== undefined
        ? Math.min(minimumRoundThreeGoVoters, Math.max(0, activeParticipantCount))
        : minimumRoundThreeGoVoters;
    if (effectiveMinimum > 0 && roundThreeGoVoterCount < effectiveMinimum) {
      return { status: "incomplete_vote_threshold", nextRound: null };
    }
    return { status: "final_ballot", nextRound: null };
  }
  return { status: "stopped_no_finalists", nextRound: null };
}

export function expectedVoteOpportunities(participantCount: number, selectionCount: number) {
  const roster = Math.max(0, participantCount);
  const selections = Math.max(0, selectionCount);
  const gameVotes = roster * selections;
  const finalBallot = roster;
  return { gameVotes, finalBallot, total: gameVotes + finalBallot };
}

export function completionPercentage(submitted: number, expected: number): number {
  if (expected <= 0) return 0;
  const clamped = Math.max(0, Math.min(submitted, expected));
  return Math.round((clamped / expected) * 10000) / 100;
}

/**
 * Final ballot closes into `complete` whenever at least one finalist ballot was submitted
 * and at least one winner is determined (no 80% global threshold).
 */
export function ballotCloseStatus(submittedVotes: number, winnerCount: number): GoForceSessionStatus {
  return submittedVotes >= 1 && winnerCount > 0 ? "complete" : "incomplete_vote_threshold";
}

export type CastVote = { participantId: string; choice: GoForceVoteChoice };

/** Missing player votes become abstentions at close rather than no-go votes. */
export function votesWithAbstentions(participantIds: readonly string[], castVotes: readonly CastVote[]): CastVote[] {
  const byParticipant = new Map(castVotes.map((vote) => [vote.participantId, vote]));
  return participantIds.map((participantId) => byParticipant.get(participantId) ?? { participantId, choice: "abstain" });
}

export function finalistsFromRoundThree(
  selections: readonly { gameId: string; goVotes: number }[],
): string[] {
  return selections.filter((selection) => gameAdvances(selection.goVotes)).map((selection) => selection.gameId);
}

export function tallyFinalBallot(
  votes: readonly { finalistGameId: string | null; submitted: boolean }[],
): Record<string, number> {
  return votes.reduce<Record<string, number>>((tally, vote) => {
    if (!vote.submitted || !vote.finalistGameId) return tally;
    tally[vote.finalistGameId] = (tally[vote.finalistGameId] ?? 0) + 1;
    return tally;
  }, {});
}

/** Every game tied for the highest final-ballot count is a co-winner. */
export function winnersFromTally(tally: Readonly<Record<string, number>>): string[] {
  const entries = Object.entries(tally);
  if (!entries.length) return [];
  const highest = Math.max(...entries.map(([, votes]) => votes));
  if (highest <= 0) return [];
  return entries.filter(([, votes]) => votes === highest).map(([gameId]) => gameId);
}

export function finalistVoteTotals<T extends { gameId: string; title: string }>(
  finalists: readonly T[],
  tally: Readonly<Record<string, number>>,
): (T & { votes: number })[] {
  return finalists.map((finalist) => ({
    ...finalist,
    votes: tally[finalist.gameId] ?? 0,
  }));
}

export type GotyCallResolution<T extends { callerAccountId: string; sessionGameId: string }> =
  | { outcome: "none"; succeededCall: null; clashedCalls: [] }
  | { outcome: "succeeded"; succeededCall: T; clashedCalls: [] }
  | { outcome: "clashed"; succeededCall: null; clashedCalls: T[] };

/**
 * Resolves all included GOTY Calls for a pack or Final Ballot close:
 * 0 calls -> none; 1 call -> succeeded (token spent); 2+ calls -> clashed (tokens refunded).
 */
export function resolveGotyCalls<T extends { callerAccountId: string; sessionGameId: string }>(
  calls: readonly T[],
): GotyCallResolution<T> {
  if (calls.length === 0) {
    return { outcome: "none", succeededCall: null, clashedCalls: [] };
  }
  if (calls.length === 1) {
    return { outcome: "succeeded", succeededCall: calls[0], clashedCalls: [] };
  }
  return { outcome: "clashed", succeededCall: null, clashedCalls: [...calls] };
}

/** Combines ordinary Final Ballot votes with surviving GOTY Endorsements (1 point each). */
export function combinedFinalTally(
  ordinaryTally: Readonly<Record<string, number>>,
  endorsementTally: Readonly<Record<string, number>>,
): Record<string, number> {
  const combined: Record<string, number> = {};
  const gameIds = new Set([...Object.keys(ordinaryTally), ...Object.keys(endorsementTally)]);
  for (const gameId of gameIds) {
    const total = (ordinaryTally[gameId] ?? 0) + (endorsementTally[gameId] ?? 0);
    if (total > 0) combined[gameId] = total;
  }
  return combined;
}

/** Determines Final Ballot winner(s) from combined tally; ties remain co-winners. */
export function finalBallotWinners(
  ordinaryTally: Readonly<Record<string, number>>,
  endorsementTally: Readonly<Record<string, number>>,
): string[] {
  return winnersFromTally(combinedFinalTally(ordinaryTally, endorsementTally));
}
