import Link from "next/link";
import { GameDetailsCard } from "@/components/go-force/game-details-card";
import type { PublicResultsView, SessionParticipant } from "@/features/go-force/types";

function nameFor(participants: SessionParticipant[], accountId: string): string {
  return (
    participants.find((participant) => participant.account_id === accountId)
      ?.display_name_snapshot ?? "Player"
  );
}

export function GoForceResultsPage({ data }: { data: PublicResultsView }) {
  const {
    session,
    participants,
    rounds,
    selections,
    finalists,
    winners,
    finalBallotVotes,
    result,
  } = data;
  const submittedBallots = finalBallotVotes.filter((vote) => vote.submitted_at);

  return (
    <div className="grid gap-8">
      <section className="border-b-[3px] border-blue pb-6">
        <p className="article-type m-0 mb-2 text-[.78rem] font-bold tracking-[.06em] text-red uppercase">
          GOTY {session.goty_year}
        </p>
        <h1 className="m-0 font-display text-[clamp(2.8rem,7vw,5rem)] leading-[1] tracking-[-.05em] text-blue">
          {winners.map((winner) => winner.title).join(" / ") || "GOTY results"}
        </h1>
        <p className="mt-3 text-muted">
          {winners.length > 1
            ? "Co-winners after a tied final ballot."
            : "Winner of the final ballot."}{" "}
          Vote completion: {session.vote_completion_percentage ?? 0}%.
          {session.completed_at
            ? ` Published after the ${new Date(session.completed_at).toLocaleDateString()} show.`
            : ""}
        </p>
        <p className="m-0 mt-2">
          <Link className="text-link" href="/go-force">
            Back to Go Force
          </Link>
        </p>
      </section>

      <section
        className="go-force-card border border-line p-5"
        aria-labelledby="go-force-finalists"
      >
        <h2 id="go-force-finalists" className="m-0 font-display text-[1.6rem] text-blue">
          Final ballot
        </h2>
        <p className="m-0 mt-1 text-muted">Every Round 3 finalist, with the final vote count.</p>
        <ul className="m-4 grid list-none gap-2 p-0">
          {finalists.map((finalist) => {
            const isWinner = result?.winner_game_ids.includes(finalist.gameId);
            return (
              <li
                key={finalist.gameId}
                className={`grid gap-3 border p-3 ${
                  isWinner ? "border-gold bg-notice-bg" : "border-line"
                }`}
              >
                <GameDetailsCard
                  title={`${finalist.title}${isWinner ? " — GOTY" : ""}`}
                  developer={finalist.developer}
                  publisher={finalist.publisher}
                  genre={finalist.genre}
                  platforms={finalist.platforms}
                  releaseDate={finalist.releaseDate}
                  coverArtUrl={finalist.coverArtUrl}
                  youtubeVideoTrailer={finalist.youtubeVideoTrailer}
                />
                <div className="flex flex-wrap items-center gap-3 text-[.92rem]">
                  <strong>
                    {finalist.votes} total point{finalist.votes === 1 ? "" : "s"}
                  </strong>
                  <span className="text-muted">
                    ({finalist.ordinaryVotes ?? finalist.votes} ordinary vote
                    {(finalist.ordinaryVotes ?? finalist.votes) === 1 ? "" : "s"} +{" "}
                    {finalist.endorsementVotes ?? 0} GOTY Endorsement
                    {(finalist.endorsementVotes ?? 0) === 1 ? "" : "s"})
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {rounds.map((round) => {
        const roundPacks = (data.roundsWithPacks ?? [])
          .find((entry) => entry.round.id === round.id)
          ?.packs ?? [];
        const roundSelections = selections.filter((selection) => selection.round_id === round.id);
        return (
          <section
            key={round.id}
            className="go-force-card border border-line p-5"
            aria-labelledby={`go-force-round-${round.id}`}
          >
            <h2
              id={`go-force-round-${round.id}`}
              className="m-0 font-display text-[1.6rem] text-blue"
            >
              Round {round.round_number}
            </h2>
            <p className="m-0 mt-1 text-muted">
              {round.round_number === 1
                ? "All eligible games."
                : `Games that advanced from Round ${round.round_number - 1}.`}{" "}
              {round.go_limit} go vote{round.go_limit === 1 ? "" : "s"} per player.
            </p>
            {session.session_mode === "packs" ? (
              roundPacks.length ? (
                <div className="m-4 grid gap-4">
                  {roundPacks.map((pack) => {
                    const isExtraPack = Boolean(pack.isExtraPack ?? pack.is_extra_pack);
                    const isVoidExtraPack =
                      isExtraPack && pack.cards.every((card) => card.goCount === 0);
                    return (
                      <div key={pack.id} className="border border-line bg-paper p-4">
                        <h3 className="m-0 font-display text-[1.25rem] text-blue">
                          Pack #{pack.pack_number} ({pack.cards.length}{" "}
                          {pack.cards.length === 1 ? "card" : "cards"})
                          {isExtraPack ? " · Extra pack" : ""}
                        </h3>
                        {isVoidExtraPack && (
                          <p className="m-0 mt-1 text-[.85rem] text-muted">
                            Extra pack GOTY Call: void (no Go vote cast).
                          </p>
                        )}
                        <ul className="m-3 grid list-none gap-3 p-0 sm:grid-cols-2">
                          {pack.cards.map((card) => (
                            <li key={card.id} className="border border-line bg-card p-3">
                              <p className="m-0 font-semibold">
                                #{card.card_order} · {card.game?.title_snapshot ?? "Game"}
                              </p>
                              <p
                                className={
                                  card.advancement_outcome === "advanced"
                                    ? "m-0 mt-1 text-[.88rem] font-semibold text-success-ink"
                                    : "m-0 mt-1 text-[.88rem] font-semibold text-danger-ink"
                                }
                              >
                                {card.advancement_outcome === "advanced"
                                  ? `Advanced · ${card.goCount} go${
                                      card.goVoters.length
                                        ? ` (${card.goVoters.join(", ")})`
                                        : ""
                                    }`
                                  : "Eliminated"}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted">No packs were opened in this round.</p>
              )
            ) : roundSelections.length ? (
              <ul className="m-4 grid list-none gap-4 p-0">
                {roundSelections.map((selection) => {
                  const goCount = selection.votes.filter((vote) => vote.choice === "go").length;
                  return (
                    <li key={selection.id} className="border border-line bg-paper p-4">
                      <GameDetailsCard
                        title={selection.game?.title_snapshot ?? "Game"}
                        developer={selection.game?.developer_snapshot}
                        publisher={selection.game?.publisher_snapshot}
                        genre={selection.game?.genre_snapshot}
                        platforms={selection.game?.platforms_snapshot}
                        releaseDate={selection.game?.release_date_snapshot}
                        coverArtUrl={selection.game?.cover_art_url_snapshot}
                        youtubeVideoTrailer={selection.game?.youtube_video_trailer_snapshot}
                      />
                      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          className={
                            selection.advancement_outcome === "advanced"
                              ? "font-semibold text-success-ink"
                              : "font-semibold text-danger-ink"
                          }
                        >
                          {selection.advancement_outcome === "advanced"
                            ? `Advanced · ${goCount} go`
                            : "Eliminated · no go votes"}
                        </span>
                      </div>
                      <ul className="m-2 grid list-none gap-1 p-0 text-[.92rem]">
                        {participants.map((participant) => {
                          const vote = selection.votes.find(
                            (row) => row.participant_account_id === participant.account_id,
                          );
                          return (
                            <li
                              key={participant.account_id}
                              className="flex justify-between gap-3 border-b border-line pb-1"
                            >
                              <span>{participant.display_name_snapshot}</span>
                              <span>
                                {vote?.choice ?? "abstain"}
                                {vote && !vote.submitted_at ? " (missing)" : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted">No games were selected in this round.</p>
            )}
          </section>
        );
      })}

      {(data.gotyCallHistory ?? []).length > 0 && (
        <section
          className="go-force-card border border-line p-5"
          aria-labelledby="go-force-goty-call-history"
        >
          <h2 id="go-force-goty-call-history" className="m-0 font-display text-[1.6rem] text-blue">
            GOTY Call history
          </h2>
          <p className="m-0 mt-1 text-muted">
            Every secret GOTY Call revealed during packs and the Final Ballot.
          </p>
          <ul className="m-4 grid list-none gap-2 p-0">
            {(data.gotyCallHistory ?? []).map((entry) => (
              <li
                key={entry.callId}
                className={[
                  "border-l-4 px-4 py-2.5 text-[.92rem]",
                  entry.outcome === "succeeded"
                    ? "border-gold bg-notice-bg text-ink"
                    : "border-red bg-danger-bg text-danger-ink",
                ].join(" ")}
              >
                <strong>
                  {entry.isFinalBallot
                    ? "Final Ballot"
                    : `Round ${entry.roundNumber ?? "?"}${entry.packNumber ? ` · Pack #${entry.packNumber}` : ""}`}
                </strong>{" "}
                — {entry.callerName} called <strong>{entry.gameTitle}</strong> (
                {entry.outcome === "succeeded" ? "Succeeded · +1 Endorsement" : "Clashed · Refunded"})
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="go-force-card border border-line p-5" aria-labelledby="go-force-remarks">
        <h2 id="go-force-remarks" className="m-0 font-display text-[1.6rem] text-blue">
          Submitted remarks
        </h2>
        {submittedBallots.length ? (
          <ul className="m-4 grid list-none gap-3 p-0">
            {submittedBallots.map((vote) => {
              const finalist = finalists.find((row) => row.gameId === vote.finalist_game_id);
              return (
                <li key={vote.id} className="border-l-4 border-blue bg-paper px-4 py-3">
                  <p className="m-0 font-semibold">
                    {nameFor(participants, vote.participant_account_id)}
                  </p>
                  <p className="m-0 text-[.9rem] text-muted">
                    Voted for {finalist?.title ?? "a finalist"}
                  </p>
                  {vote.remark && <p className="m-0 mt-1">{vote.remark}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted">No submitted ballots were recorded for this session.</p>
        )}
      </section>
    </div>
  );
}
