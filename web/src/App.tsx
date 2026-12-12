import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { AskView } from "./AskView";
import { ImportView } from "./ImportView";
import { QualityView } from "./QualityView";
import { buildHash, parseHash, VIEWS, type Route, type View } from "./route";
import { SearchView } from "./SearchView";
import { pluralize } from "./format";
import { useRemote } from "./useRemote";

const TITLES: Record<View, string> = {
  search: "Search",
  ask: "Ask",
  import: "Import",
  quality: "Quality",
};

function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
    };
    window.addEventListener("hashchange", onChange);
    return () => {
      window.removeEventListener("hashchange", onChange);
    };
  }, []);
  return route;
}

function Brand() {
  return (
    <a className="brand" href={buildHash("search", {})}>
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M5 24h22M7 18h12l6-5M7 12h9l6-5" className="logo-mark" />
      </svg>
      <span>CatalogLift</span>
    </a>
  );
}

function CatalogBadge() {
  const state = useRemote(api.catalog);
  if (state.status === "loading") return <span className="muted small">Connecting</span>;
  if (state.status === "error") return <span className="warn small">API offline</span>;
  const source = state.data.source === "demo" ? "Synthetic catalog" : "Uploaded catalog";
  return (
    <span className="catalog-status muted small">
      <span className="status-dot" aria-hidden="true" />
      {source} <span aria-hidden="true">/</span> {pluralize(state.data.items, "item")}
    </span>
  );
}

function Header(props: { readonly view: View; readonly version: number }) {
  return (
    <header className="topbar">
      <div className="shell topbar-inner">
        <Brand />
        <nav aria-label="Primary">
          {VIEWS.map((view) => (
            <a
              key={view}
              href={buildHash(view, {})}
              className={view === props.view ? "tab active" : "tab"}
              aria-current={view === props.view ? "page" : undefined}
            >
              {TITLES[view]}
            </a>
          ))}
        </nav>
        <div className="topbar-end">
          <CatalogBadge key={props.version} />
        </div>
      </div>
    </header>
  );
}

function Page({
  route,
  version,
  onChanged,
}: {
  readonly route: Route;
  readonly version: number;
  readonly onChanged: () => void;
}) {
  switch (route.view) {
    case "search":
      return <SearchView key={version} params={route.params} />;
    case "ask":
      return <AskView key={`${version}:${route.params.get("q") ?? ""}`} params={route.params} />;
    case "import":
      return <ImportView version={version} onChanged={onChanged} />;
    case "quality":
      return <QualityView key={version} />;
  }
}

const INTRO: Record<View, readonly [string, string]> = {
  search: [
    "Search ranking studio",
    "Compare keyword, character n-gram, and fused rankings for the same products.",
  ],
  ask: [
    "Grounded answers",
    "Ask about a product and inspect the catalog fields behind the answer.",
  ],
  import: [
    "Import a catalog",
    "Map your CSV columns and review which product rows pass validation.",
  ],
  quality: [
    "Retrieval & catalog quality",
    "Compare search on a seeded benchmark and inspect weak spots in the active catalog.",
  ],
};

function Introduction({ view }: { readonly view: View }) {
  return (
    <div className="introduction">
      <div>
        <h1>{INTRO[view][0]}</h1>
        <p>{INTRO[view][1]}</p>
      </div>
    </div>
  );
}

export function App() {
  const route = useRoute();
  const [version, setVersion] = useState(0);
  const onChanged = useCallback(() => {
    setVersion((current) => current + 1);
  }, []);
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <Header view={route.view} version={version} />
      <main id="main" tabIndex={-1}>
        <div className="shell">
          <Introduction view={route.view} />
          <Page route={route} version={version} onChanged={onChanged} />
        </div>
      </main>
      <footer className="footer">
        <div className="shell muted small">
          Local demonstration. Imports reset when the server restarts. Quality metrics come from a
          separate synthetic benchmark.
        </div>
      </footer>
    </>
  );
}
