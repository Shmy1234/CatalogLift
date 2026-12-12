import { useState } from "react";
import { ExplainPanel } from "./ExplainPanel";
import type { Filters } from "./types";

export function ExplainDisclosure({
  query,
  id,
  filters,
}: {
  readonly query: string;
  readonly id: string;
  readonly filters: Filters;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="explain-disclosure"
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
      }}
    >
      <summary>Why this rank</summary>
      {open && <ExplainPanel query={query} id={id} filters={filters} showHeading={false} />}
    </details>
  );
}
