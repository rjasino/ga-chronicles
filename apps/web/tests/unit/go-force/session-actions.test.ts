import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getVerifiedSession: vi.fn(),
  publishGoForceSessionUpdate: vi.fn(),
  refresh: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("next/cache", () => ({
  refresh: mocks.refresh,
}));
vi.mock("@/lib/supabase/session", () => ({
  getVerifiedSession: mocks.getVerifiedSession,
}));
vi.mock("@/features/go-force/realtime-broadcast", () => ({
  publishGoForceSessionUpdate: mocks.publishGoForceSessionUpdate,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    rpc: mocks.rpc,
  })),
}));

import {
  createGoForceSession,
  selfJoinGoForceSession,
  toggleGoForceParticipantActive,
  toggleGoForceSelfJoin,
} from "@/features/go-force/session-actions";

const sessionId = "10000000-0000-4000-8000-000000000001";
const userId = "20000000-0000-4000-8000-000000000001";

describe("Go Force session actions", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("creates a session with 0 initial participants and custom pack/go overrides", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId, roles: ["admin"] });
    mocks.rpc.mockResolvedValue({ data: sessionId, error: null });

    const formData = new FormData();
    formData.set("gotyYear", "2026");
    formData.set("round1PackSize", "12");
    formData.set("round2PackSize", "6");
    formData.set("round3PackSize", "3");
    formData.set("round1GoLimit", "4");
    formData.set("round2GoLimit", "2");
    formData.set("round3GoLimit", "1");
    formData.set("selfJoinEnabled", "on");

    const result = await createGoForceSession({}, formData);
    expect(result.error).toBeUndefined();
    expect(result.sessionId).toBe(sessionId);
    expect(mocks.rpc).toHaveBeenCalledWith("go_force_create_session", {
      target_goty_year: 2026,
      target_participant_ids: [],
      pack_sizes: [12, 6, 3],
      go_limits: [4, 2, 1],
      self_join_enabled: true,
    });
  });

  it("allows signed-in users to self-join a session", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId, roles: ["reader"] });
    mocks.rpc.mockResolvedValue({ data: { sessionId, active: true }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    const result = await selfJoinGoForceSession({}, formData);

    expect(result.error).toBeUndefined();
    expect(result.active).toBe(true);
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledWith(sessionId);
  });

  it("allows facilitators to toggle self-join and participants/facilitators to toggle Active/Away", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId, roles: ["admin"] });
    mocks.rpc
      .mockResolvedValueOnce({ data: false, error: null })
      .mockResolvedValueOnce({ data: { active: false, autoClosed: true }, error: null });

    const selfJoinForm = new FormData();
    selfJoinForm.set("sessionId", sessionId);
    selfJoinForm.set("enabled", "false");
    const toggleResult = await toggleGoForceSelfJoin({}, selfJoinForm);
    expect(toggleResult.selfJoinEnabled).toBe(false);

    const activeForm = new FormData();
    activeForm.set("sessionId", sessionId);
    activeForm.set("accountId", userId);
    activeForm.set("active", "false");
    const activeResult = await toggleGoForceParticipantActive({}, activeForm);
    expect(activeResult.active).toBe(false);
    expect(activeResult.autoClosed).toBe(true);
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledTimes(2);
  });
});
