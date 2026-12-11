import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "./api";
import { SAMPLE_CSV, guessMapping, parseHeader } from "./csv";
import { ImportOutcome } from "./ImportView";

afterEach(vi.unstubAllGlobals);

it("keeps the same CSV and column mapping when the API recovers", async () => {
  const result = { replaced: true, indexed: 1, rejections: [{ line: 3, reason: "invalid price" }] };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ error: "Temporary failure" }, { status: 503 }))
    .mockResolvedValueOnce(Response.json(result));
  vi.stubGlobal("fetch", fetcher);
  const mapping = guessMapping(parseHeader(SAMPLE_CSV));
  await expect(api.importCsv(SAMPLE_CSV, mapping)).rejects.toThrow("Temporary failure");
  await expect(api.importCsv(SAMPLE_CSV, mapping)).resolves.toEqual(result);
  expect(fetcher.mock.calls[0]).toEqual(fetcher.mock.calls[1]);
});

it("offers a retry after a failed import but leaves file selection errors actionable", () => {
  const error = { status: "error", message: "Temporary failure" } as const;
  const retry = renderToStaticMarkup(<ImportOutcome outcome={{ ...error, retry: vi.fn() }} />);
  const invalid = renderToStaticMarkup(<ImportOutcome outcome={{ ...error, retry: null }} />);
  expect(retry).toContain('role="alert"');
  expect(retry).toContain(">Retry</button>");
  expect(invalid).not.toContain(">Retry</button>");
});

it("reports rejected rows with structural table headers and a link to accepted items", () => {
  const outcome = {
    status: "done",
    result: { replaced: true, indexed: 1, rejections: [{ line: 3, reason: "invalid price" }] },
  } as const;
  const html = renderToStaticMarkup(<ImportOutcome outcome={outcome} />);
  expect(html).toContain('aria-label="Rejected CSV rows" tabindex="0"');
  expect(html).toContain('<th scope="col">CSV line</th>');
  expect(html).toContain('<td class="mono">3</td><td>invalid price</td>');
  expect(html).toContain('href="#/search">Explore the imported catalog');
});
