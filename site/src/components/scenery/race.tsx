"use client";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
type Row = {
  id: string;
  title: string;
  bm25: number | null;
  hybrid: number;
};
const modes = ["bm25", "hybrid"] as const;
export function Race({
  query,
  rows,
  focus,
}: {
  query: string;
  rows: Row[];
  focus: string;
}) {
  const reduced = useReducedMotion();
  const half = 46;
  const [step, set] = useState(half - 1);
  const box = useRef<HTMLElement>(null);
  const [live, show] = useState(false);
  useEffect(() => {
    if (reduced) return;
    let tick: ReturnType<typeof setInterval> | undefined;
    const seen = new IntersectionObserver(([e]) => {
      clearInterval(tick);
      show(e.isIntersecting);
      if (e.isIntersecting)
        tick = setInterval(() => set((n) => (n + 1) % (half * 2)), 70);
    });
    seen.observe(box.current!);
    return () => {
      seen.disconnect();
      clearInterval(tick);
    };
  }, [reduced]);
  const mode = modes[step < half ? 0 : 1],
    typed = mode === "bm25" ? Math.min(step, query.length) : query.length;
  const rank = (r: Row) => (mode === "bm25" ? (r.bm25 ?? 99) : r.hybrid);
  return (
    <section className="race" data-reveal data-live={live} ref={box}>
      <div>
        <p className="tag">Live replay · measured run</p>
        <h2>One typo, two shelves.</h2>
        <p>
          The query “{query}” misspells ceramic. BM25 matches only the word
          “mug”, so steel and bamboo mugs rise. Hybrid search blends in
          character similarity and lifts the ceramic mugs back up.
        </p>
        <div className="row" role="group" aria-label="Ranking method">
          {modes.map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => set(m === "bm25" ? query.length : half)}
            >
              {m === "bm25" ? "BM25" : "Hybrid"}
            </button>
          ))}
        </div>
      </div>
      <div className="board">
        <div className="query" aria-hidden>
          <span>{query.slice(0, typed)}</span>
          <i />
        </div>
        <ol aria-live="polite" aria-label={"Top five for " + query}>
          {rows.map((r) => {
            const at = rank(r),
              out = at > 5;
            return (
              <li
                key={r.id}
                aria-hidden={out}
                aria-label={out ? undefined : "Rank " + at + ": " + r.title}
                data-out={out}
                data-focus={r.id === focus}
                style={{ "--r": Math.min(at, 6) - 1 } as React.CSSProperties}
              >
                <b>{at > 90 ? "—" : at}</b>
                <span>
                  {r.title}
                  <small>{r.id}</small>
                </span>
                <small>
                  BM25 {r.bm25 ?? "—"} · hybrid {r.hybrid}
                </small>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
