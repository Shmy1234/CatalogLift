import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

afterEach(vi.unstubAllGlobals);

function renderAt(hash: string) {
  vi.stubGlobal("window", { location: { hash } });
  return renderToStaticMarkup(<App />);
}

describe("application landmarks", () => {
  it("renders the skip link, main landmark and a single fixed palette", () => {
    const html = renderAt("#/search");
    expect(html).toContain('<a class="skip" href="#main">Skip to content</a>');
    expect(html).toContain('<main id="main" tabindex="-1">');
    expect(html).not.toContain("Dark theme");
  });

  it("exposes the current route in the primary navigation", () => {
    const html = renderAt("#/quality");
    expect(html).toContain('<nav aria-label="Primary">');
    expect(html).toContain('href="#/quality" class="tab active" aria-current="page">Quality');
  });

  it("renders the matching heading for each primary route", () => {
    expect(renderAt("#/search")).toContain("<h1>Search ranking studio</h1>");
    expect(renderAt("#/ask")).toContain("<h1>Grounded answers</h1>");
    expect(renderAt("#/import")).toContain("<h1>Import a catalog</h1>");
    expect(renderAt("#/quality")).toContain("<h1>Retrieval &amp; catalog quality</h1>");
  });
});
