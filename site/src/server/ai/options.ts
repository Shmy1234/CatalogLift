import { dataset } from "../runs";
import { siteKey } from "../auth";
import { guestId } from "../../model";
export async function options(id: string) {
  const { grid, catalog } = await dataset();
  return {
    runs: grid.map((r) => ({
      id: r.id,
      query: r.query,
      ids: r.rows.map((x) => x.item.id),
    })),
    items: catalog.items.map(({ id, title }) => ({ id, title })),
    siteKey: id === guestId ? siteKey : undefined,
  };
}
