import { describe, expect, it } from "vitest";
import { SAMPLE_CSV, countRows, guessMapping, missingRequired, parseHeader } from "./csv";

describe("csv helpers", () => {
  it("parses quoted headers", () => {
    expect(parseHeader('id,"title, long",price\n1,a,2')).toEqual(["id", "title, long", "price"]);
  });

  it("counts data rows and ignores blank lines", () => {
    expect(countRows("a,b\n1,2\n\n3,4\n")).toBe(2);
  });

  it("guesses mapping from common column names", () => {
    const mapping = guessMapping(parseHeader(SAMPLE_CSV));
    expect(mapping).toMatchObject({ id: "sku", title: "name", price: "cost", stock: "qty" });
    expect(missingRequired(mapping)).toEqual([]);
  });

  it("reports unmapped required fields", () => {
    expect(missingRequired(guessMapping(["foo", "bar"]))).toEqual(["id", "title", "price"]);
  });

  it("preserves escaped quotes in column names", () => {
    expect(parseHeader('sku,"product ""name""",price\n1,a,2')).toEqual([
      "sku",
      'product "name"',
      "price",
    ]);
  });

  it("counts quoted multiline descriptions as one record", () => {
    expect(countRows('id,description\n1,"first\nsecond"\n2,plain\n')).toBe(2);
  });
});
