import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getVerifiedSession: vi.fn(),
  getFacilitatorSessionView: vi.fn(),
  publishGoForceSessionUpdate: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/supabase/session", () => ({
  getVerifiedSession: mocks.getVerifiedSession,
}));
vi.mock("@/features/go-force/session-queries", () => ({
  getFacilitatorSessionView: mocks.getFacilitatorSessionView,
}));
vi.mock("@/features/go-force/realtime-broadcast", () => ({
  publishGoForceSessionUpdate: mocks.publishGoForceSessionUpdate,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    rpc: mocks.rpc,
    from: mocks.from,
  })),
}));

import {
  closeGoForcePack,
  expireGoForcePack,
  openGoForcePack,
  submitGoForcePackVotes,
  unlockGoForcePackVotes,
} from "@/features/go-force/game-actions";

const sessionId = "10000000-0000-4000-8000-000000000001";
const packId = "20000000-0000-4000-8000-000000000001";
const gameId1 = "30000000-0000-4000-8000-000000000001";
const gameId2 = "30000000-0000-4000-8000-000000000002";
const adminId = "40000000-0000-4000-8000-000000000001";

describe("Go Force pack game actions", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("opens a CSPRNG-shuffled pack and broadcasts update", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId: adminId, roles: ["admin"] });
    mocks.getFacilitatorSessionView.mockResolvedValue({
      session: { id: sessionId, game_master_id: adminId, status: "live" },
      currentRound: { id: "r1", round_number: 1, pack_size: 2, go_limit: 3 },
      currentPack: null,
      remainingGames: [{ id: gameId1 }, { id: gameId2 }],
    });
    mocks.rpc.mockResolvedValue({ data: { packId, packNumber: 1 }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    const result = await openGoForcePack({}, formData);

    expect(result.error).toBeUndefined();
    expect(result.packId).toBe(packId);
    expect(result.packNumber).toBe(1);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "go_force_open_pack",
      expect.objectContaining({
        target_session: sessionId,
        shuffled_card_game_ids: expect.arrayContaining([gameId1, gameId2]),
      }),
    );
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledWith(sessionId);
  });

  it("submits pack votes and reports auto-close when last active player locks in", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId: adminId, roles: ["reader"] });
    mocks.rpc.mockResolvedValue({ data: { packId, lockedIn: true, autoClosed: true }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    formData.set("packId", packId);
    formData.append("selectedGameIds", gameId1);
    const result = await submitGoForcePackVotes({}, formData);

    expect(result.error).toBeUndefined();
    expect(result.success).toMatch(/closed/i);
    expect(mocks.rpc).toHaveBeenCalledWith("go_force_submit_pack_selection", {
      target_pack: packId,
      selected_game_ids: [gameId1],
      target_goty_call_game_id: null,
    });
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledWith(sessionId);
  });

  it("submits pack votes with an attached GOTY Call", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId: adminId, roles: ["reader"] });
    mocks.rpc.mockResolvedValue({ data: { packId, lockedIn: true, autoClosed: false }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    formData.set("packId", packId);
    formData.append("selectedGameIds", gameId1);
    formData.set("gotyCallGameId", gameId1);
    const result = await submitGoForcePackVotes({}, formData);

    expect(result.error).toBeUndefined();
    expect(mocks.rpc).toHaveBeenCalledWith("go_force_submit_pack_selection", {
      target_pack: packId,
      selected_game_ids: [gameId1],
      target_goty_call_game_id: gameId1,
    });
  });

  it("unlocks pack selection and broadcasts update", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId: adminId, roles: ["reader"] });
    mocks.rpc.mockResolvedValue({ data: { packId, unlocked: true }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    formData.set("packId", packId);
    const result = await unlockGoForcePackVotes({}, formData);

    expect(result.error).toBeUndefined();
    expect(mocks.rpc).toHaveBeenCalledWith("go_force_unlock_pack_selection", {
      target_pack: packId,
    });
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledWith(sessionId);
  });

  it("closes a pack manually and expires a pack on timeout", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId: adminId, roles: ["admin"] });
    mocks.rpc
      .mockResolvedValueOnce({ data: { packId, closed: true, advancedCount: 2 }, error: null })
      .mockResolvedValueOnce({ data: { closed: true }, error: null });

    const closeForm = new FormData();
    closeForm.set("sessionId", sessionId);
    closeForm.set("packId", packId);
    const closeResult = await closeGoForcePack({}, closeForm);
    expect(closeResult.success).toContain("2 games advance");

    const expireResult = await expireGoForcePack(packId, sessionId);
    expect(expireResult).toEqual({ closed: true });
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledTimes(2);
  });
});
