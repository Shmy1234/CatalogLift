import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { QualityView } from "./QualityView";
import type { EvalResponse, ReportResponse } from "./types";
import { useRemote } from "./useRemote";

vi.mock("./useRemote");
const remote = vi.mocked(useRemote);
const evaluation: EvalResponse = {
  label: "measured",
  dataset: "synthetic catalog",
  k: 5,
  rows: [{ mode: "hybrid", kind: "typo", queries: 2, ndcg: 0.5, recall: 0.75 }],
};
const report: ReportResponse = {
  label: "measured",
  probed: 2,
  short_descriptions: [],
  unfindable: [],
  duplicate_titles: [
    [
      { id: "mug-1", title: "Mug", description: "" },
      { id: "mug-2", title: "Mug", description: "Ceramic" },
    ],
  ],
};

it("identifies the synthetic benchmark and keeps chart values available as text", () => {
  remote
    .mockReturnValueOnce({ status: "ready", data: evaluation })
    .mockReturnValueOnce({ status: "ready", data: report });
  const html = renderToStaticMarkup(<QualityView />);
  expect(html).toContain("synthetic catalog");
  expect(html).toContain("nDCG@5, 2 queries");
  expect(html).toContain("Retrieval metrics by mode and query type");
  expect(html).toContain("Recall@5");
});

it("shows all products in a duplicate title group and labels empty checks", () => {
  remote
    .mockReturnValueOnce({ status: "ready", data: evaluation })
    .mockReturnValueOnce({ status: "ready", data: report });
  const html = renderToStaticMarkup(<QualityView />);
  expect(html).toContain("Duplicate title groups");
  expect(html).toContain('aria-label="Duplicate products grouped by title" tabindex="0"');
  expect(html).toContain("mug-1");
  expect(html).toContain("mug-2");
  expect(html).toContain("Every probed item was found.");
});
