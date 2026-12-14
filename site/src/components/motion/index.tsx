"use client";
import { useEffect, useRef } from "react";
import { animate } from "motion/react";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    let stop = () => {};
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      stop = animate(0, value, {
        duration: 1.3,
        ease: [0.16, 1, 0.3, 1],
        onUpdate: (n) => (el.textContent = text(n)),
      }).stop;
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      stop();
    };
  }, [value, digits]);
  return (
    <span ref={box} className="count">
      {Number.isInteger(value) ? value : value.toFixed(digits)}
    </span>
  );
}
