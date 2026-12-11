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

type Theme = "dark" | "light";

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

function useTheme(): readonly [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() =>
    window.localStorage.getItem("theme") === "light" ? "light" : "dark",
  );
  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    window.localStorage.setItem("theme", theme);
  }, [theme]);
  return [
    theme,
    () => {
      setTheme((current) => (current === "dark" ? "light" : "dark"));
    },
  ];
}

function Brand() {
  return (
    <a className="brand" href={buildHash("search", {})}>
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" className="logo-bg" />
        <path d="M9 21.5V10.5h3.2v8.2H19v2.8z" className="logo-mark" />
        <path d="M17 10.5h6v2.6h-6zM17 14.6h6v2.6h-6z" className="logo-mark" opacity=".75" />
      </svg>
      <span>CatalogLift</span>
    </a>
  );
}

function CatalogBadge() {
  const state = useRemote(api.catalog);
  if (state.status === "loading") return <span className="muted small">Connecting</span>;
  if (state.status === "error") return <span className="warn small">API offline</span>;
  const source = state.data.source === "demo" ? "demo (synthetic)" : "uploaded";
  return (
    <span className="muted small mono">
      {source} · {pluralize(state.data.items, "item")}
    </span>
  );
}

function Header(props: {
  readonly view: View;
  readonly version: number;
  readonly theme: Theme;
  readonly onTheme: () => void;
}) {
  return (
    <header className="topbar">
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
        <button
          type="button"
          onClick={props.onTheme}
          aria-label={`Switch to ${props.theme === "dark" ? "light" : "dark"} theme`}
        >
          {props.theme === "dark" ? "Light" : "Dark"}
        </button>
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
      return <AskView key={version} params={route.params} />;
    case "import":
      return <ImportView version={version} onChanged={onChanged} />;
    case "quality":
      return <QualityView key={version} />;
  }
}

const INTRO: Record<View, readonly [string, string]> = {
  search: [
    "Find the right product. Even from a cold start.",
    "Explore lexical and hybrid retrieval with strict price, stock and category filters.",
  ],
  ask: [
    "Every answer starts with evidence.",
    "A deterministic shopping assistant that cites retrieved products. No live model or API key required.",
  ],
  import: [
    "Your catalog, ready to search.",
    "Map CSV columns, inspect rejected rows, and explore the products that pass validation.",
  ],
  quality: [
    "Inspect the signals behind the search.",
    "Reproducible retrieval evaluation and catalog diagnostics. Synthetic data, explicit limitations.",
  ],
};

function Introduction({ view }: { readonly view: View }) {
  return (
    <section className="introduction" aria-label="Overview">
      <p className="eyebrow">MERCHANT WORKSPACE / {TITLES[view].toUpperCase()}</p>
      <h1>{INTRO[view][0]}</h1>
      <p className="muted">{INTRO[view][1]}</p>
      <div className="workflow-links">
        <a href={buildHash("import", {})}>01 Import a CSV</a>
        <a href={buildHash("search", { q: "ceremic mug", mode: "compare" })}>
          02 Compare retrieval
        </a>
        <a href={buildHash("ask", { q: "ceramic mug" })}>03 Inspect a cited answer</a>
      </div>
    </section>
  );
}

export function App() {
  const route = useRoute();
  const [theme, toggleTheme] = useTheme();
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
      <Header view={route.view} version={version} theme={theme} onTheme={toggleTheme} />
      <main id="main" tabIndex={-1}>
        <Introduction view={route.view} />
        <Page route={route} version={version} onChanged={onChanged} />
      </main>
      <footer className="footer muted small">
        Local demonstration / imports stay in server memory and reset on restart. Quality metrics
        use a separate synthetic benchmark; they do not measure real shopper relevance.
      </footer>
    </>
  );
}
