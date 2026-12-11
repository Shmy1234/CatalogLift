import { describe, expect, it } from "vitest";
import { resolveRemote, type Remote } from "./remote";

describe("remote requests", () => {
  it("discards a late response after cancellation", async () => {
    const controller = new AbortController();
    const published: Remote<string>[] = [];
    const request = resolveRemote(
      () => Promise.resolve("old catalog"),
      controller.signal,
      (state) => published.push(state),
    );
    controller.abort();
    await request;
    expect(published).toEqual([]);
  });

  it("publishes request failures so the user can recover", async () => {
    const published: Remote<string>[] = [];
    await resolveRemote(
      () => Promise.reject(new Error("API offline")),
      new AbortController().signal,
      (state) => published.push(state),
    );
    expect(published).toEqual([{ status: "error", message: "API offline" }]);
  });
});
