import { ExplainDisclosure } from "./ExplainDisclosure";
import { formatPrice, formatScore, stockLabel } from "./format";
import { buildHash } from "./route";
import type { Filters, Hit } from "./types";

export function ProductCard({
  hit,
  showScore,
  explain,
}: {
  readonly hit: Hit;
  readonly showScore: boolean;
  readonly explain?: { readonly query: string; readonly filters: Filters };
}) {
  const { item } = hit;
  const available = item.stock > 0;
  return (
    <article className="card">
      <div className="card-body">
        <h3>{item.title}</h3>
        <p className="muted clamp">{item.description || "No description"}</p>
        <div className="card-row">
          <span className="price">{formatPrice(item.price)}</span>
          <span className={available ? "stock stock-in" : "stock stock-out"}>
            <span className="status-dot" aria-hidden="true" />
            {stockLabel(item.stock)}
          </span>
        </div>
        <div className="card-row meta">
          <span className="mono">
            {item.id} · {item.category || "uncategorised"}
          </span>
          {showScore ? <span className="mono">score {formatScore(hit.score)}</span> : null}
        </div>
        {explain && explain.query.trim() ? (
          <ExplainDisclosure query={explain.query} id={item.id} filters={explain.filters} />
        ) : null}
        <a className="link" href={buildHash("ask", { q: `Tell me about the ${item.title}` })}>
          Ask the assistant
        </a>
      </div>
    </article>
  );
}
