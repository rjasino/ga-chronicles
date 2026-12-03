"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedSession } from "@/lib/supabase/session";
import { failureResult } from "@/lib/error-logging";
import { canManageGoForce, isGoForceAdmin, isGoForceGameMaster } from "@/features/go-force/access";
import {
  addSessionParticipantSchema,
  createSessionSchema,
  setParticipantActiveSchema,
  setSelfJoinSchema,
} from "@/features/go-force/admin-schemas";
import { sessionIdSchema } from "@/features/go-force/schemas";
import { withKnownGoForceFailure } from "@/features/go-force/action-failures";
import { publishGoForceSessionUpdate } from "@/features/go-force/realtime-broadcast";

export type SessionActionState = {
  error?: string;
  errorId?: string;
  success?: string;
  sessionId?: string;
  selfJoinEnabled?: boolean;
  active?: boolean;
  autoClosed?: boolean;
};

export async function createGoForceSession(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session || !canManageGoForce(session.roles))
    return { error: "Only an admin can create a Go Force session." };

  const r1Pack = formData.get("round1PackSize");
  const r2Pack = formData.get("round2PackSize");
  const r3Pack = formData.get("round3PackSize");
  const hasPackSizes = r1Pack !== null && r2Pack !== null && r3Pack !== null && r1Pack !== "" && r2Pack !== "" && r3Pack !== "";

  const r1Go = formData.get("round1GoLimit");
  const r2Go = formData.get("round2GoLimit");
  const r3Go = formData.get("round3GoLimit");
  const hasGoLimits = r1Go !== null && r2Go !== null && r3Go !== null && r1Go !== "" && r2Go !== "" && r3Go !== "";

  const rawSelfJoin = formData.get("selfJoinEnabled");
  const selfJoinEnabled =
    rawSelfJoin === null ? undefined : rawSelfJoin === "true" || rawSelfJoin === "on";

  const parsed = createSessionSchema.safeParse({
    gotyYear: formData.get("gotyYear"),
    participantIds: Array.from(new Set(formData.getAll("participantIds").map(String).filter(Boolean))),
    ...(hasPackSizes ? { packSizes: [r1Pack, r2Pack, r3Pack] } : {}),
    ...(hasGoLimits ? { goLimits: [r1Go, r2Go, r3Go] } : {}),
    ...(selfJoinEnabled !== undefined ? { selfJoinEnabled } : {}),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Check the session details." };

  const supabase = await createClient();
  const { data: sessionId, error } = await supabase.rpc("go_force_create_session", {
    target_goty_year: parsed.data.gotyYear,
    target_participant_ids: parsed.data.participantIds,
    ...(parsed.data.packSizes ? { pack_sizes: parsed.data.packSizes } : {}),
    ...(parsed.data.goLimits ? { go_limits: parsed.data.goLimits } : {}),
    ...(parsed.data.selfJoinEnabled !== undefined
      ? { self_join_enabled: parsed.data.selfJoinEnabled }
      : {}),
  });

  if (error) {
    if (error.code === "23505") {
      return {
        error:
          "A Go Force session for that year is already ready, live, or on the final ballot. Finish or stop it before creating another.",
      };
    }
    return withKnownGoForceFailure(
      error,
      "go-force.session.create",
      "The Go Force session could not be created.",
    );
  }
  if (typeof sessionId !== "string" || !sessionId) {
    return failureResult({
      operation: "go-force.session.create-confirm",
      error: new Error("The session creation returned no confirmation."),
      message: "The Go Force session could not be created.",
    });
  }

  refresh();
  return {
    sessionId,
    success: "Session ready. Confirm the roster or let players self-join when the show begins.",
  };
}

export async function startGoForceSession(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to start this session." };
  const sessionId = String(formData.get("sessionId") ?? "");
  if (!sessionId) return { error: "Choose a Go Force session." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("go_force_start_session", { target_session: sessionId });
  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.session.start",
      "The session could not be started.",
      {
        sessionId,
      },
    );
  }

  await publishGoForceSessionUpdate(sessionId);
  return { success: "Session started. Ready to open Pack #1." };
}

export async function addGoForceParticipant(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to add a player." };

  const parsed = addSessionParticipantSchema.safeParse({
    sessionId: formData.get("sessionId"),
    accountId: formData.get("accountId"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid player to add." };
  }

  const supabase = await createClient();
  const { data: target, error: lookupError } = await supabase
    .from("go_force_sessions")
    .select("id,game_master_id,status")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();
  if (lookupError) {
    return failureResult({
      operation: "go-force.session.add-participant-lookup",
      error: lookupError,
      message: "The Go Force session could not be loaded. Please retry.",
      context: { sessionId: parsed.data.sessionId },
    });
  }
  if (!target) return { error: "That Go Force session could not be found." };
  if (
    !isGoForceAdmin(session.roles) &&
    !isGoForceGameMaster(session.userId, target.game_master_id)
  ) {
    return { error: "Only the game master or an admin can add players." };
  }
  if (target.status !== "live" && target.status !== "final_ballot") {
    return { error: "This session is no longer accepting new players." };
  }

  const { error } = await supabase.rpc("go_force_add_session_participant", {
    target_session: parsed.data.sessionId,
    target_account: parsed.data.accountId,
  });
  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.session.add-participant",
      "The player could not be added to this session.",
      { sessionId: parsed.data.sessionId },
    );
  }

  await publishGoForceSessionUpdate(parsed.data.sessionId);
  return { success: "Player added to the session.", sessionId: parsed.data.sessionId };
}

export async function selfJoinGoForceSession(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to join this session." };

  const parsed = sessionIdSchema.safeParse(formData.get("sessionId"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid Go Force session." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("go_force_self_join_session", {
    target_session: parsed.data,
  });
  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.session.self-join",
      "Could not join this Go Force session.",
      { sessionId: parsed.data },
    );
  }

  await publishGoForceSessionUpdate(parsed.data);
  refresh();
  return {
    sessionId: parsed.data,
    active: true,
    success: "You joined the session as an active voter.",
  };
}

export async function toggleGoForceSelfJoin(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to update self-join settings." };

  const rawEnabled = formData.get("enabled");
  const parsed = setSelfJoinSchema.safeParse({
    sessionId: formData.get("sessionId"),
    enabled: rawEnabled === "true" || rawEnabled === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid Go Force session." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_set_self_join", {
    target_session: parsed.data.sessionId,
    enabled: parsed.data.enabled,
  });
  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.session.set-self-join",
      "Self-join settings could not be updated.",
      { sessionId: parsed.data.sessionId },
    );
  }

  const enabled = Boolean(data);
  await publishGoForceSessionUpdate(parsed.data.sessionId);
  return {
    sessionId: parsed.data.sessionId,
    selfJoinEnabled: enabled,
    success: enabled
      ? "Open self-join enabled. Signed-in users can join as voters."
      : "Open self-join closed. Spectators can still watch live.",
  };
}

export async function toggleGoForceParticipantActive(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to update participant status." };

  const rawActive = formData.get("active");
  const parsed = setParticipantActiveSchema.safeParse({
    sessionId: formData.get("sessionId"),
    accountId: formData.get("accountId") ?? session.userId,
    active: rawActive === "true" || rawActive === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid participant." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_set_participant_active", {
    target_session: parsed.data.sessionId,
    target_account: parsed.data.accountId,
    is_active: parsed.data.active,
  });
  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.session.set-participant-active",
      "Participant status could not be updated.",
      { sessionId: parsed.data.sessionId },
    );
  }

  await publishGoForceSessionUpdate(parsed.data.sessionId);
  const result = data as { active?: boolean; autoClosed?: boolean } | null;
  const active = result?.active ?? parsed.data.active;
  const autoClosed = Boolean(result?.autoClosed);

  return {
    sessionId: parsed.data.sessionId,
    active,
    autoClosed,
    success: active
      ? "Marked Active — included in voting and lock-in counts."
      : autoClosed
        ? "Marked Away — remaining active voters were all locked in, so the current vote closed."
        : "Marked Away — excluded from pack lock-in requirements until returning.",
  };
}

export async function deleteReadyGoForceSession(
  _state: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const session = await getVerifiedSession();
  if (!session || !canManageGoForce(session.roles))
    return { error: "Only an admin can remove a ready session." };
  const sessionId = String(formData.get("sessionId") ?? "");
  if (!sessionId) return { error: "Choose a Go Force session." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("go_force_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("status", "ready");
  if (error) {
    return failureResult({
      operation: "go-force.session.delete-ready",
      error,
      message: "Only a session that has not started can be removed.",
      context: { sessionId },
    });
  }

  refresh();
  return { success: "Ready session removed." };
}
