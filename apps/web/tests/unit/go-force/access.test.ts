import { describe, expect, it } from "vitest";
import {
  canAccessGoForceSession,
  canCloseFinalBallot,
  canClosePack,
  canOpenPack,
  canPublishResults,
  canSelfJoinGoForceSession,
  canStartGoForceSession,
  canSubmitFinalBallot,
  canSubmitPackVotes,
  canToggleParticipantActive,
  canToggleSelfJoin,
  canUnlockPackVotes,
  canSeeGoForceNavigation,
  canViewGoForcePage,
  canViewLiveGoForceSession,
  canViewResults,
  GO_FORCE_MAX_ROSTER,
  isActiveParticipant,
} from "@/features/go-force/access";

const gameMasterId = "33333333-3333-4333-8333-333333333333";
const playerId = "44444444-4444-4444-8444-444444444444";
const outsiderId = "55555555-5555-4555-8555-555555555555";

const baseContext = {
  roles: [] as const,
  session: { gameMasterId, status: "ready" as const, selfJoinEnabled: true },
  participantIds: [playerId],
};

describe("Go Force access rules", () => {
  it("lets admins see a hidden public page", () => {
    expect(canViewGoForcePage(false, ["reader"])).toBe(false);
    expect(canViewGoForcePage(true, ["reader"])).toBe(true);
    expect(canViewGoForcePage(false, ["admin"])).toBe(true);
  });

  it("shows navigation to admins always and to signed-in users on a visible active session", () => {
    expect(canSeeGoForceNavigation(false, false, ["admin"])).toBe(true);
    expect(canSeeGoForceNavigation(true, false, ["admin"])).toBe(true);
    expect(canSeeGoForceNavigation(true, true, ["reader"])).toBe(true);
    expect(canSeeGoForceNavigation(false, true, ["reader"])).toBe(false);
    expect(canSeeGoForceNavigation(true, false, ["reader"])).toBe(false);
  });

  it("admits signed-in spectators, roster players, game masters, and admins to live sessions", () => {
    expect(canViewLiveGoForceSession({ userId: outsiderId, session: { status: "live" } })).toBe(true);
    expect(canViewLiveGoForceSession({ userId: null, session: { status: "live" } })).toBe(false);

    expect(canAccessGoForceSession({ ...baseContext, userId: gameMasterId, roles: ["reader"] })).toBe(true);
    expect(canAccessGoForceSession({ ...baseContext, userId: playerId, roles: ["reader"] })).toBe(true);
    expect(canAccessGoForceSession({ ...baseContext, userId: "99999999-9999-4999-8999-999999999999", roles: ["admin"] })).toBe(true);
    expect(canAccessGoForceSession({ ...baseContext, userId: outsiderId, roles: ["reader"] })).toBe(true);
    expect(canAccessGoForceSession({ ...baseContext, userId: null, roles: [] })).toBe(false);
  });

  it("only controls a session as game master or admin", () => {
    expect(canStartGoForceSession({ ...baseContext, userId: gameMasterId, roles: [] })).toBe(true);
    expect(canStartGoForceSession({ ...baseContext, userId: playerId, roles: [] })).toBe(false);
    expect(canOpenPack({ ...baseContext, userId: gameMasterId, roles: [], session: { gameMasterId, status: "live" } })).toBe(true);
    expect(canClosePack({ ...baseContext, userId: gameMasterId, roles: [], session: { gameMasterId, status: "live" } })).toBe(true);
    expect(canCloseFinalBallot({ ...baseContext, userId: gameMasterId, roles: [], session: { gameMasterId, status: "final_ballot" } })).toBe(true);
    expect(canToggleSelfJoin({ ...baseContext, userId: gameMasterId, roles: [] })).toBe(true);
    expect(canToggleSelfJoin({ ...baseContext, userId: playerId, roles: [] })).toBe(false);
  });

  it("supports open self-join within roster cap and active/away toggling", () => {
    expect(
      canSelfJoinGoForceSession({
        userId: outsiderId,
        session: { status: "live", selfJoinEnabled: true },
        rosterCount: 10,
      }),
    ).toBe(true);
    expect(
      canSelfJoinGoForceSession({
        userId: outsiderId,
        session: { status: "live", selfJoinEnabled: false },
        rosterCount: 10,
      }),
    ).toBe(false);
    expect(
      canSelfJoinGoForceSession({
        userId: outsiderId,
        session: { status: "live", selfJoinEnabled: true },
        rosterCount: GO_FORCE_MAX_ROSTER,
      }),
    ).toBe(false);
    expect(
      canSelfJoinGoForceSession({
        userId: playerId,
        session: { status: "live", selfJoinEnabled: true },
        rosterCount: 1,
        isAlreadyActiveParticipant: true,
      }),
    ).toBe(false);

    expect(
      isActiveParticipant(playerId, [
        { account_id: playerId, active: true },
        { account_id: outsiderId, active: false },
      ]),
    ).toBe(true);
    expect(
      isActiveParticipant(outsiderId, [
        { account_id: playerId, active: true },
        { account_id: outsiderId, active: false },
      ]),
    ).toBe(false);

    expect(canToggleParticipantActive({ ...baseContext, userId: playerId }, playerId)).toBe(true);
    expect(canToggleParticipantActive({ ...baseContext, userId: outsiderId }, playerId)).toBe(false);
    expect(canToggleParticipantActive({ ...baseContext, userId: gameMasterId }, playerId)).toBe(true);
  });

  it("requires a completed published session for public results", () => {
    expect(canViewResults("complete", true, ["reader"])).toBe(true);
    expect(canViewResults("complete", false, ["reader"])).toBe(false);
    expect(canViewResults("final_ballot", true, ["reader"])).toBe(false);
    expect(canViewResults("final_ballot", false, ["admin"])).toBe(true);
    expect(canPublishResults("complete", ["admin"])).toBe(true);
    expect(canPublishResults("live", ["admin"])).toBe(false);
  });

  it("enforces go quotas, active status, and pack lock-in/unlock rules", () => {
    const allowed = {
      sessionStatus: "live" as const,
      roundStatus: "active" as const,
      roundNumber: 1,
      roundGoLimit: 3,
      packClosed: false,
      isActiveParticipant: true,
      usedGoInEarlierPacks: 1,
      selectedGoCount: 2,
    };
    expect(canSubmitPackVotes(allowed)).toBe(true);
    expect(canSubmitPackVotes({ ...allowed, selectedGoCount: 3 })).toBe(false);
    expect(canSubmitPackVotes({ ...allowed, packClosed: true })).toBe(false);
    expect(canSubmitPackVotes({ ...allowed, isActiveParticipant: false })).toBe(false);

    expect(
      canUnlockPackVotes({
        sessionStatus: "live",
        roundStatus: "active",
        packClosed: false,
        isActiveParticipant: true,
        isLockedIn: true,
      }),
    ).toBe(true);
    expect(
      canUnlockPackVotes({
        sessionStatus: "live",
        roundStatus: "active",
        packClosed: true,
        isActiveParticipant: true,
        isLockedIn: true,
      }),
    ).toBe(false);
  });

  it("accepts one final ballot from an active participant", () => {
    expect(canSubmitFinalBallot({ sessionStatus: "final_ballot", isParticipant: true, hasSubmitted: false })).toBe(true);
    expect(canSubmitFinalBallot({ sessionStatus: "final_ballot", isParticipant: true, hasSubmitted: true })).toBe(false);
    expect(canSubmitFinalBallot({ sessionStatus: "live", isParticipant: true, hasSubmitted: false })).toBe(false);
  });
});
