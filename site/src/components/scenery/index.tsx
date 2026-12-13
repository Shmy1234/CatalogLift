"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Item } from "@/model";
export function Scene({
  items,
  still = false,
}: {
  items: Item[];
  still?: boolean;
}) {
  const [focus, set] = useState(0),
    box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    if (still || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const scroll = () =>
      el.style.setProperty("--scroll", Math.min(65, scrollY * 0.13) + "px");
    const observer = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        scroll();
        window.addEventListener("scroll", scroll);
      } else window.removeEventListener("scroll", scroll);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scroll);
    };
  }, [still]);
  return (
    <div className="scene" ref={box}>
      <div className="mist" />
      {items.map((p, i) => (
        <div
          aria-hidden={i !== focus}
          key={p.id}
          className={"product pos" + ((i - focus + 3) % 3)}
        >
          <div
            style={{
              backgroundImage:
                "url(/brand/" + ["mug", "lamp", "pack"][i] + ".svg)",
            }}
          />
          <small>
            {p.category} / {p.id}
          </small>
          <strong>{p.title}</strong>
          <span>${p.price.toFixed(2)}</span>
        </div>
      ))}
      {!still && (
        <div className="switch">
          <button
            aria-label="Previous product"
            onClick={() => set((focus + 2) % 3)}
          >
            <ChevronLeft />
          </button>
          {items.map((p, i) => (
            <i key={p.id} data-active={focus === i} />
          ))}
          <button
            aria-label="Next product"
            onClick={() => set((focus + 1) % 3)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  );
}
