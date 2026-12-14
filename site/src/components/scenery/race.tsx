"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  useEffect(() => {
    if (reduced) return;
    const tick = setInterval(() => set((n) => (n + 1) % (half * 2)), 70);
    return () => clearInterval(tick);
  }, [reduced]);
  const mode = modes[step < half ? 0 : 1],
    typed = mode === "bm25" ? Math.min(step, query.length) : query.length;
  const rank = (r: Row) => (mode === "bm25" ? (r.bm25 ?? 99) : r.hybrid);
  const shown = [...rows].sort((a, b) => rank(a) - rank(b)).slice(0, 5);
  return (
    <section className="race" data-reveal>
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
          {shown.map((r) => (
            <motion.li
              layout={!reduced}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              key={r.id}
              data-focus={r.id === focus}
            >
              <b>{rank(r)}</b>
              <span>
                {r.title}
                <small>{r.id}</small>
              </span>
              <small>
                BM25 {r.bm25 ?? "—"} · hybrid {r.hybrid}
              </small>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
