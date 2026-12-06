export const GO_FORCE_ROUND_NUMBERS = [1, 2, 3] as const;

export type GoForceRoundNumber = (typeof GO_FORCE_ROUND_NUMBERS)[number];

export const GO_FORCE_SESSION_STATUSES = [
  "ready",
  "live",
  "final_ballot",
  "complete",
  "stopped_no_finalists",
  "incomplete_vote_threshold",
] as const;

export type GoForceSessionStatus = (typeof GO_FORCE_SESSION_STATUSES)[number];

export type GoForceSessionMode = "selections" | "packs";

export type GoForceVoteChoice = "go" | "no-go" | "abstain";

export type AnnualGameEligibility = "eligible" | "ineligible";

export type AnnualGame = {
  id: string;
  goty_year: number;
  title: string;
  developer: string | null;
  publisher: string | null;
  genre: string | null;
  platforms: string[] | null;
  release_date: string | null;
  cover_art_url: string | null;
  youtube_video_trailer: string | null;
  eligibility_state: AnnualGameEligibility;
  balanced_pack?: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type GoForcePageSettings = {
  id: boolean;
  page_visible: boolean;
  round_1_pack_size: number;
  round_2_pack_size: number;
  round_3_pack_size: number;
  round_1_go_limit: number;
  round_2_go_limit: number;
  round_3_go_limit: number;
  default_self_join_enabled: boolean;
  round_voting_seconds: number;
  round_voting_timed: boolean;
  final_ballot_seconds: number;
  final_ballot_timed: boolean;
  minimum_round_three_go_voters: number;
  updated_by: string | null;
  updated_at: string;
};

export type GoForceSession = {
  id: string;
  goty_year: number;
  game_master_id: string;
  status: GoForceSessionStatus;
  session_mode: GoForceSessionMode;
  self_join_enabled: boolean;
  started_at: string | null;
  final_ballot_deadline_at: string | null;
  completed_at: string | null;
  vote_completion_percentage: number | null;
  created_at: string;
  updated_at: string;
};

export type SessionParticipant = {
  session_id: string;
  account_id: string;
  display_name_snapshot: string;
  roster_order: number;
  active: boolean;
  goty_call_used?: boolean;
  created_at: string;
};

export type ActiveGoForceAccountOption = {
  id: string;
  username: string;
  display_name: string | null;
};

export type SessionGameSnapshot = {
  id: string;
  session_id: string;
  annual_game_id: string | null;
  title_snapshot: string;
  developer_snapshot: string | null;
  publisher_snapshot: string | null;
  genre_snapshot: string | null;
  cover_art_url_snapshot: string | null;
  release_date_snapshot: string | null;
  platforms_snapshot: string[] | null;
  youtube_video_trailer_snapshot: string | null;
  source_year: number;
  balanced_pack_snapshot?: boolean;
  display_order: number;
  created_at: string;
};

export type GoForceRound = {
  id: string;
  session_id: string;
  round_number: GoForceRoundNumber;
  status: "pending" | "active" | "complete";
  pack_size: number;
  go_limit: number;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
};

export type GoForcePack = {
  id: string;
  round_id: string;
  pack_number: number;
  is_extra_pack?: boolean;
  opened_at: string;
  voting_deadline_at: string | null;
  closed_at: string | null;
  created_at: string;
};

export type GoForcePackCard = {
  id: string;
  pack_id: string;
  round_id: string;
  session_game_id: string;
  card_order: number;
  advancement_outcome: "pending" | "advanced" | "eliminated";
};

export type GoForcePackVote = {
  id: string;
  pack_card_id: string;
  pack_id: string;
  participant_account_id: string;
  created_at: string;
};

export type GoForcePackLockIn = {
  pack_id: string;
  participant_account_id: string;
  locked_at: string;
};

export type PackCardWithDetails = GoForcePackCard & {
  game: SessionGameSnapshot | null;
  goCount: number;
  goVoters: string[];
};

export type PackWithCards = GoForcePack & {
  isExtraPack?: boolean;
  round: GoForceRound | null;
  cards: PackCardWithDetails[];
  lockedActiveCount: number;
  activeParticipantCount: number;
};

export type GameSelection = {
  id: string;
  round_id: string;
  session_game_id: string;
  selection_order: number;
  selected_at: string;
  voting_deadline_at: string | null;
  voting_closed_at: string | null;
  advancement_outcome: "pending" | "advanced" | "eliminated";
};

export type GameVote = {
  id: string;
  selection_id: string;
  participant_account_id: string;
  choice: GoForceVoteChoice;
  submitted_at: string | null;
  closed_at: string | null;
  created_at: string;
};

export type FinalBallotVote = {
  id: string;
  session_id: string;
  participant_account_id: string;
  finalist_game_id: string | null;
  remark: string | null;
  submitted_at: string | null;
  closed_at: string | null;
  created_at: string;
};

export type GOTYResult = {
  id: string;
  session_id: string;
  winner_game_ids: string[];
  final_vote_totals: Record<string, number>;
  ordinary_vote_totals?: Record<string, number>;
  endorsement_totals?: Record<string, number>;
  results_visible: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type GotyCallOutcome = "pending" | "succeeded" | "clashed";

export type GoForceGotyCall = {
  id: string;
  session_id: string;
  round_number: GoForceRoundNumber | null;
  pack_id: string | null;
  is_final_ballot: boolean;
  caller_account_id: string;
  session_game_id: string;
  outcome: GotyCallOutcome;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

export type GoForceGotyEndorsement = {
  id: string;
  session_id: string;
  session_game_id: string;
  source_call_id: string;
  caller_account_id: string;
  source_round_number: GoForceRoundNumber | null;
  source_pack_id: string | null;
  created_at: string;
};

export type GotyCallReveal = {
  callId: string;
  callerAccountId: string;
  callerName: string;
  gameId: string;
  gameTitle: string;
  outcome: "succeeded" | "clashed";
  resolvedAt: string | null;
  roundNumber: GoForceRoundNumber | null;
  packId: string | null;
  isFinalBallot: boolean;
};

export type GotyCallHistoryEntry = GotyCallReveal & {
  packNumber: number | null;
};

export type SelectionWithVotes = GameSelection & {
  game: SessionGameSnapshot | null;
  round: GoForceRound | null;
  votes: GameVote[];
};

export type BallotProgress = {
  eligible: number;
  submitted: number;
};

export type ClosedSelectionSummary = {
  outcome: "advanced" | "eliminated";
  goVotes: number;
  noGoVotes: number;
  abstainVotes: number;
};

export type RoundAdvancementGame = {
  gameId: string;
  title: string;
  goVotes: number;
};

export type RoundAdvancementSummary = {
  roundNumber: GoForceRoundNumber;
  status: "active" | "complete";
  games: RoundAdvancementGame[];
};

export type GoVoteQuotaUsage = {
  roundNumber: GoForceRoundNumber;
  limit: number;
  used: number;
  remaining: number;
  started: boolean;
};

export type FinalistWithTitle = {
  gameId: string;
  title: string;
  votes: number;
  ordinaryVotes?: number;
  endorsementVotes?: number;
  developer: string | null;
  publisher: string | null;
  genre: string | null;
  platforms: string[] | null;
  releaseDate: string | null;
  coverArtUrl: string | null;
  youtubeVideoTrailer: string | null;
};

export type SessionView = {
  session: GoForceSession;
  participants: SessionParticipant[];
  games: SessionGameSnapshot[];
  rounds: GoForceRound[];
  selections: SelectionWithVotes[];
  packs: PackWithCards[];
  finalBallotVotes: FinalBallotVote[];
  result: GOTYResult | null;
  endorsementCountsByGameId?: Record<string, number>;
  packCallRevealsByPackId?: Record<string, GotyCallReveal[]>;
  finalBallotCallReveals?: GotyCallReveal[];
};

export type FacilitatorSessionView = SessionView & {
  currentRound: GoForceRound | null;
  currentSelection: SelectionWithVotes | null;
  closingSelection: SelectionWithVotes | null;
  currentPack: PackWithCards | null;
  closingPack: PackWithCards | null;
  remainingGames: SessionGameSnapshot[];
  selectionProgress: BallotProgress | null;
  packProgress: BallotProgress | null;
  finalBallotProgress: BallotProgress | null;
  roundAdvancementSummaries: RoundAdvancementSummary[];
  finalists: FinalistWithTitle[];
  ballotSubmittedCount: number;
  roundThreeGoCounts: Record<string, number>;
  minimumRoundThreeGoVoters: number;
};

export type PlayerSessionView = SessionView & {
  participant: SessionParticipant | null;
  rosterEntry: SessionParticipant | null;
  isSpectator: boolean;
  currentRound: GoForceRound | null;
  currentSelection: SelectionWithVotes | null;
  currentPack: PackWithCards | null;
  closingPack: PackWithCards | null;
  ownVote: GameVote | null;
  ownPackSelectedGameIds: string[];
  ownPackLockedIn: boolean;
  viewerPendingCallGameId?: string | null;
  ownFinalBallotVote: FinalBallotVote | null;
  goVotesUsedInRound: number;
  goVoteQuotas: GoVoteQuotaUsage[];
  roundAdvancementSummaries: RoundAdvancementSummary[];
  closedSelectionSummaries: Record<string, ClosedSelectionSummary>;
  finalists: FinalistWithTitle[];
};

export type PublicResultsView = SessionView & {
  finalists: FinalistWithTitle[];
  winners: FinalistWithTitle[];
  roundThreeSelections: SelectionWithVotes[];
  roundsWithPacks: { round: GoForceRound; packs: PackWithCards[] }[];
  ordinaryVoteTotals?: Record<string, number>;
  endorsementTotals?: Record<string, number>;
  finalVoteTotals?: Record<string, number>;
  gotyCallHistory?: GotyCallHistoryEntry[];
};
