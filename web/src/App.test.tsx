import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, systemTheme } from "./App";

afterEach(vi.unstubAllGlobals);

function renderTheme(stored: string | null, hash = "#/search") {
  vi.stubGlobal("window", {
    location: { hash },
    localStorage: { getItem: () => stored },
  });
  return renderToStaticMarkup(<App />);
}

describe("theme and application landmarks", () => {
  it.each([
    ["light", false],
    ["dark", true],
    [null, true],
  ])("renders the stored %s choice as a pressed state of %s", (stored, pressed) => {
    const html = renderTheme(stored);
    expect(html).toContain(`aria-pressed="${String(pressed)}">Dark theme</button>`);
    expect(html).toContain('<a class="skip" href="#main">Skip to content</a>');
    expect(html).toContain('<main id="main" tabindex="-1">');
  });

  it("exposes the current route in the primary navigation", () => {
    const html = renderTheme("light", "#/quality");
    expect(html).toContain('<nav aria-label="Primary">');
    expect(html).toContain('href="#/quality" class="tab active" aria-current="page">Quality');
  });

  it("falls back to dark when storage is unavailable", () => {
    vi.stubGlobal("window", {
      location: { hash: "#/search" },
      get localStorage(): never {
        throw new Error("Storage denied");
      },
    });
    expect(renderToStaticMarkup(<App />)).toContain('aria-pressed="true">Dark theme');
  });
});

it("reads the system color scheme when matchMedia is available", () => {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  expect(systemTheme()).toBe("light");
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  expect(systemTheme()).toBe("dark");
});
