"use server";

import { createClient } from "@/lib/supabase/server";
import { getVerifiedSession } from "@/lib/supabase/session";
import { getFacilitatorSessionView } from "@/features/go-force/session-queries";
import { withKnownGoForceFailure } from "@/features/go-force/action-failures";
import { failureResult } from "@/lib/error-logging";
import { publishGoForceSessionUpdate } from "@/features/go-force/realtime-broadcast";
import { drawBalancedPack } from "@/features/go-force/pack-shuffle";
import { parsePackIdForm, parsePackVoteForm } from "@/features/go-force/schemas";

export type GameActionState = {
  error?: string;
  errorId?: string;
  success?: string;
  packId?: string;
  packNumber?: number;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolveSessionIdForPack(packId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("go_force_packs")
    .select("round_id, go_force_rounds!inner(session_id)")
    .eq("id", packId)
    .maybeSingle();

  const roundJoin = data?.go_force_rounds as
    { session_id?: string } | { session_id?: string }[] | null;
  if (Array.isArray(roundJoin)) {
    return roundJoin[0]?.session_id ?? null;
  }
  return roundJoin?.session_id ?? null;
}

export async function openGoForcePack(
  _state: GameActionState,
  formData: FormData,
): Promise<GameActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to open a pack." };

  const sessionId = String(formData.get("sessionId") ?? "");
  if (!UUID_PATTERN.test(sessionId)) {
    return { error: "Choose a valid Go Force session." };
  }

  let view;
  try {
    view = await getFacilitatorSessionView(sessionId);
  } catch (error) {
    return failureResult({
      operation: "go-force.pack.load",
      error,
      message: "The Go Force session could not be loaded. Please retry.",
      context: { sessionId },
    });
  }

  if (!view) return { error: "That Go Force session could not be found." };
  if (view.session.game_master_id !== session.userId && !session.roles.includes("admin")) {
    return { error: "Only the game master or an admin can open packs." };
  }
  if (view.session.status !== "live" || !view.currentRound) {
    return { error: "This session does not have an active round." };
  }
  if (view.currentPack) {
    return { error: "Close the current pack before opening another." };
  }
  if (view.remainingGames.length === 0) {
    return { error: "Every game in this round has already been drawn." };
  }

  const { cardIds: shuffledCardIds, isExtraPack } = drawBalancedPack(
    view.remainingGames.map((game) => ({
      id: game.id,
      title: game.title_snapshot ?? "",
      isBalanced: Boolean(game.balanced_pack_snapshot),
    })),
    view.currentRound.pack_size,
    [],
  );

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_open_pack", {
    target_session: sessionId,
    shuffled_card_game_ids: shuffledCardIds,
    is_extra_pack: isExtraPack,
  });

  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.pack.open",
      "The pack could not be opened. Please retry.",
      { sessionId },
    );
  }

  const row = data as { packId?: string; packNumber?: number } | null;
  if (!row?.packId) {
    return failureResult({
      operation: "go-force.pack.open-confirm",
      error: new Error("Pack open returned no pack ID."),
      message: "The pack could not be confirmed. Please refresh the session.",
      context: { sessionId },
    });
  }

  await publishGoForceSessionUpdate(sessionId);
  return {
    packId: row.packId,
    packNumber: row.packNumber,
    success: `Pack #${row.packNumber ?? ""} opened with ${shuffledCardIds.length} cards.`.trim(),
  };
}

export async function submitGoForcePackVotes(
  _state: GameActionState,
  formData: FormData,
): Promise<GameActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to lock in your pack choices." };

  const parsed = parsePackVoteForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your pack selections." };
  }

  const sessionIdFromForm = String(formData.get("sessionId") ?? "");
  const sessionId = UUID_PATTERN.test(sessionIdFromForm)
    ? sessionIdFromForm
    : await resolveSessionIdForPack(parsed.data.packId);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_submit_pack_selection", {
    target_pack: parsed.data.packId,
    selected_game_ids: parsed.data.selectedGameIds,
    target_goty_call_game_id: parsed.data.gotyCallGameId ?? null,
  });
  console.log("submitGoForcePackVotes RPC result:", { data, error });
  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.pack.submit-votes",
      "Your pack choices could not be locked in.",
      { packId: parsed.data.packId },
    );
  }

  if (sessionId) {
    await publishGoForceSessionUpdate(sessionId);
  }

  const autoClosed = Boolean((data as { autoClosed?: boolean } | null)?.autoClosed);
  return {
    packId: parsed.data.packId,
    success: autoClosed
      ? "Choices locked in — everyone is locked in, so the pack closed!"
      : "Choices locked in. You can edit them until the pack closes.",
  };
}

export async function unlockGoForcePackVotes(
  _state: GameActionState,
  formData: FormData,
): Promise<GameActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to edit your pack choices." };

  const parsed = parsePackIdForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid pack." };
  }

  const sessionIdFromForm = String(formData.get("sessionId") ?? "");
  const sessionId = UUID_PATTERN.test(sessionIdFromForm)
    ? sessionIdFromForm
    : await resolveSessionIdForPack(parsed.data.packId);

  const supabase = await createClient();
  const { error } = await supabase.rpc("go_force_unlock_pack_selection", {
    target_pack: parsed.data.packId,
  });

  if (error) {
    return withKnownGoForceFailure(
      error,
      "go-force.pack.unlock-votes",
      "Your lock-in could not be unlocked.",
      { packId: parsed.data.packId },
    );
  }

  if (sessionId) {
    await publishGoForceSessionUpdate(sessionId);
  }

  return {
    packId: parsed.data.packId,
    success: "Unlocked — adjust your go picks and lock in again.",
  };
}

export async function closeGoForcePack(
  _state: GameActionState,
  formData: FormData,
): Promise<GameActionState> {
  const session = await getVerifiedSession();
  if (!session) return { error: "Sign in to close the pack." };

  const parsed = parsePackIdForm(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid pack." };
  }

  const sessionIdFromForm = String(formData.get("sessionId") ?? "");
  const sessionId = UUID_PATTERN.test(sessionIdFromForm)
    ? sessionIdFromForm
    : await resolveSessionIdForPack(parsed.data.packId);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_close_pack", {
    target_pack: parsed.data.packId,
  });

  if (error) {
    return withKnownGoForceFailure(error, "go-force.pack.close", "The pack could not be closed.", {
      packId: parsed.data.packId,
    });
  }

  if (sessionId) {
    await publishGoForceSessionUpdate(sessionId);
  }

  const advancedCount = Number((data as { advancedCount?: number } | null)?.advancedCount ?? 0);
  return {
    packId: parsed.data.packId,
    success: `Pack closed. ${advancedCount} ${advancedCount === 1 ? "game advances" : "games advance"}.`,
  };
}

export async function expireGoForcePack(
  packId: string,
  sessionId?: string,
): Promise<{ closed: boolean }> {
  const session = await getVerifiedSession();
  if (!session || !UUID_PATTERN.test(packId)) {
    return { closed: false };
  }

  const resolvedSessionId =
    sessionId && UUID_PATTERN.test(sessionId) ? sessionId : await resolveSessionIdForPack(packId);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("go_force_expire_pack", {
    target_pack: packId,
  });

  if (error || (data as { closed?: boolean } | null)?.closed !== true) {
    return { closed: false };
  }

  if (resolvedSessionId) {
    await publishGoForceSessionUpdate(resolvedSessionId);
  }
  return { closed: true };
}
