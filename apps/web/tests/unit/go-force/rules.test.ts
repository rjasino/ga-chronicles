import { describe, expect, it } from "vitest";
import {
  ballotCloseStatus,
  canSelectPackGoVotes,
  canSpendGo,
  combinedFinalTally,
  completionPercentage,
  expectedVoteOpportunities,
  finalBallotWinners,
  finalistsFromRoundThree,
  gameAdvances,
  goLimitForRound,
  packCountForPool,
  packSizeForRound,
  remainingGoVotes,
  resolveGotyCalls,
  roundCompletionStatus,
  roundIsComplete,
  roundPoolSize,
  shouldAutoCloseFinalBallot,
  shouldAutoClosePack,
  tallyFinalBallot,
  votesWithAbstentions,
  winnersFromTally,
} from "@/features/go-force/rules";

describe("Go Force round pack sizes and go quotas", () => {
  it("defaults pack sizes to 10, 5, 2 and go limits to 3, 2, 1", () => {
    expect(packSizeForRound(1)).toBe(10);
    expect(packSizeForRound(2)).toBe(5);
    expect(packSizeForRound(3)).toBe(2);

    expect(goLimitForRound(1)).toBe(3);
    expect(goLimitForRound(2)).toBe(2);
    expect(goLimitForRound(3)).toBe(1);
    expect(remainingGoVotes(1, 2)).toBe(1);
    expect(remainingGoVotes(2, 3)).toBe(0);
    expect(canSpendGo(3, 0)).toBe(true);
    expect(canSpendGo(3, 1)).toBe(false);
  });

  it("supports custom per-session pack sizes and go limits within bounds", () => {
    expect(packSizeForRound(1, 15)).toBe(15);
    expect(goLimitForRound(1, 5)).toBe(5);
    expect(remainingGoVotes(1, 3, 5)).toBe(2);
    expect(canSelectPackGoVotes(1, 2, 3, 5)).toBe(true);
    expect(canSelectPackGoVotes(1, 2, 4, 5)).toBe(false);
    expect(canSelectPackGoVotes(2, 0, -1)).toBe(false);
  });

  it("rejects out-of-range limits or unknown rounds", () => {
    expect(() => goLimitForRound(4)).toThrow(/Unknown Go Force round/);
    expect(() => packSizeForRound(4)).toThrow(/Unknown Go Force round/);
    expect(() => goLimitForRound(1, 0)).toThrow(/Go limit must be an integer/);
    expect(() => packSizeForRound(1, 101)).toThrow(/Pack size must be an integer/);
  });

  it("computes pack count including remainder packs", () => {
    expect(packCountForPool(85, 10)).toBe(9);
    expect(packCountForPool(20, 10)).toBe(2);
    expect(packCountForPool(0, 10)).toBe(0);
  });
});

describe("Go Force advancement, auto-close, and round completion", () => {
  it("advances only games with at least one go vote", () => {
    expect(gameAdvances(0)).toBe(false);
    expect(gameAdvances(1)).toBe(true);
    expect(finalistsFromRoundThree([
      { gameId: "a", goVotes: 1 },
      { gameId: "b", goVotes: 0 },
      { gameId: "c", goVotes: 2 },
    ])).toEqual(["a", "c"]);
  });

  it("auto-closes packs and final ballots when all active participants lock in or submit", () => {
    expect(shouldAutoClosePack(0, 0)).toBe(false);
    expect(shouldAutoClosePack(2, 3)).toBe(false);
    expect(shouldAutoClosePack(3, 3)).toBe(true);
    expect(shouldAutoCloseFinalBallot(4, 4)).toBe(true);
    expect(shouldAutoCloseFinalBallot(3, 4)).toBe(false);
  });

  it("ends a round only after every pool game is drawn and closed", () => {
    expect(roundPoolSize(1, 8, 0)).toBe(8);
    expect(roundPoolSize(2, 8, 3)).toBe(3);
    expect(roundPoolSize(3, 8, 2)).toBe(2);
    expect(roundIsComplete(3, 2)).toBe(false);
    expect(roundIsComplete(3, 3)).toBe(true);
  });

  it("forfeits unused go allowances and opens the next round", () => {
    expect(roundCompletionStatus(1, 3, 0)).toEqual({ status: "live", nextRound: 2 });
    expect(roundCompletionStatus(2, 2, 0)).toEqual({ status: "live", nextRound: 3 });
    expect(roundCompletionStatus(3, 1, 1, 1)).toEqual({ status: "final_ballot", nextRound: null });
  });

  it("stops with no result when no game advances from round 1 or 2", () => {
    expect(roundCompletionStatus(1, 0, 0)).toEqual({ status: "stopped_no_finalists", nextRound: null });
    expect(roundCompletionStatus(2, 0, 0)).toEqual({ status: "stopped_no_finalists", nextRound: null });
  });

  it("evaluates round 3 go-voter minimum against active participants", () => {
    expect(roundCompletionStatus(3, 2, 1, 2)).toEqual({
      status: "incomplete_vote_threshold",
      nextRound: null,
    });
    expect(roundCompletionStatus(3, 2, 1, 3, 1)).toEqual({
      status: "final_ballot",
      nextRound: null,
    });
  });
});

describe("Go Force abstentions and completion without 80% threshold", () => {
  it("turns missing player votes into abstentions at close", () => {
    expect(votesWithAbstentions(["a", "b", "c"], [
      { participantId: "a", choice: "go" },
      { participantId: "c", choice: "no-go" },
    ])).toEqual([
      { participantId: "a", choice: "go" },
      { participantId: "b", choice: "abstain" },
      { participantId: "c", choice: "no-go" },
    ]);
  });

  it("counts game votes and one final ballot per participant", () => {
    expect(expectedVoteOpportunities(4, 6)).toEqual({ gameVotes: 24, finalBallot: 4, total: 28 });
    expect(completionPercentage(28, 28)).toBe(100);
    expect(completionPercentage(22, 28)).toBe(78.57);
  });

  it("completes the final ballot whenever at least one ballot is submitted and a winner exists", () => {
    expect(ballotCloseStatus(1, 1)).toBe("complete");
    expect(ballotCloseStatus(5, 2)).toBe("complete");
    expect(ballotCloseStatus(0, 0)).toBe("incomplete_vote_threshold");
    expect(ballotCloseStatus(1, 0)).toBe("incomplete_vote_threshold");
  });
});

describe("Go Force final ballot winners", () => {
  it("ignores abstentions and tallies submitted finalists", () => {
    const tally = tallyFinalBallot([
      { finalistGameId: "a", submitted: true },
      { finalistGameId: "b", submitted: true },
      { finalistGameId: "a", submitted: true },
      { finalistGameId: null, submitted: false },
    ]);
    expect(tally).toEqual({ a: 2, b: 1 });
  });

  it("declares every top-vote tie a co-winner", () => {
    expect(winnersFromTally({ a: 2, b: 2, c: 1 }).sort()).toEqual(["a", "b"]);
    expect(winnersFromTally({ a: 1, b: 0 })).toEqual(["a"]);
    expect(winnersFromTally({})).toEqual([]);
  });
});

describe("Go Force GOTY Call resolution and combined tallies", () => {
  it("resolves 0 calls as none, 1 call as succeeded, and 2+ calls as clashed", () => {
    expect(resolveGotyCalls([])).toEqual({ outcome: "none", succeededCall: null, clashedCalls: [] });

    const solo = [{ callerAccountId: "p1", sessionGameId: "g1" }];
    expect(resolveGotyCalls(solo)).toEqual({
      outcome: "succeeded",
      succeededCall: solo[0],
      clashedCalls: [],
    });

    const clash = [
      { callerAccountId: "p1", sessionGameId: "g1" },
      { callerAccountId: "p2", sessionGameId: "g2" },
    ];
    expect(resolveGotyCalls(clash)).toEqual({
      outcome: "clashed",
      succeededCall: null,
      clashedCalls: clash,
    });
  });

  it("adds endorsement bonus points to ordinary tallies and preserves co-winner ties", () => {
    const ordinary = { g1: 4, g2: 3 };
    const endorsements = { g2: 1 };
    expect(combinedFinalTally(ordinary, endorsements)).toEqual({ g1: 4, g2: 4 });
    expect(finalBallotWinners(ordinary, endorsements)).toEqual(["g1", "g2"]);
    expect(finalBallotWinners({ g1: 2, g2: 1 }, { g2: 2 })).toEqual(["g2"]);
  });
});
