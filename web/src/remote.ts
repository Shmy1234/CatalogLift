export type Remote<T> =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "ready"; readonly data: T };

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export async function resolveRemote<T>(
  load: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  publish: (state: Remote<T>) => void,
): Promise<void> {
  try {
    const data = await load(signal);
    if (!signal.aborted) publish({ status: "ready", data });
  } catch (error: unknown) {
    if (!signal.aborted) publish({ status: "error", message: describeError(error) });
  }
}
