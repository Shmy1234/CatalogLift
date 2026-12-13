"use client";
import { useEffect } from "react";
import { Moon, Sun, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useFormStatus } from "react-dom";
import { demo } from "@/server/auth/demo";
export function Theme() {
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return (
    <button
      aria-label="Switch theme"
      className="theme"
      onClick={() => {
        const d = document.documentElement;
        d.dataset.theme =
          getComputedStyle(d).colorScheme === "dark" ? "light" : "dark";
        localStorage.theme = d.dataset.theme;
      }}
    >
      <Moon size={19} />
      <Sun size={19} />
    </button>
  );
}
function Submit({ children }: { children: string }) {
  const reduced = useReducedMotion(),
    { pending } = useFormStatus();
  return (
    <motion.button
      disabled={pending}
      className="primary"
      whileHover={reduced ? {} : { y: -2 }}
      whileTap={reduced ? {} : { scale: 0.97 }}
      transition={{ type: "spring", duration: 0.18 }}
    >
      {pending ? "Opening…" : children}
      <ArrowRight size={18} />
    </motion.button>
  );
}
export function Demo({
  to = "/app",
  label = "Try the demo",
}: {
  to?: string;
  label?: string;
}) {
  return (
    <form action={demo.bind(null, to)}>
      <Submit>{label}</Submit>
    </form>
  );
}
export function Proof({ siteKey }: { siteKey?: string }) {
  useEffect(() => {
    if (!siteKey) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    document.head.appendChild(script);
    return () => script.remove();
  }, [siteKey]);
  return siteKey ? (
    <div className="cf-turnstile" data-sitekey={siteKey} data-size="flexible" />
  ) : null;
}
