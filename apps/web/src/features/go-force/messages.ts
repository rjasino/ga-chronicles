const messages: Record<string, string> = {
  NOT_AUTHORIZED: "Only the game master or an admin can do that.",
  INVALID_GOTY_YEAR: "Choose a year from 2000 through 2100.",
  INVALID_ROSTER: "Select between 1 and 64 players.",
  ACTIVE_ACCOUNT_REQUIRED: "Every selected player must have an active account.",
  SESSION_NOT_FOUND: "That Go Force session could not be found.",
  SESSION_NOT_READY: "This session has already started.",
  SESSION_NOT_ACTIVE: "This session is no longer accepting new players.",
  ALREADY_PARTICIPANT: "That player is already on this session's roster.",
  ROSTER_FULL: "This session already has the maximum number of players.",
  BALLOT_CLOSED: "This ballot is closed to new players.",
  SESSION_NOT_LIVE: "This session is not accepting game votes.",
  EMPTY_ROSTER: "Add at least one player before starting the session.",
  NO_ELIGIBLE_GAMES: "Add at least one eligible game for this GOTY year before starting.",
  NO_ACTIVE_ROUND: "This session has no active round.",
  ROUND_EXHAUSTED: "Every game in this round has already been selected.",
  OPEN_BALLOT: "Close the current ballot before spinning again.",
  GAME_ALREADY_SELECTED: "That game has already been selected in this round.",
  GAME_NOT_ELIGIBLE: "That game is not eligible for the active round.",
  ROUND_NOT_ACTIVE: "This round is no longer accepting votes.",
  SELECTION_NOT_FOUND: "That game selection could not be found.",
  VOTING_CLOSED: "Voting for this game is already closed.",
  INVALID_CHOICE: "Choose go or no-go.",
  NOT_A_PARTICIPANT: "You are not on this session's roster.",
  VOTE_ALREADY_SUBMITTED: "You already voted on this game.",
  GO_LIMIT_REACHED: "You have used all of your go votes for this round.",
  BALLOT_NOT_OPEN: "The final ballot is not open.",
  NOT_A_FINALIST: "Choose one of the Round 3 finalists.",
  BALLOT_ALREADY_SUBMITTED: "You already submitted this ballot.",
  NO_BALLOTS_SUBMITTED: "At least one finalist ballot must be submitted before closing.",
  REMARK_TOO_LONG: "Keep remarks at 500 characters or fewer.",
  PACK_NOT_FOUND: "That pack could not be found.",
  PACK_ALREADY_OPEN: "Close the current pack before opening another.",
  PACK_NOT_OPEN: "This pack is not currently open for voting.",
  PACK_ALREADY_CLOSED: "Voting for this pack has already closed.",
  PACK_TIMER_EXPIRED: "The timer for this pack has expired.",
  NOT_ACTIVE_PARTICIPANT: "Switch back to Active to vote on this pack.",
  INVALID_PACK_SELECTION: "Choose valid games from the open pack.",
  GO_LIMIT_EXCEEDED: "You do not have enough go votes remaining in this round.",
  SELF_JOIN_DISABLED: "Open self-join is currently closed for this session.",
  SESSION_NOT_JOINABLE: "This session is no longer accepting new participants.",
  PARTICIPANT_NOT_FOUND: "That participant is not on this session's roster.",
  GOTY_CALL_ALREADY_USED: "You have already used your GOTY Call for this session.",
  GOTY_CALL_REQUIRES_GO_VOTE: "You can only attach a GOTY Call to a card you are voting Go on.",
  GOTY_CALL_INVALID_TARGET: "Choose a valid game from this pack or finalist list for your GOTY Call.",
};

export function goForceErrorMessage(
  error: { message?: string; code?: string } | null,
  fallback: string,
): string {
  const raw = error?.message ?? "";
  const code = Object.keys(messages).find((candidate) => raw.includes(candidate));
  if (code) return messages[code];
  if (error?.code === "23505") return "That record already exists.";
  return fallback;
}
