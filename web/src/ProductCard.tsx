import { formatPrice, formatScore, stockLabel } from "./format";
import { buildHash } from "./route";
import type { Hit } from "./types";

function Glyph({ title }: { readonly title: string }) {
  return (
    <div className="glyph" aria-hidden="true">
      {title.slice(0, 1).toUpperCase()}
    </div>
  );
}

export function ProductCard({
  hit,
  showScore,
}: {
  readonly hit: Hit;
  readonly showScore: boolean;
}) {
  const { item } = hit;
  const available = item.stock > 0;
  return (
    <article className="card">
      <Glyph title={item.title} />
      <div className="card-body">
        <h3>{item.title}</h3>
        <p className="muted clamp">{item.description || "No description"}</p>
        <div className="card-row">
          <span className="price">{formatPrice(item.price)}</span>
          <span className={available ? "stock stock-in" : "stock stock-out"}>
            {available ? "● " : "○ "}
            {stockLabel(item.stock)}
          </span>
        </div>
        <div className="card-row meta">
          <span className="mono">
            {item.id} · {item.category || "uncategorised"}
          </span>
          {showScore ? <span className="mono">score {formatScore(hit.score)}</span> : null}
        </div>
        <a className="link" href={buildHash("ask", { q: `Tell me about the ${item.title}` })}>
          Ask the assistant
        </a>
      </div>
    </article>
  );
}

export function CompactHit({ hit, rank }: { readonly hit: Hit; readonly rank: number }) {
  return (
    <li className="compact">
      <span className="rank mono">{rank}</span>
      <span>{hit.item.title}</span>
      <span className="mono muted">{formatPrice(hit.item.price)}</span>
    </li>
  );
}
