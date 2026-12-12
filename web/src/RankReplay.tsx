import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import replay from "./rank-replay.json";

const FRAMES = [
  {
    query: replay.typo.query,
    heading: "Typo with lexical search",
    result: `Lexical rank ${replay.typo.lexical}`,
    rank: replay.typo.lexical,
  },
  {
    query: replay.typo.query,
    heading: "Same typo with hybrid search",
    result: `Hybrid rank ${replay.typo.hybrid}`,
    rank: replay.typo.hybrid,
  },
  {
    query: replay.exact.query,
    heading: "Exact query with both methods",
    result: `Lexical rank ${replay.exact.lexical} · Hybrid rank ${replay.exact.hybrid}`,
    rank: replay.exact.lexical,
  },
] as const;
const LAST_FRAME = FRAMES.length - 1;
const HOLD_MS = 1800;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const TICKS = Array.from({ length: replay.limit }, (_, index) => index + 1);

function RankTrack({ rank, animate }: { readonly rank: number; readonly animate: boolean }) {
  return (
    <div
      className="replay-track"
      style={{ "--rank-count": replay.limit } as CSSProperties}
      aria-hidden="true"
    >
      {TICKS.map((tick) => (
        <span key={tick} className="replay-tick">
          {tick}
        </span>
      ))}
      <span
        className={animate ? "replay-marker is-playing" : "replay-marker"}
        style={{ transform: `translateX(${(rank - 1) * 100}%)` }}
      />
    </div>
  );
}

function usePlaybackVisibility(
  surface: RefObject<HTMLDivElement | null>,
  setPlaying: Dispatch<SetStateAction<boolean>>,
) {
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia(REDUCED_MOTION).matches,
  );
  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    const preference = window.matchMedia(REDUCED_MOTION);
    const syncPreference = () => {
      setReduced(preference.matches);
      if (preference.matches) setPlaying(false);
    };
    const pauseWhenHidden = () => {
      if (document.hidden) setPlaying(false);
    };
    const observer = new IntersectionObserver(([entry]) => {
      const intersects = entry?.isIntersecting ?? false;
      setVisible(intersects);
      if (!intersects) setPlaying(false);
    });
    preference.addEventListener("change", syncPreference);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    observer.observe(node);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", syncPreference);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
    };
  }, [surface, setPlaying]);
  return { visible, reduced };
}

function useAdvanceFrame(advance: (() => void) | null) {
  useEffect(() => {
    if (advance === null) return;
    const timer = window.setTimeout(advance, HOLD_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [advance]);
}

function useReplay(surface: RefObject<HTMLDivElement | null>) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { visible, reduced } = usePlaybackVisibility(surface, setPlaying);
  const atEnd = index === LAST_FRAME;
  const pause = () => {
    setPlaying(false);
  };
  const advance = () => {
    if (document.hidden || index + 1 === LAST_FRAME) pause();
    if (!document.hidden) setIndex(index + 1);
  };
  useAdvanceFrame(playing && visible && !reduced ? advance : null);
  return {
    frame: FRAMES[index] ?? FRAMES[0],
    atEnd,
    playing,
    reduced,
    animate: playing && index > 0,
    toggle: () => {
      if (reduced || document.hidden || !visible) return;
      if (atEnd) setIndex(0);
      setPlaying(!playing);
    },
    step: () => {
      if (atEnd) return;
      pause();
      setIndex(index + 1);
    },
    reset: () => {
      pause();
      setIndex(0);
    },
    pause,
  };
}

function ReplayFrame({ frame }: { readonly frame: (typeof FRAMES)[number] }) {
  return (
    <div className="replay-frame" aria-live="polite" aria-atomic="true">
      <div>
        <h3>{frame.heading}</h3>
        <p className="mono muted">{frame.query}</p>
      </div>
      <div>
        <p>
          {replay.title} <span className="mono muted">{replay.id}</span>
        </p>
        <strong>{frame.result}</strong>
      </div>
    </div>
  );
}

function ReplayControls({ player }: { readonly player: ReturnType<typeof useReplay> }) {
  return (
    <div className="replay-controls" role="group" aria-label="Rank replay controls">
      <button type="button" aria-disabled={player.reduced || undefined} onClick={player.toggle}>
        {player.playing ? "Pause" : "Play"}
      </button>
      <button type="button" aria-disabled={player.atEnd || undefined} onClick={player.step}>
        Step
      </button>
      <button type="button" onClick={player.reset}>
        Reset
      </button>
      <span className="muted small">
        {player.reduced ? "Reduced motion · step through results" : "Rank 1 is highest"}
      </span>
    </div>
  );
}

export function RankReplay() {
  const surface = useRef<HTMLDivElement>(null);
  const player = useReplay(surface);
  return (
    <details
      className="rank-replay"
      onToggle={(event) => {
        if (!event.currentTarget.open) player.pause();
      }}
    >
      <summary>Replay a rank change</summary>
      <div className="replay-body" ref={surface}>
        <p className="muted small">
          Recorded result on a synthetic catalog · {replay.items} items · seed {replay.seed} · no
          filters
        </p>
        <ReplayFrame frame={player.frame} />
        <RankTrack rank={player.frame.rank} animate={player.animate} />
        <ReplayControls player={player} />
      </div>
    </details>
  );
}
