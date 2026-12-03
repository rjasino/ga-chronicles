import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicEnv } from "@/lib/public-env";

describe("Environment configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exposes only public Supabase configuration via getPublicEnv", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:55321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "local-anon-key");

    expect(getPublicEnv()).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "http://localhost:55321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-key",
    });
  });
});
