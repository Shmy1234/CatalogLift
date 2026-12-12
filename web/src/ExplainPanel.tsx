import { useCallback } from "react";
import { api } from "./api";
import { formatScore } from "./format";
import { ErrorState, Loading } from "./states";
import type { ExplainResponse, Filters } from "./types";
import { useRemote } from "./useRemote";

function fusionFormula(data: ExplainResponse): string {
  const k = String(data.hybrid.rrf_k);
  const ranks = [data.bm25.rank, data.semantic.rank].filter(
    (rank): rank is number => rank !== null,
  );
  if (ranks.length === 0) return "No method ranked this product";
  const parts = ranks.map((rank) => `1/(${k} + ${String(rank)})`).join(" + ");
  return `${parts} = ${formatScore(data.hybrid.score)}`;
}

function rankText(label: string, rank: number | null, missing: string): string {
  return rank === null ? missing : `${label} rank ${String(rank)}`;
}

function Explanation({ data }: { readonly data: ExplainResponse }) {
  return (
    <>
      <table className="explain-terms">
        <caption className="muted small">BM25 contribution per query term</caption>
        <thead>
          <tr>
            <th scope="col">Term</th>
            <th scope="col">Matches</th>
            <th scope="col">Score</th>
          </tr>
        </thead>
        <tbody>
          {data.terms.map((term, index) => (
            <tr key={`${term.term}-${String(index)}`}>
              <th scope="row" className="mono">
                {term.term}
              </th>
              <td>{term.occurrences ? String(term.occurrences) : "not in product text"}</td>
              <td className="mono">{formatScore(term.contribution)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="plain explain-ranks">
        <li>
          {rankText("BM25", data.bm25.rank, "No BM25 match")} · score {formatScore(data.bm25.score)}
        </li>
        <li>
          {rankText("Semantic", data.semantic.rank, "Below semantic cutoff")} · cosine{" "}
          {formatScore(data.semantic.cosine)}
        </li>
        <li>
          {rankText("Hybrid", data.hybrid.rank, "Not in hybrid results")} · RRF{" "}
          <span className="mono">{fusionFormula(data)}</span>
        </li>
      </ul>
    </>
  );
}

export function ExplainPanel({
  query,
  id,
  filters,
  showHeading = true,
}: {
  readonly query: string;
  readonly id: string;
  readonly filters: Filters;
  readonly showHeading?: boolean;
}) {
  const load = useCallback(
    (signal: AbortSignal) => api.explain(query, id, filters, signal),
    [query, id, filters],
  );
  const state = useRemote(load);
  return (
    <div className="explain">
      {showHeading && <h3 className="small">Why this rank</h3>}
      {state.status === "loading" && <Loading label="Explaining rank" />}
      {state.status === "error" && <ErrorState message={state.message} />}
      {state.status === "ready" && <Explanation data={state.data} />}
    </div>
  );
}
