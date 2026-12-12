import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { api } from "./api";
import {
  FIELDS,
  REQUIRED,
  SAMPLE_CSV,
  countRows,
  guessMapping,
  missingRequired,
  parseHeader,
  type Field,
} from "./csv";
import { pluralize } from "./format";
import { Badge, EmptyState, ErrorState, Loading } from "./states";
import type { CatalogSummary, ImportResponse } from "./types";
import { describeError, useRemote } from "./useRemote";

type Outcome =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string; readonly retry: (() => void) | null }
  | { readonly status: "done"; readonly result: ImportResponse };

function ImportBadges({ result }: { readonly result: ImportResponse }) {
  return (
    <div className="card-row">
      <Badge tone={result.replaced ? "success" : "warning"}>
        {result.replaced
          ? `${pluralize(result.indexed, "item")} indexed`
          : "Nothing indexed; catalog unchanged"}
      </Badge>
      <Badge tone={result.rejections.length > 0 ? "warning" : "success"}>
        {pluralize(result.rejections.length, "row")} rejected
      </Badge>
    </div>
  );
}

export function RejectionReport({ result }: { readonly result: ImportResponse }) {
  return (
    <section className="panel" aria-live="polite">
      <h2>Validation results</h2>
      <ImportBadges result={result} />
      {result.replaced ? (
        <a className="link" href="#/search">
          Explore the imported catalog
        </a>
      ) : null}
      {result.rejections.length === 0 ? (
        <p className="muted">Every row passed validation.</p>
      ) : (
        <div className="table-scroll" role="region" aria-label="Rejected CSV rows" tabIndex={0}>
          <table>
            <caption className="sr-only">Rejected rows</caption>
            <thead>
              <tr>
                <th scope="col">CSV line</th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {result.rejections.map((rejection) => (
                <tr key={rejection.line}>
                  <td className="mono">{rejection.line}</td>
                  <td>{rejection.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function MappingForm(props: {
  readonly header: readonly string[];
  readonly mapping: Record<Field, string>;
  readonly onChange: (mapping: Record<Field, string>) => void;
}) {
  return (
    <div className="mapping">
      {FIELDS.map((field) => (
        <label key={field} className="map-row">
          <span>
            {field}
            {REQUIRED.includes(field) ? <span className="req"> required</span> : null}
          </span>
          <select
            value={props.mapping[field]}
            onChange={(event) => {
              props.onChange({ ...props.mapping, [field]: event.target.value });
            }}
          >
            <option value="">Not mapped</option>
            {props.header.map((column, index) => (
              <option key={`${column}-${index}`} value={column}>
                {column}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

function CurrentCatalog(props: {
  readonly summary: CatalogSummary;
  readonly onReset: () => void;
  readonly busy: boolean;
}) {
  return (
    <div className="card-row current-catalog">
      <span>
        Active catalog: <strong>{pluralize(props.summary.items, "item")}</strong>{" "}
        <span className="muted">
          ({props.summary.source === "demo" ? "synthetic demo data" : "your upload"})
        </span>
      </span>
      {props.summary.source === "upload" ? (
        <button type="button" disabled={props.busy} onClick={props.onReset}>
          Restore demo catalog
        </button>
      ) : null}
    </div>
  );
}

function useImport(onImported: () => void) {
  const [outcome, setOutcome] = useState<Outcome>({ status: "idle" });
  const clear = () => {
    setOutcome({ status: "idle" });
  };
  const fail = (error: unknown, retry: (() => void) | null = null) => {
    setOutcome({ status: "error", message: describeError(error), retry });
  };
  const run = (text: string, mapping: Record<Field, string>) => {
    setOutcome({ status: "loading" });
    api
      .importCsv(text, mapping)
      .then((result) => {
        setOutcome({ status: "done", result });
        if (result.replaced) onImported();
      })
      .catch((error: unknown) => {
        fail(error, () => {
          run(text, mapping);
        });
      });
  };
  const reset = () => {
    setOutcome({ status: "loading" });
    api
      .reset()
      .then(() => {
        setOutcome({ status: "idle" });
        onImported();
      })
      .catch((error: unknown) => {
        fail(error, reset);
      });
  };
  return { outcome, run, reset, fail, clear };
}

function useFilePicker(props: {
  readonly load: (text: string, name: string) => void;
  readonly fail: (error: unknown) => void;
}) {
  const revision = useRef(0);
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    const current = ++revision.current;
    props.load("", "");
    if (file.size > 4 * 1024 * 1024) {
      props.fail(new Error("Choose a CSV smaller than 4 MiB."));
      return;
    }
    void file
      .text()
      .then((text) => {
        if (current !== revision.current) return;
        if (!text.trim()) {
          props.fail(new Error("Choose a CSV with a header and product rows."));
          return;
        }
        props.load(text, file.name);
      })
      .catch((error: unknown) => {
        if (current === revision.current) props.fail(error);
      });
  };
  const onSample = () => {
    revision.current += 1;
    props.load(SAMPLE_CSV, "sample-with-problems.csv");
  };
  return { onFile, onSample };
}

function ImportPicker(props: {
  readonly busy: boolean;
  readonly load: (text: string, name: string) => void;
  readonly fail: (error: unknown) => void;
}) {
  const { onFile, onSample } = useFilePicker(props);
  return (
    <div className="form-row">
      <label className="file">
        <span className="sr-only">Choose a CSV file, up to 4 MiB</span>
        <input type="file" accept=".csv,text/csv" onChange={onFile} disabled={props.busy} />
      </label>
      <button type="button" disabled={props.busy} onClick={onSample}>
        Try sample with bad rows
      </button>
    </div>
  );
}

function MappingPanel(props: {
  readonly text: string;
  readonly name: string;
  readonly busy: boolean;
  readonly run: (text: string, mapping: Record<Field, string>) => void;
}) {
  const header = parseHeader(props.text);
  const [mapping, setMapping] = useState(guessMapping(header));
  const missing = missingRequired(mapping);
  return (
    <section className="panel">
      <h2>Map columns</h2>
      <p className="muted">
        {props.name} / {pluralize(countRows(props.text), "data row")}
      </p>
      <fieldset disabled={props.busy} className="mapping-fields">
        <legend className="sr-only">CSV column mapping</legend>
        <MappingForm header={header} mapping={mapping} onChange={setMapping} />
      </fieldset>
      {missing.length > 0 ? (
        <p className="warn" role="status">
          Map {missing.join(", ")} to continue.
        </p>
      ) : null}
      <button
        type="button"
        className="primary"
        disabled={missing.length > 0 || props.busy}
        onClick={() => {
          props.run(props.text, mapping);
        }}
      >
        Import and index
      </button>
    </section>
  );
}

export function ImportOutcome({ outcome }: { readonly outcome: Outcome }) {
  switch (outcome.status) {
    case "idle":
      return null;
    case "loading":
      return <Loading label="Updating the catalog and index" />;
    case "error":
      return <ErrorState message={outcome.message} retry={outcome.retry} />;
    case "done":
      return <RejectionReport result={outcome.result} />;
  }
}

function CatalogStatus(props: { readonly onReset: () => void; readonly busy: boolean }) {
  const summary = useRemote(api.catalog);
  if (summary.status === "loading") return <Loading label="Loading catalog summary" />;
  if (summary.status === "error") return <ErrorState message={summary.message} />;
  return <CurrentCatalog summary={summary.data} {...props} />;
}

const STEPS = ["Choose a CSV", "Map columns", "Review validation"] as const;

function ImportSteps({ current }: { readonly current: number }) {
  return (
    <ol className="import-steps" aria-label="Import steps" role="list">
      {STEPS.map((step, index) => (
        <li key={step} aria-current={current === index ? "step" : undefined}>
          <span className="mono" aria-hidden="true">
            {index + 1}
          </span>{" "}
          {step}
        </li>
      ))}
    </ol>
  );
}

function useImportForm(onChanged: () => void) {
  const [file, setFile] = useState({ text: "", name: "" });
  const mutation = useImport(onChanged);
  const status = mutation.outcome.status;
  const busy = status === "loading";
  const picker = useRef<HTMLHeadingElement>(null);
  const report = useRef<HTMLDivElement>(null);
  const previous = useRef(status);
  useEffect(() => {
    if (previous.current === "loading" && !busy && document.activeElement === document.body) {
      (status === "idle" ? picker : report).current?.focus();
    }
    previous.current = status;
  }, [busy, status]);
  const load = (text: string, name: string) => {
    setFile({ text, name });
    mutation.clear();
  };
  return { file, mutation, busy, picker, report, load };
}

function MappingHint() {
  return (
    <EmptyState title="Start with a CSV or try the sample">
      <p className="muted">
        Map id, title and price, then review each rejected row before searching.
      </p>
    </EmptyState>
  );
}

export function ImportView({
  version,
  onChanged,
}: {
  readonly version: number;
  readonly onChanged: () => void;
}) {
  const { file, mutation, busy, picker, report, load } = useImportForm(onChanged);
  return (
    <div className="narrow-layout">
      <ImportSteps current={mutation.outcome.status === "done" ? 2 : Number(file.text !== "")} />
      <section className="panel import-picker">
        <h2 ref={picker} tabIndex={-1}>
          Choose your file
        </h2>
        <p className="muted small">
          UTF-8 CSV, up to 4 MiB. Valid rows replace the catalog in memory; rejected rows are listed
          below. Restarting restores the demo.
        </p>
        <ImportPicker busy={busy} load={load} fail={mutation.fail} />
        <CatalogStatus key={version} onReset={mutation.reset} busy={busy} />
      </section>
      {file.text === "" ? (
        <MappingHint />
      ) : (
        <MappingPanel key={file.text} {...file} busy={busy} run={mutation.run} />
      )}
      <div
        ref={report}
        tabIndex={-1}
        role="region"
        aria-label="Import outcome"
        hidden={mutation.outcome.status === "idle"}
      >
        <ImportOutcome outcome={mutation.outcome} />
      </div>
    </div>
  );
}
