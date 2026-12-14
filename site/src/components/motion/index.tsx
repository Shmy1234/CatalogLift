"use client";
import { useEffect, useRef } from "react";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => 1 - Math.pow(1 - t, 4);
export function Count({
  value,
  digits = 4,
}: {
  value: number;
  digits?: number;
}) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = box.current!;
    const text = (n: number) =>
      Number.isInteger(value) ? String(Math.round(n)) : n.toFixed(digits);
    if (still()) return;
    let frame = 0;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min((now - start) / 1300, 1);
        el.textContent = text(value * ease(t));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, digits]);
  return (
    <span ref={box} className="count">
      {Number.isInteger(value) ? value : value.toFixed(digits)}
    </span>
  );
}
