import {
  GO_FORCE_ROUND_NUMBERS,
  type GoForcePackVote,
  type GoForceRound,
  type GoVoteQuotaUsage,
  type PackWithCards,
  type SelectionWithVotes,
} from "@/features/go-force/types";
import { goLimitForRound } from "@/features/go-force/rules";

export function buildPlayerGoVoteQuotas(
  participantId: string,
  rounds: GoForceRound[],
  selections: SelectionWithVotes[],
  packs: PackWithCards[] = [],
  ownPackVotes: GoForcePackVote[] = [],
): GoVoteQuotaUsage[] {
  const roundIds = new Map(rounds.map((round) => [round.id, round.round_number]));
  const roundsByNumber = new Map(rounds.map((round) => [round.round_number, round]));
  const packRoundByPackId = new Map(packs.map((pack) => [pack.id, pack.round_id]));

  return GO_FORCE_ROUND_NUMBERS.map((roundNumber) => {
    const roundRow = roundsByNumber.get(roundNumber);
    const limit = goLimitForRound(roundNumber, roundRow?.go_limit);

    const legacyUsed = selections
      .filter((selection) => roundIds.get(selection.round_id) === roundNumber)
      .flatMap((selection) => selection.votes)
      .filter(
        (vote) =>
          vote.participant_account_id === participantId &&
          vote.choice === "go" &&
          vote.submitted_at !== null,
      ).length;

    const packUsed = ownPackVotes.filter((vote) => {
      if (vote.participant_account_id !== participantId) return false;
      const roundId = packRoundByPackId.get(vote.pack_id);
      return roundId ? roundIds.get(roundId) === roundNumber : false;
    }).length;

    const used = legacyUsed + packUsed;

    return {
      roundNumber,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      started: Boolean(roundRow && roundRow.status !== "pending"),
    };
  });
}
