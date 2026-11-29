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
  display_order: number;
  created_at: string;
  updated_at: string;
};

export type GoForcePageSettings = {
  id: boolean;
  page_visible: boolean;
  round_voting_seconds: number;
  round_voting_timed: boolean;
  final_ballot_seconds: number;
  final_ballot_timed: boolean;
  minimum_round_three_go_voters: number;
  wheel_fallback_enabled: boolean;
  updated_by: string | null;
  updated_at: string;
};

export type GoForceSession = {
  id: string;
  goty_year: number;
  game_master_id: string;
  status: GoForceSessionStatus;
  wheel_fallback_enabled: boolean;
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
  display_order: number;
  created_at: string;
};

export type GoForceRound = {
  id: string;
  session_id: string;
  round_number: GoForceRoundNumber;
  status: "pending" | "active" | "complete";
  go_limit: number;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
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
  results_visible: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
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
  finalBallotVotes: FinalBallotVote[];
  result: GOTYResult | null;
};

export type FacilitatorSessionView = SessionView & {
  currentRound: GoForceRound | null;
  currentSelection: SelectionWithVotes | null;
  closingSelection: SelectionWithVotes | null;
  remainingGames: SessionGameSnapshot[];
  selectionProgress: BallotProgress | null;
  finalBallotProgress: BallotProgress | null;
  roundAdvancementSummaries: RoundAdvancementSummary[];
  finalists: FinalistWithTitle[];
  ballotSubmittedCount: number;
  roundThreeGoCounts: Record<string, number>;
  minimumRoundThreeGoVoters: number;
};

export type PlayerSessionView = SessionView & {
  participant: SessionParticipant | null;
  currentRound: GoForceRound | null;
  currentSelection: SelectionWithVotes | null;
  ownVote: GameVote | null;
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
};
