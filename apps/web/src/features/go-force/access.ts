import type { Role } from "@/lib/authz/permissions";
import { canSelectPackGoVotes, canSpendGo } from "@/features/go-force/rules";
import {
  GO_FORCE_SESSION_STATUSES,
  type GoForceSessionStatus,
  type GoForceVoteChoice,
} from "@/features/go-force/types";

export const GO_FORCE_MAX_ROSTER = 64;

export type GoForceAccessContext = {
  userId: string | null;
  roles: readonly Role[];
  session: { gameMasterId: string; status: GoForceSessionStatus; selfJoinEnabled?: boolean } | null;
  participantIds: readonly string[];
  activeParticipantIds?: readonly string[];
};

export function isGoForceAdmin(roles: readonly Role[]): boolean {
  return roles.includes("admin");
}

export function isGoForceGameMaster(userId: string | null, gameMasterId: string): boolean {
  return Boolean(userId) && userId === gameMasterId;
}

export function isRosterMember(userId: string | null, participantIds: readonly string[]): boolean {
  return Boolean(userId) && participantIds.includes(userId as string);
}

export function isActiveParticipant(
  userId: string | null,
  participants: readonly { account_id: string; active: boolean }[],
): boolean {
  return Boolean(userId) && participants.some((participant) => participant.account_id === userId && participant.active);
}

export function canManageGoForce(roles: readonly Role[]): boolean {
  return isGoForceAdmin(roles);
}

export function canViewGoForcePage(pageVisible: boolean, roles: readonly Role[]): boolean {
  return pageVisible || isGoForceAdmin(roles);
}

export function canSeeGoForceNavigation(pageVisible: boolean, hasActiveSession: boolean, roles: readonly Role[]): boolean {
  return isGoForceAdmin(roles) || (pageVisible && hasActiveSession);
}

/**
 * Signed-in users can view any active or completed Go Force session as spectators.
 */
export function canViewLiveGoForceSession(context: {
  userId: string | null;
  session: { status: GoForceSessionStatus } | null;
}): boolean {
  if (!context.userId || !context.session) return false;
  return GO_FORCE_SESSION_STATUSES.includes(context.session.status);
}

export function canAccessGoForceSession(context: GoForceAccessContext): boolean {
  if (!context.session) return false;
  if (isGoForceAdmin(context.roles)) return true;
  if (isGoForceGameMaster(context.userId, context.session.gameMasterId)) return true;
  return isRosterMember(context.userId, context.participantIds) || canViewLiveGoForceSession(context);
}

export function canControlGoForceSession(context: GoForceAccessContext): boolean {
  if (!context.session) return false;
  return isGoForceAdmin(context.roles) || isGoForceGameMaster(context.userId, context.session.gameMasterId);
}

export function canStartGoForceSession(context: GoForceAccessContext): boolean {
  return context.session?.status === "ready" && canControlGoForceSession(context);
}

export function canOpenPack(context: GoForceAccessContext): boolean {
  return context.session?.status === "live" && canControlGoForceSession(context);
}

export function canClosePack(context: GoForceAccessContext): boolean {
  return context.session?.status === "live" && canControlGoForceSession(context);
}

export function canDrawSelection(context: GoForceAccessContext): boolean {
  return canOpenPack(context);
}

export function canCloseSelection(context: GoForceAccessContext): boolean {
  return canClosePack(context);
}

export function canCloseFinalBallot(context: GoForceAccessContext): boolean {
  return context.session?.status === "final_ballot" && canControlGoForceSession(context);
}

export function canSelfJoinGoForceSession(context: {
  userId: string | null;
  session: { status: GoForceSessionStatus; selfJoinEnabled: boolean } | null;
  rosterCount: number;
  isAlreadyActiveParticipant?: boolean;
}): boolean {
  if (!context.userId || !context.session) return false;
  if (!context.session.selfJoinEnabled) return false;
  if (context.isAlreadyActiveParticipant) return false;
  if (context.rosterCount >= GO_FORCE_MAX_ROSTER) return false;
  return (
    context.session.status === "ready" ||
    context.session.status === "live" ||
    context.session.status === "final_ballot"
  );
}

export function canToggleSelfJoin(context: GoForceAccessContext): boolean {
  if (!context.session || !canControlGoForceSession(context)) return false;
  return (
    context.session.status === "ready" ||
    context.session.status === "live" ||
    context.session.status === "final_ballot"
  );
}

export function canToggleParticipantActive(context: GoForceAccessContext, targetAccountId: string): boolean {
  if (!context.session) return false;
  const openStatus =
    context.session.status === "ready" ||
    context.session.status === "live" ||
    context.session.status === "final_ballot";
  if (!openStatus) return false;
  if (canControlGoForceSession(context)) return true;
  return Boolean(context.userId) && context.userId === targetAccountId && isRosterMember(context.userId, context.participantIds);
}

export function canViewResults(
  status: GoForceSessionStatus,
  resultsVisible: boolean,
  roles: readonly Role[],
): boolean {
  if (isGoForceAdmin(roles)) return true;
  return status === "complete" && resultsVisible;
}

export function canPublishResults(status: GoForceSessionStatus, roles: readonly Role[]): boolean {
  return isGoForceAdmin(roles) && status === "complete";
}

export type PackVoteAccessInput = {
  sessionStatus: GoForceSessionStatus;
  roundStatus: "pending" | "active" | "complete";
  roundNumber: number;
  roundGoLimit?: number;
  packClosed: boolean;
  isActiveParticipant: boolean;
  usedGoInEarlierPacks: number;
  selectedGoCount: number;
};

export function canSubmitPackVotes(input: PackVoteAccessInput): boolean {
  if (input.sessionStatus !== "live" || input.roundStatus !== "active") return false;
  if (input.packClosed || !input.isActiveParticipant) return false;
  return canSelectPackGoVotes(
    input.roundNumber,
    input.usedGoInEarlierPacks,
    input.selectedGoCount,
    input.roundGoLimit,
  );
}

export function canUnlockPackVotes(input: {
  sessionStatus: GoForceSessionStatus;
  roundStatus: "pending" | "active" | "complete";
  packClosed: boolean;
  isActiveParticipant: boolean;
  isLockedIn: boolean;
}): boolean {
  if (input.sessionStatus !== "live" || input.roundStatus !== "active") return false;
  return !input.packClosed && input.isActiveParticipant && input.isLockedIn;
}

export type GameVoteAccessInput = {
  sessionStatus: GoForceSessionStatus;
  roundStatus: "pending" | "active" | "complete";
  roundNumber: number;
  votingClosed: boolean;
  isParticipant: boolean;
  hasSubmitted: boolean;
  usedGo: number;
  choice: GoForceVoteChoice;
};

export function canSubmitGameVote(input: GameVoteAccessInput): boolean {
  if (input.sessionStatus !== "live" || input.roundStatus !== "active") return false;
  if (input.votingClosed || !input.isParticipant || input.hasSubmitted) return false;
  if (input.choice === "abstain") return false;
  return input.choice === "no-go" || canSpendGo(input.roundNumber, input.usedGo);
}

export function canSubmitFinalBallot(input: {
  sessionStatus: GoForceSessionStatus;
  isParticipant: boolean;
  hasSubmitted: boolean;
}): boolean {
  return input.sessionStatus === "final_ballot" && input.isParticipant && !input.hasSubmitted;
}
