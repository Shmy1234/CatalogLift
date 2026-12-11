import { useId, useState, type SyntheticEvent } from "react";
import { api } from "./api";
import { formatPrice, stockLabel } from "./format";
import { buildHash } from "./route";
import { Badge, EmptyState, ErrorState, Label, Loading } from "./states";
import type { AskResponse, Filters, Item } from "./types";
import { describeError } from "./useRemote";

const SUGGESTIONS = ["ceramic mug", "waterproof jacket", "cedar bench", "espresso machines"];
type Ask =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "ready"; readonly question: string; readonly response: AskResponse };

function CitedItem({
  item,
  fields,
  target,
}: {
  readonly item: Item;
  readonly fields: readonly string[];
  readonly target: string;
}) {
  const values: Record<string, string> = {
    title: item.title,
    price: formatPrice(item.price),
    stock: stockLabel(item.stock),
  };
  return (
    <li className="cited" id={target} tabIndex={-1} aria-label={item.title}>
      <div className="card-row">
        <strong>{item.title}</strong>
        <span className="mono muted">{item.id}</span>
      </div>
      <dl className="fields">
        {fields.map((field) => (
          <div key={field} className="field">
            <dt>{field}</dt>
            <dd className="mono">{values[field] ?? "Unavailable"}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

function CitationChips({
  items,
  prefix,
}: {
  readonly items: readonly Item[];
  readonly prefix: string;
}) {
  return (
    <div className="chips" role="group" aria-label="Jump to a cited item">
      {items.map((item, index) => {
        const target = `${prefix}-source-${index}`;
        return (
          <button
            key={item.id}
            type="button"
            className="chip citation-chip"
            aria-controls={target}
            aria-label={`${item.id}: ${item.title}`}
            onClick={() => {
              document.getElementById(target)?.focus();
            }}
          >
            <span className="mono">{item.id}</span>
          </button>
        );
      })}
    </div>
  );
}

function Citations({
  items,
  fields,
}: {
  readonly items: readonly Item[];
  readonly fields: readonly string[];
}) {
  const prefix = useId();
  return (
    <div className="citations">
      <h3>Cited items and fields</h3>
      <CitationChips items={items} prefix={prefix} />
      <ul className="plain cited-list" role="list">
        {items.map((item, index) => (
          <CitedItem
            key={item.id}
            item={item}
            fields={fields}
            target={`${prefix}-source-${index}`}
          />
        ))}
      </ul>
    </div>
  );
}

export function Answer({
  question,
  response,
}: {
  readonly question: string;
  readonly response: AskResponse;
}) {
  return (
    <section className="panel answer" aria-labelledby="answer-heading">
      <h2 id="answer-heading">Catalog answer</h2>
      <p className="muted">You asked: {question}</p>
      <div className="answer-body" role="status">
        <Badge tone={response.refused ? "warning" : "success"}>
          {response.refused
            ? "Refused: no supported answer"
            : "Grounded in retrieved product fields"}
        </Badge>
        <p className="answer-text">{response.answer}</p>
      </div>
      {!response.refused && response.cited.length > 0 ? (
        <Citations items={response.cited} fields={response.cited_fields} />
      ) : null}
      <p className="muted small">
        <Label kind="deterministic" /> {response.model}
      </p>
    </section>
  );
}

function AskFilters(props: {
  readonly filters: Filters;
  readonly onChange: (filters: Filters) => void;
}) {
  return (
    <div className="form-row">
      <label className="option">
        <input
          type="checkbox"
          checked={props.filters.inStock}
          onChange={(event) => {
            props.onChange({ ...props.filters, inStock: event.target.checked });
          }}
        />
        <span>In stock only</span>
      </label>
      <label className="inline">
        <span>Max price (USD)</span>
        <input
          className="narrow mono"
          type="number"
          min="0"
          step="0.01"
          value={props.filters.maxPrice ?? ""}
          onChange={(event) => {
            props.onChange({
              ...props.filters,
              maxPrice: event.target.value === "" ? null : Number(event.target.value),
            });
          }}
        />
      </label>
    </div>
  );
}

function Suggestions({ onChoose }: { readonly onChoose: (question: string) => void }) {
  return (
    <div className="chips" aria-label="Suggested questions">
      {SUGGESTIONS.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          className="chip"
          onClick={() => {
            onChoose(suggestion);
          }}
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}

function AskForm(props: {
  readonly initial: string;
  readonly disabled: boolean;
  readonly onAsk: (question: string, filters: Filters) => void;
}) {
  const [question, setQuestion] = useState(props.initial);
  const [filters, setFilters] = useState<Filters>({
    maxPrice: null,
    inStock: false,
    category: null,
  });
  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    props.onAsk(question, filters);
  };
  return (
    <form className="panel form" onSubmit={submit} aria-busy={props.disabled}>
      <label htmlFor="question">Ask about a product</label>
      <input
        id="question"
        value={question}
        onChange={(event) => {
          setQuestion(event.target.value);
        }}
        placeholder="e.g. ceramic mug"
        required
      />
      <AskFilters filters={filters} onChange={setFilters} />
      <button type="submit" className="primary" disabled={props.disabled || question.trim() === ""}>
        {props.disabled ? "Retrieving evidence..." : "Ask the catalog"}
      </button>
      <Suggestions onChoose={setQuestion} />
      <p className="muted small">
        This demo lists matching products; it does not reason about cheapest or best.
      </p>
    </form>
  );
}

export function AskResult({ state }: { readonly state: Ask }) {
  switch (state.status) {
    case "idle":
      return (
        <EmptyState title="Answers come only from the catalog">
          <p className="muted">
            Retrieve products, then inspect the cited fields. If no evidence supports an answer, the
            assistant refuses.{" "}
            <a className="link" href={buildHash("search", {})}>
              Browse the catalog
            </a>
          </p>
        </EmptyState>
      );
    case "loading":
      return <Loading label="Retrieving items and composing an answer" />;
    case "error":
      return (
        <ErrorState
          message={state.message}
          hint="Edit your question or submit it again."
          retry={null}
        />
      );
    case "ready":
      return <Answer question={state.question} response={state.response} />;
  }
}

export function AskView({ params }: { readonly params: URLSearchParams }) {
  const [state, setState] = useState<Ask>({ status: "idle" });
  const ask = (question: string, filters: Filters) => {
    setState({ status: "loading" });
    api
      .ask(question, filters)
      .then((response) => {
        setState({ status: "ready", question, response });
      })
      .catch((error: unknown) => {
        setState({ status: "error", message: describeError(error) });
      });
  };
  return (
    <div className="ask-layout">
      <AskForm initial={params.get("q") ?? ""} disabled={state.status === "loading"} onAsk={ask} />
      <AskResult state={state} />
    </div>
  );
}
