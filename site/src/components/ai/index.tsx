"use client";
import { useState } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Proof } from "../ui/controls";
export type Options = {
  runs: { id: string; query: string; ids: string[] }[];
  items: { id: string; title: string }[];
  siteKey?: string;
};
export function Ask({ runs, items, siteKey }: Options) {
  const params = useSearchParams(),
    path = usePathname(),
    router = useRouter();
  const [run, select] = useState(
    runs.find((r) => r.id === (params.get("run") || path.split("/")[3])) ??
      runs.find((r) => r.id === "mug")!,
  );
  const [sku, pick] = useState(
    items.find((i) => i.id === params.get("sku"))?.id ??
      (run.id === "mug" ? "sku-0001" : run.ids[0]),
  );
  const [result, set] = useState(""),
    [busy, wait] = useState(false),
    [source, cite] = useState(""),
    [check, reset] = useState(0);
  const [question, ask] = useState(
    params.get("task") === "rewrite"
      ? "Rewrite this listing."
      : "Why does this product rank here?",
  );
  async function send(data: FormData) {
    wait(true);
    set("");
    cite("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          run: run.id,
          sku,
          question,
          proof: data.get("cf-turnstile-response"),
        }),
      });
      if (res.ok)
        cite(
          "/app/" +
            (run.ids.includes(sku) ? "search" : "catalog") +
            "/" +
            run.id +
            "?sku=" +
            sku,
        );
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        set((prev) => prev + value);
      }
      router.refresh();
    } catch {
      set("Connection interrupted. Please try again.");
    } finally {
      wait(false);
      reset((n) => n + 1);
    }
  }
  return (
    <div className="ask">
      <p>
        Explain a rank or rewrite a listing using simulated product records.
      </p>
      <form className="stack" action={send}>
        <label>
          Recorded query
          <select
            value={run.id}
            onChange={(e) => {
              const r = runs.find((r) => r.id === e.target.value)!;
              select(r);
              pick(r.ids[0]);
            }}
          >
            {runs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.query}
              </option>
            ))}
          </select>
        </label>
        <label>
          Product
          <select value={sku} onChange={(e) => pick(e.target.value)}>
            {[...items]
              .sort(
                (a, b) =>
                  Number(run.ids.includes(b.id)) -
                  Number(run.ids.includes(a.id)),
              )
              .map((i) => (
                <option value={i.id} key={i.id}>
                  {i.id} · {i.title}
                  {run.ids.includes(i.id) ? " · ranked" : ""}
                </option>
              ))}
          </select>
        </label>
        <div className="row">
          <button type="button" onClick={() => ask("Rewrite this listing.")}>
            Rewrite
          </button>
          <button type="button" onClick={() => ask("Explain this rank.")}>
            Explain rank
          </button>
        </div>
        <label>
          Question
          <textarea
            required
            maxLength={600}
            value={question}
            onChange={(e) => ask(e.target.value)}
          />
        </label>
        <Proof key={check} siteKey={siteKey} />
        <button className="primary" disabled={busy}>
          {busy ? "Checking…" : "Ask about product"}
        </button>
      </form>
      <p role="status" style={{ whiteSpace: "pre-wrap" }}>
        {result}
      </p>
      {source && (
        <a href={source}>
          Source · {source.split("/").pop()?.replace("?sku=", " / ")}
        </a>
      )}
    </div>
  );
}
