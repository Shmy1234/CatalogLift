export const FIELDS = ["id", "title", "price", "description", "stock", "category"] as const;
export type Field = (typeof FIELDS)[number];
export const REQUIRED: readonly Field[] = ["id", "title", "price"];

const ALIASES: Record<Field, readonly string[]> = {
  id: ["id", "sku", "product_id", "handle"],
  title: ["title", "name", "product", "product_name"],
  price: ["price", "cost", "unit_price", "amount"],
  description: ["description", "desc", "details", "body"],
  stock: ["stock", "qty", "quantity", "inventory"],
  category: ["category", "type", "department", "product_type"],
};

function csvRecords(text: string): string[][] {
  const rows: string[][] = [];
  let columns: string[] = [];
  let current = "";
  const tokens = text.match(/"(?:[^"]|"")*"|[^",\r\n]+|,|\r?\n|\r/g) ?? [];
  for (const token of tokens) {
    if (token === ",") {
      columns.push(current);
      current = "";
    } else if (/^[\r\n]/.test(token)) {
      if (current.trim() || columns.length) rows.push([...columns, current]);
      columns = [];
      current = "";
    } else current += token.startsWith('"') ? token.slice(1, -1).replaceAll('""', '"') : token;
  }
  if (current.trim() || columns.length) rows.push([...columns, current]);
  return rows;
}

export function parseHeader(text: string): readonly string[] {
  return (csvRecords(text)[0] ?? []).filter((column) => column !== "");
}

export function countRows(text: string): number {
  return Math.max(0, csvRecords(text).length - 1);
}

export function guessMapping(header: readonly string[]): Record<Field, string> {
  const lowered = header.map((column) => column.toLowerCase());
  const mapping = {} as Record<Field, string>;
  for (const field of FIELDS) {
    const position = lowered.findIndex((column) => ALIASES[field].includes(column));
    mapping[field] = header[position] ?? "";
  }
  return mapping;
}

export function missingRequired(mapping: Record<Field, string>): readonly Field[] {
  return REQUIRED.filter((field) => mapping[field] === "");
}

export const SAMPLE_CSV = [
  "sku,name,details,cost,qty,department",
  "T-100,Linen tote bag,Everyday carry bag in washed linen,24.00,12,accessories",
  "T-101,Enamel camp mug,Speckled enamel mug for the trail,11.50,40,outdoor",
  "T-102,,Missing a title on purpose,9.00,3,outdoor",
  "T-103,Brass desk lamp,Warm adjustable lamp,not a price,5,office",
  "T-100,Linen tote bag (duplicate),Same sku as an earlier row,24.00,2,accessories",
  "T-104,Walnut tray,Hand finished serving tray,-4,6,kitchen",
  "T-105,Wool throw,Heavy knit blanket,89.00,seven,home",
  "T-106,Ceramic pour-over,Dripper that fits most mugs,29.00,18,kitchen",
].join("\n");
