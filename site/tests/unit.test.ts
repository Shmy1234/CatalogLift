import { expect, it } from "vitest";
import { draft, canMove, limit } from "../src/model";
import run from "../data/runs/mug.json";
it("retains the measured rank shift", () => {
  expect(run.rows.find((r) => r.item.id === "sku-0001")?.hybrid.rank).toBe(2);
});
it("grounds a draft in product fields", () =>
  expect(draft(run.rows[0].item)).toContain(run.rows[0].item.title));
it("blocks cycles and unknown destinations", () => {
  const folders = [
    { id: "a", parent: null },
    { id: "b", parent: "a" },
  ];
  expect(canMove(folders, "a", "b")).toBe(false);
  expect(canMove(folders, "b", "x")).toBe(false);
  expect(canMove(folders, "b", null)).toBe(true);
});
it("keeps quotas independent", () => {
  expect(limit(false, "1")).toBe(20);
  expect(limit(true, "1")).toBe(1);
  expect(limit(true, "")).toBe(50);
});
