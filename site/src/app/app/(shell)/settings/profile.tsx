"use client";
import { createAuthClient } from "better-auth/react";
import { useState } from "react";
const client = createAuthClient();
export function Profile({
  name,
  providers,
}: {
  name: string;
  providers: string[];
}) {
  const [error, set] = useState("");
  return (
    <>
      <form
        className="row"
        action={async (data) => {
          const result = await client.updateUser({
            name: String(data.get("name")),
          });
          if (result.error) set("Check your name and try again.");
          else location.reload();
        }}
      >
        <input
          aria-label="Display name"
          name="name"
          required
          defaultValue={name}
        />
        <button>Save profile</button>
      </form>
      {providers.map((p) => (
        <button
          key={p}
          onClick={() =>
            client.linkSocial({ provider: p, callbackURL: "/app/settings" })
          }
        >
          Link {p}
        </button>
      ))}
      <span role="alert">{error}</span>
    </>
  );
}
