"use client";
import { useState } from "react";
import { change } from "@/server/runs/actions";
export function Save({ id, guest }: { id: string; guest: boolean }) {
  const [label, set] = useState("Save run");
  return guest ? (
    <a href={"/sign-in?copy=" + id}>Duplicate to my workspace</a>
  ) : (
    <button
      disabled={label === "Saving…" || label === "Saved"}
      onClick={async () => {
        set("Saving…");
        try {
          await change("save", id, null);
          set("Saved");
        } catch {
          set("Retry save");
        }
      }}
    >
      {label}
    </button>
  );
}
