import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getVerifiedSession: vi.fn(),
  publishGoForceSessionUpdate: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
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
    from: mocks.from,
  })),
}));

import { closeGoForceFinalBallot, submitGoForceFinalBallot } from "@/features/go-force/ballot-actions";

const sessionId = "10000000-0000-4000-8000-000000000001";
const finalistId = "20000000-0000-4000-8000-000000000001";
const userId = "30000000-0000-4000-8000-000000000001";

function mockSessionLookup() {
  mocks.from.mockReturnValue({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: { id: sessionId }, error: null }),
      }),
    }),
  });
}

describe("Go Force final ballot actions", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("submits a final ballot and broadcasts update", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId, roles: ["reader"] });
    mockSessionLookup();
    mocks.rpc.mockResolvedValue({ data: { sessionId, finalistGameId: finalistId }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    formData.set("finalistGameId", finalistId);
    formData.set("remark", "My GOTY!");
    const result = await submitGoForceFinalBallot({}, formData);

    expect(result.error).toBeUndefined();
    expect(result.success).toBe("Final ballot submitted.");
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledWith(sessionId);
  });

  it("closes the final ballot without an 80% completion gate", async () => {
    mocks.getVerifiedSession.mockResolvedValue({ userId, roles: ["admin"] });
    mockSessionLookup();
    mocks.rpc.mockResolvedValue({ data: { status: "complete", submitted: 1 }, error: null });

    const formData = new FormData();
    formData.set("sessionId", sessionId);
    const result = await closeGoForceFinalBallot({}, formData);

    expect(result.error).toBeUndefined();
    expect(result.success).toBe("Final ballot closed. The GOTY result is ready for review.");
    expect(mocks.publishGoForceSessionUpdate).toHaveBeenCalledWith(sessionId);
  });
});
