import { useEffect, useState } from "react";
import { resolveRemote, type Remote } from "./remote";
export { describeError } from "./remote";

export function useRemote<T>(load: (signal: AbortSignal) => Promise<T>): Remote<T> {
  const [state, setState] = useState({ load, value: { status: "loading" } as Remote<T> });
  useEffect(() => {
    const controller = new AbortController();
    void resolveRemote(load, controller.signal, (value) => {
      setState({ load, value });
    });
    return () => {
      controller.abort();
    };
  }, [load]);
  return state.load === load ? state.value : { status: "loading" };
}
