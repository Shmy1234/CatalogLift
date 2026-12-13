import { requireUser } from "@/server/auth";
import { dataset } from "@/server/runs";
import { features, guestId, type Feature } from "@/model";
import { notFound } from "next/navigation";
import { Report, Results } from "@/components/library/results";
import { Save } from "@/components/library/save";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ feature: string; runId?: string[] }>;
  searchParams: Promise<{ q?: string; sku?: string }>;
}) {
  const user = await requireUser();
  const { feature, runId } = await params;
  const { q, sku } = await searchParams;
  const { grid, catalog } = await dataset();
  const run = grid.find((r) => r.id === (runId?.[0] || "mug"));
  if (
    !Object.hasOwn(features, feature) ||
    !run ||
    (runId && runId.length !== 1)
  )
    notFound();
  return (
    <>
      <h1>{features[feature as Feature]}</h1>
      <p>
        Pre-computed runs · Simulated products ·{" "}
        <a href="https://github.com/Shmy1234/CatalogLift#60-second-interactive-demo">
          Run other queries locally
        </a>
      </p>
      <div className="row tools">
        <span>New run</span>
        {grid.map((r) => (
          <a
            key={r.id}
            aria-current={r.id === run.id ? "page" : undefined}
            href={"/app/" + feature + "/" + r.id}
          >
            {r.query}
          </a>
        ))}
        <Save id={run.id} guest={user.id === guestId} />
      </div>
      {feature === "search" ? (
        <Results run={run} sku={sku} />
      ) : (
        <Report
          feature={feature}
          catalog={catalog}
          run={run}
          query={q || ""}
          sku={sku}
        />
      )}
    </>
  );
}
