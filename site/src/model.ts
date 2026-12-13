import type catalog from "../data/runs/catalog.json";
import type mug from "../data/runs/mug.json";
export type Catalog = typeof catalog;
export type Item = Catalog["items"][number];
export type Run = Omit<typeof mug, "rows"> & {
  rows: {
    item: Item;
    terms: { term: string; occurrences: number; contribution: number }[];
    bm25: { score: number; rank: number | null };
    semantic: { cosine: number; rank: number | null };
    hybrid: { score: number; rank: number | null; rrf_k: number };
  }[];
};
export const features = {
  search: "Search",
  catalog: "Catalog",
  "enrichment-runs": "Enrichment runs",
  "quality-report": "Quality report",
};
export type Feature = keyof typeof features;
export const guestId = "cataloglift-demo";
export function draft(i: Item) {
  return `${i.title} for the ${i.category} collection. ${i.description === "n/a" ? "" : i.description + ". "}${i.stock ? i.stock + " in stock." : "Currently out of stock."}`;
}
export function canMove(
  folders: { id: string; parent: string | null }[],
  id: string,
  parent: string | null,
) {
  const seen = new Set([id]);
  while (parent !== null) {
    const folder = folders.find((f) => f.id === parent);
    if (!folder || seen.has(parent)) return false;
    seen.add(parent);
    parent = folder.parent;
  }
  return true;
}
export function limit(guest: boolean, value?: string) {
  return guest
    ? Number.isSafeInteger(Number(value)) && Number(value) > 0
      ? Number(value)
      : 50
    : 20;
}
