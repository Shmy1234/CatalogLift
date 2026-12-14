"use client";
import { useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Demo } from "../ui/controls";
const scenarios = [
  ["Replay a typo", "search"],
  ["Repair a listing", "enrichment-runs"],
  ["Audit duplicate titles", "quality-report"],
];
export function Cases({ outcomes }: { outcomes: string[] }) {
  const [i, set] = useState(0);
  const [title, path] = scenarios[i];
  return (
    <section className="cases" data-reveal>
      <div>
        <div className="row">
          <button
            aria-label="Previous use case"
            onClick={() => set((i + 2) % 3)}
          >
            <ArrowLeft />
          </button>
          <button aria-label="Next use case" onClick={() => set((i + 1) % 3)}>
            <ArrowRight />
          </button>
        </div>
        <div aria-live="polite">
          <h2>{title}</h2>
          <p>{outcomes[i]}</p>
        </div>
        <Demo to={"/app/" + path + "/mug"} label="Open in demo" />
      </div>
      <Image
        unoptimized
        src={"/brand/" + path + ".webp"}
        alt={title + " in the demo workspace"}
        width={920}
        height={480}
      />
    </section>
  );
}
