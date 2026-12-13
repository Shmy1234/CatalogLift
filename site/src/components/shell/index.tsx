"use client";
import { useRef, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { PanelLeft, Search, X, MessagesSquare } from "lucide-react";
import { Brand } from "../brand";
import { Theme } from "../ui/controls";
import { Ask, type Options } from "../ai";
import { features } from "@/model";
const pages = {
  "": "Dashboard",
  library: "Library",
  ...features,
  ask: "Ask AI",
  settings: "Settings",
};
export function Shell({
  children,
  guest,
  left,
  options,
}: {
  children: React.ReactNode;
  guest: boolean;
  left: number;
  options: Options;
}) {
  const path = usePathname();
  const [collapsed, toggle] = useState(false),
    [filter, set] = useState("");
  const palette = useRef<HTMLDialogElement>(null),
    panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        ["j", "k"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        const d = (e.key.toLowerCase() === "j" ? panel : palette).current!;
        if (d.open) d.close();
        else d.showModal();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function links(query = "") {
    return Object.entries(pages)
      .filter(([, title]) => title.toLowerCase().includes(query.toLowerCase()))
      .map(([p, title]) => (
        <a
          key={p}
          aria-current={(path.split("/")[2] || "") === p ? "page" : undefined}
          href={"/app" + (p ? "/" + p : "")}
        >
          {title}
        </a>
      ));
  }
  return (
    <div className="workspace" data-collapse={collapsed}>
      <header>
        <div className="row">
          <button
            aria-label="Toggle sidebar"
            onClick={() => toggle(!collapsed)}
          >
            <PanelLeft />
          </button>
          <Brand app />
        </div>
        <nav>
          <button
            aria-label="Commands Ctrl K"
            onClick={() => palette.current?.showModal()}
          >
            <Search />
            <span>Ctrl K</span>
          </button>
          <button onClick={() => panel.current?.showModal()}>
            <MessagesSquare />
            Ask
          </button>
          <Theme />
        </nav>
      </header>
      <aside>
        <nav>{links()}</nav>
        <p>
          {guest ? "Read-only guest" : "My workspace"} · {left} AI requests
          left
        </p>
        <button
          onClick={async () => {
            await fetch("/api/auth/sign-out", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: "{}",
            });
            location.assign(location.origin);
          }}
        >
          Sign out
        </button>
      </aside>
      <main>{children}</main>
      <dialog aria-label="Commands" ref={palette}>
        <button
          aria-label="Close commands"
          onClick={() => palette.current?.close()}
        >
          <X />
        </button>
        <input
          placeholder="Go to…"
          aria-label="Go to"
          value={filter}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") palette.current?.querySelector("a")?.click();
          }}
        />
        <nav>{links(filter)}</nav>
      </dialog>
      <dialog className="panel" ref={panel} aria-label="Ask AI">
        <button aria-label="Close panel" onClick={() => panel.current?.close()}>
          <X />
        </button>
        <h2>Ask AI</h2>
        <Ask {...options} />
      </dialog>
    </div>
  );
}
