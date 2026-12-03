import { describe, expect, it } from "vitest";
import {
  finalBallotInputSchema,
  gameVoteInputSchema,
  packActionInputSchema,
  packVoteInputSchema,
  parseFinalBallotForm,
  parseGameVoteForm,
  parsePackIdForm,
  parsePackVoteForm,
} from "@/features/go-force/schemas";

const selectionId = "11111111-1111-4111-8111-111111111111";
const sessionId = "22222222-2222-4222-8222-222222222222";
const gameId1 = "33333333-3333-4333-8333-333333333333";
const gameId2 = "44444444-4444-4444-8444-444444444444";

describe("Go Force input schemas", () => {
  it("accepts go and no-go game votes", () => {
    expect(gameVoteInputSchema.safeParse({ selectionId, choice: "go" }).success).toBe(true);
    expect(gameVoteInputSchema.safeParse({ selectionId, choice: "no-go" }).success).toBe(true);
  });

  it("rejects abstentions and malformed selection ids from player input", () => {
    expect(gameVoteInputSchema.safeParse({ selectionId, choice: "abstain" }).success).toBe(false);
    expect(gameVoteInputSchema.safeParse({ selectionId: "not-a-uuid", choice: "go" }).success).toBe(false);
  });

  it("trims an optional final-ballot remark", () => {
    const parsed = finalBallotInputSchema.safeParse({ sessionId, finalistGameId: selectionId, remark: "  Still thinking  " });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.remark).toBe("Still thinking");
  });

  it("rejects a remark over 500 characters", () => {
    expect(
      finalBallotInputSchema.safeParse({ sessionId, finalistGameId: selectionId, remark: "x".repeat(501) }).success,
    ).toBe(false);
  });

  it("rejects a missing finalist", () => {
    expect(finalBallotInputSchema.safeParse({ sessionId, finalistGameId: "", remark: "" }).success).toBe(false);
  });

  it("reads hidden form fields for votes and ballots", () => {
    const voteForm = new FormData();
    voteForm.set("selectionId", selectionId);
    voteForm.set("choice", "no-go");
    expect(parseGameVoteForm(voteForm).success).toBe(true);

    const ballotForm = new FormData();
    ballotForm.set("sessionId", sessionId);
    ballotForm.set("finalistGameId", selectionId);
    ballotForm.set("remark", "A remarkable year.");
    const ballot = parseFinalBallotForm(ballotForm);
    expect(ballot.success).toBe(true);
    if (ballot.success) expect(ballot.data.remark).toBe("A remarkable year.");
  });

  it("validates pack vote submission, unlock, and close forms", () => {
    expect(
      packVoteInputSchema.safeParse({ packId: selectionId, selectedGameIds: [gameId1, gameId2] })
        .success,
    ).toBe(true);
    expect(packActionInputSchema.safeParse({ packId: "bad-id" }).success).toBe(false);

    const packVoteForm = new FormData();
    packVoteForm.set("packId", selectionId);
    packVoteForm.append("selectedGameIds", gameId1);
    packVoteForm.append("selectedGameIds", gameId1);
    packVoteForm.append("selectedGameIds", gameId2);
    const parsedPackVote = parsePackVoteForm(packVoteForm);
    expect(parsedPackVote.success).toBe(true);
    if (parsedPackVote.success) {
      expect(parsedPackVote.data.selectedGameIds).toEqual([gameId1, gameId2]);
    }

    const packIdForm = new FormData();
    packIdForm.set("packId", selectionId);
    expect(parsePackIdForm(packIdForm).success).toBe(true);
  });

  it("validates optional gotyCallGameId on pack and final-ballot forms", () => {
    expect(
      packVoteInputSchema.safeParse({
        packId: selectionId,
        selectedGameIds: [gameId1],
        gotyCallGameId: gameId1,
      }).success,
    ).toBe(true);

    // Must also vote Go on the Called card
    expect(
      packVoteInputSchema.safeParse({
        packId: selectionId,
        selectedGameIds: [gameId1],
        gotyCallGameId: gameId2,
      }).success,
    ).toBe(false);

    const ballotForm = new FormData();
    ballotForm.set("sessionId", sessionId);
    ballotForm.set("finalistGameId", gameId1);
    ballotForm.set("gotyCallGameId", gameId2);
    const parsedBallot = parseFinalBallotForm(ballotForm);
    expect(parsedBallot.success).toBe(true);
    if (parsedBallot.success) {
      expect(parsedBallot.data.gotyCallGameId).toBe(gameId2);
    }
  });
});
