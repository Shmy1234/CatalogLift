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
const KIND_ORDER = ["exact", "typo", "noun", "typo-noun"];

function Bar({ row }: { readonly row: EvalRow }) {
  return (
    <div className="bar-row">
      <span className="bar-name">{row.mode}</span>
      <span className="bar-track" aria-hidden="true">
        <span className={`bar bar-${row.mode}`} style={{ width: `${String(row.ndcg * 100)}%` }} />
      </span>
      <span className="mono bar-value">{formatMetric(row.ndcg)}</span>
    </div>
  );
}

function KindChart({ kind, data }: { readonly kind: string; readonly data: EvalResponse }) {
  const { rows, k } = data;
  const ordered = MODES.flatMap((mode) =>
    rows.filter((row) => row.kind === kind && row.mode === mode),
  );
  return (
    <figure className="panel chart">
      <figcaption>
        <strong>{KIND_TITLES[kind] ?? kind}</strong>
        <span className="muted small">
          {" "}
          nDCG@{k}, {ordered[0]?.queries ?? 0} queries
        </span>
      </figcaption>
      <div className="bar-axis mono muted" aria-hidden="true">
        <span>0</span>
        <span>1</span>
      </div>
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
            <td>{KIND_TITLES[row.kind] ?? row.kind}</td>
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
    <section className="evaluation">
      <h2>
        Retrieval quality <Label kind={state.data.label} />
      </h2>
      <p className="muted">
        {state.data.dataset}. Relevance comes from the generator's own attributes. The scores
        measure retrieval on generated queries such as typos, with real shopper relevance still
        untested. Produced by <code>python -m cataloglift eval</code>.
      </p>
      <div className="charts">
        {KIND_ORDER.map((kind) => (
          <KindChart key={kind} kind={kind} data={state.data} />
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
        <>
          {items.length > 50 ? (
            <p className="muted small">Showing 50 of {items.length} items</p>
          ) : null}
          <BriefItems items={items.slice(0, 50)} />
        </>
      )}
    </details>
  );
}

function BriefItems({
  items,
  scroll = true,
}: {
  readonly items: readonly Brief[];
  readonly scroll?: boolean;
}) {
  return (
    <ul
      className={scroll ? "plain scroll" : "plain"}
      tabIndex={scroll ? 0 : undefined}
      aria-label={scroll ? "Affected products" : undefined}
    >
      {items.map((item) => (
        <li key={item.id} className="compact">
          <span className="mono">{item.id}</span>
          <span>{item.title}</span>
          <span className="muted">{item.description || "No description"}</span>
        </li>
      ))}
    </ul>
  );
}

function DuplicateGroups({ groups }: { readonly groups: ReportResponse["duplicate_titles"] }) {
  return (
    <details className="panel" open={groups.length > 0}>
      <summary>
        <strong>Duplicate title groups</strong>{" "}
        <Badge tone={groups.length > 0 ? "warning" : "success"}>{groups.length}</Badge>
      </summary>
      {groups.length === 0 ? (
        <p className="muted">None found.</p>
      ) : (
        <div
          className="duplicate-groups scroll"
          role="region"
          aria-label="Duplicate products grouped by title"
          tabIndex={0}
        >
          {groups.map((group) => (
            <BriefItems key={group[0]?.id} items={group} scroll={false} />
          ))}
        </div>
      )}
    </details>
  );
}

function Report({ data }: { readonly data: ReportResponse }) {
  return (
    <section className="report">
      <h2>
        Weak-spot report <Label kind={data.label} />
      </h2>
      <p className="muted">
        Cold-start checks on the active catalog: thin descriptions, repeated titles, and items a
        seeded probe built from their own description cannot retrieve in the top 10 ({data.probed}{" "}
        probed).
      </p>
      <BriefList
        title="Short or missing descriptions"
        items={data.short_descriptions}
        empty="None found."
      />
      <DuplicateGroups groups={data.duplicate_titles} />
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
