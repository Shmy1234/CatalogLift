"use client";
import { useState } from "react";
import { Proof } from "@/components/ui/controls";
export function Login({
  up,
  providers,
  siteKey,
  copy,
}: {
  up: boolean;
  providers: string[];
  siteKey?: string;
  copy?: string;
}) {
  const [error, set] = useState(""),
    [busy, wait] = useState(false);
  const suffix = copy ? "?copy=" + encodeURIComponent(copy) : "";
  async function submit(data: FormData, provider?: string) {
    wait(true);
    const callbackURL = "/app" + (copy ? "/library" + suffix : "");
    try {
      const res = await fetch(
        "/api/auth/" +
          (provider
            ? "sign-in/social"
            : up
              ? "sign-up/email"
              : "sign-in/email"),
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-proof": String(data.get("cf-turnstile-response") || ""),
          },
          body: JSON.stringify(
            provider
              ? { provider, callbackURL }
              : {
                  name: data.get("name") || undefined,
                  email: data.get("email"),
                  password: data.get("password"),
                  callbackURL,
                },
          ),
        },
      );
      const body = await res.json();
      if (!res.ok)
        throw Error(body.message || "Check your email and password.");
      location.assign(body.url || callbackURL);
    } catch (e) {
      set(e instanceof Error ? e.message : "Try again.");
      (window as { turnstile?: { reset: () => void } }).turnstile?.reset();
      wait(false);
    }
  }
  return (
    <>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        {up && (
          <label>
            Name
            <input name="name" required autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            minLength={8}
            required
            autoComplete={up ? "new-password" : "current-password"}
          />
        </label>
        {up && <Proof siteKey={siteKey} />}
        <button disabled={busy}>{up ? "Sign up" : "Sign in"}</button>
        {providers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => submit(new FormData(), p)}
          >
            Continue with {p === "google" ? "Google" : "GitHub"}
          </button>
        ))}
        {error && (
          <span role="alert">
            {error} <a href="">Retry</a>
          </span>
        )}
      </form>
      <a href={(up ? "/sign-in" : "/sign-up") + suffix}>
        {up ? "Sign in instead" : "Create account"}
      </a>
    </>
  );
}
