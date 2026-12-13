"use client";
import { useState, useTransition, useOptimistic } from "react";
import { Folder, FileSearch, Star, LayoutGrid, List } from "lucide-react";
import type { Entry } from "@/server/db/schema";
import { change } from "@/server/runs/actions";
import { canMove } from "@/model";
export function Library({
  entries,
  parent,
  guest,
  copy,
}: {
  entries: Entry[];
  parent: string | null;
  guest: boolean;
  copy?: string;
}) {
  const [grid, toggle] = useState(false),
    [recent, show] = useState(false),
    [status, set] = useState(""),
    [copied, saved] = useState(false),
    [pending, start] = useTransition();
  const [rows, update] = useOptimistic(entries);
  const folders = rows.filter((e) => !e.run);
  const crumbs: Entry[] = [];
  let f = folders.find((e) => e.id === parent);
  while (f && !crumbs.includes(f)) {
    crumbs.unshift(f);
    const p = f.parent;
    f = folders.find((e) => e.id === p);
  }
  function edit(
    action: Parameters<typeof change>[0],
    id: string,
    value: string | null = null,
  ) {
    start(async () => {
      set("");
      update(
        rows.map((e) =>
          e.id !== id
            ? e
            : action === "move"
              ? { ...e, parent: value }
              : action === "star"
                ? { ...e, starred: !e.starred }
                : action === "rename"
                  ? { ...e, name: value || e.name }
                  : e,
        ),
      );
      try {
        await change(action, id, value);
        set("Saved.");
        if (copy && action === "save") {
          saved(true);
          history.replaceState(null, "", "/app/library");
        }
      } catch {
        set("Could not save. Refresh and try again.");
      }
    });
  }
  const drop = (dest: string | null) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      if (!guest && canMove(folders, id, dest)) edit("move", id, dest);
    },
  });
  const visible = rows.filter((e) => (recent ? !!e.run : e.parent === parent));
  return (
    <>
      <h1>Library</h1>
      <nav className="row">
        <a href="/app/library" {...drop(null)}>
          Library
        </a>
        {crumbs.map((c) => (
          <a key={c.id} href={"/app/library/" + c.id} {...drop(c.id)}>
            / {c.name}
          </a>
        ))}
      </nav>
      <div className="row tools">
        <button onClick={() => show(!recent)} aria-pressed={recent}>
          Recent
        </button>
        <button onClick={() => toggle(!grid)}>
          {grid ? <List /> : <LayoutGrid />}
          {grid ? "List" : "Grid"}
        </button>
        {!guest && (
          <form
            className="row"
            action={(data) =>
              edit("folder", parent || "", String(data.get("name")))
            }
          >
            <input
              aria-label="Folder name"
              placeholder="Folder name"
              name="name"
              required
              maxLength={90}
            />
            <button disabled={pending}>New folder</button>
          </form>
        )}
      </div>
      {!guest && copy && !copied && (
        <button className="primary" onClick={() => edit("save", copy)}>
          Save demo copy
        </button>
      )}
      <span role="status">{status}</span>
      <div className={grid ? "tiles" : ""}>
        {visible.map((e) => (
          <div
            key={e.id}
            className="entry"
            draggable={!guest}
            onDragStart={(ev) => {
              ev.dataTransfer.setData("text/plain", e.id);
              ev.dataTransfer.effectAllowed = "move";
            }}
            {...(!e.run ? drop(e.id) : {})}
          >
            <a href={e.run ? "/app/search/" + e.run : "/app/library/" + e.id}>
              {e.run ? <FileSearch /> : <Folder />}
              {e.name}
            </a>
            {guest ? (
              e.run && (
                <a href={"/sign-in?copy=" + e.run}>Duplicate to my workspace</a>
              )
            ) : (
              <>
                <button
                  disabled={pending}
                  aria-label={"Star " + e.name}
                  aria-pressed={e.starred}
                  onClick={() => edit("star", e.id)}
                >
                  <Star fill={e.starred ? "currentColor" : "none"} />
                </button>
                <details>
                  <summary>Organize</summary>
                  <form
                    className="row"
                    action={(data) =>
                      edit("rename", e.id, String(data.get("name")))
                    }
                  >
                    <input
                      aria-label="Item name"
                      name="name"
                      defaultValue={e.name}
                      required
                      maxLength={90}
                    />
                    <button>Rename</button>
                  </form>
                  <label>
                    Move to
                    <select
                      value={e.parent || ""}
                      onChange={(ev) =>
                        edit("move", e.id, ev.target.value || null)
                      }
                    >
                      <option value="">Library</option>
                      {folders
                        .filter((x) => canMove(folders, e.id, x.id))
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                    </select>
                  </label>
                </details>
              </>
            )}
          </div>
        ))}
      </div>
      {!visible.length && (
        <p>
          No saved runs here. <a href="/app/search">Find a run</a> or move one
          here from the library.
        </p>
      )}
    </>
  );
}
