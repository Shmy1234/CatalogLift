import { api } from "./api";
import { formatMetric } from "./format";
import { Badge, ErrorState, Label, Loading } from "./states";
import type { Brief, EvalResponse, EvalRow, Mode, ReportResponse } from "./types";
import { useRemote } from "./useRemote";

const MODES: readonly Mode[] = ["lexical", "semantic", "hybrid"];
const KIND_TITLES: Record<string, string> = {
  exact: "Exact: adjective + noun",
  noun: "Noun only",
  typo: "Typos in both words",
  "typo-noun": "Typo in the noun",
};
const KIND_ORDER = ["exact", "noun", "typo", "typo-noun"];

function Bar({ row }: { readonly row: EvalRow }) {
  return (
    <div className="bar-row">
      <span className="bar-name">{row.mode}</span>
      <span className="bar-track" aria-hidden="true">
        <span
          className={`bar bar-${row.mode}`}
          style={{ width: `${String(Math.round(row.ndcg * 100))}%` }}
        />
      </span>
      <span className="mono bar-value">{formatMetric(row.ndcg)}</span>
    </div>
  );
}

function KindChart({ kind, rows }: { readonly kind: string; readonly rows: readonly EvalRow[] }) {
  const ordered = MODES.flatMap((mode) =>
    rows.filter((row) => row.kind === kind && row.mode === mode),
  );
  return (
    <figure className="panel chart">
      <figcaption>
        <strong>{KIND_TITLES[kind] ?? kind}</strong>
        <span className="muted small"> nDCG@10, {ordered[0]?.queries ?? 0} queries</span>
      </figcaption>
      {ordered.map((row) => (
        <Bar key={row.mode} row={row} />
      ))}
    </figure>
  );
}

function EvalTable({ data }: { readonly data: EvalResponse }) {
  return (
    <table>
      <caption className="sr-only">Retrieval metrics by mode and query type</caption>
      <thead>
        <tr>
          <th scope="col">Mode</th>
          <th scope="col">Query type</th>
          <th scope="col" className="num">
            Queries
          </th>
          <th scope="col" className="num">
            nDCG@{data.k}
          </th>
          <th scope="col" className="num">
            Recall@{data.k}
          </th>
        </tr>
      </thead>
      <tbody>
        {data.rows.map((row) => (
          <tr key={`${row.mode}-${row.kind}`}>
            <td>{row.mode}</td>
            <td>{row.kind}</td>
            <td className="num mono">{row.queries}</td>
            <td className="num mono">{formatMetric(row.ndcg)}</td>
            <td className="num mono">{formatMetric(row.recall)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Evaluation() {
  const state = useRemote(api.evaluation);
  if (state.status === "loading") return <Loading label="Running the seeded evaluation" />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  return (
    <section>
      <h2>
        Retrieval quality <Label kind={state.data.label} />
      </h2>
      <p className="muted">
        {state.data.dataset}. Relevance comes from the generator's own attributes, so this checks
        mechanics such as typo tolerance, not real shopper intent. Produced by{" "}
        <code>python -m cataloglift eval</code>.
      </p>
      <div className="charts">
        {KIND_ORDER.map((kind) => (
          <KindChart key={kind} kind={kind} rows={state.data.rows} />
        ))}
      </div>
      <div className="table-scroll" role="region" aria-label="Retrieval metrics" tabIndex={0}>
        <EvalTable data={state.data} />
      </div>
    </section>
  );
}

function BriefList({
  title,
  items,
  empty,
}: {
  readonly title: string;
  readonly items: readonly Brief[];
  readonly empty: string;
}) {
  return (
    <details className="panel" open={items.length > 0}>
      <summary>
        <strong>{title}</strong>{" "}
        <Badge tone={items.length > 0 ? "warning" : "success"}>{items.length}</Badge>
      </summary>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul className="plain scroll">
          {items.slice(0, 50).map((item) => (
            <li key={item.id} className="compact">
              <span className="mono">{item.id}</span>
              <span>{item.title}</span>
              <span className="muted clamp">{item.description}</span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function Report({ data }: { readonly data: ReportResponse }) {
  const duplicates = data.duplicate_titles
    .map((group) => group[0])
    .filter((first): first is Brief => first !== undefined);
  return (
    <section>
      <h2>
        Weak-spot report <Label kind={data.label} />
      </h2>
      <p className="muted">
        Cold-start checks on the live catalog: thin descriptions, repeated titles, and items a
        seeded probe built from their own description cannot retrieve in the top 10 ({data.probed}{" "}
        probed).
      </p>
      <BriefList
        title="Short or missing descriptions"
        items={data.short_descriptions}
        empty="None found."
      />
      <BriefList
        title="Duplicate title groups (first item shown)"
        items={duplicates}
        empty="None found."
      />
      <BriefList
        title="Not retrievable by own description"
        items={data.unfindable}
        empty="Every probed item was found."
      />
    </section>
  );
}

function ReportSection() {
  const state = useRemote(api.report);
  if (state.status === "loading") return <Loading label="Auditing the catalog" />;
  if (state.status === "error") return <ErrorState message={state.message} />;
  return <Report data={state.data} />;
}

export function QualityView() {
  return (
    <div className="stack">
      <Evaluation />
      <ReportSection />
    </div>
  );
}
