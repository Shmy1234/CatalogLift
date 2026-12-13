import mug from "../../../data/runs/mug.json";
import lamp from "../../../data/runs/lamp.json";
import pack from "../../../data/runs/pack.json";
export const products = [
  mug.rows.find((r) => r.item.id === "sku-0001")!.item,
  lamp.rows[0].item,
  pack.rows[0].item,
];
