import { requireUser, providers, auth } from "@/server/auth";
import { headers } from "next/headers";
import { Theme } from "@/components/ui/controls";
import { limit, guestId } from "@/model";
import { used, db, day } from "@/server/db";
import { workspaces, usage } from "@/server/db/schema";
import { eq, like, sum } from "drizzle-orm";
import { Profile } from "./profile";
export default async function Settings() {
  const u = await requireUser(),
    guest = u.id === guestId;
  const accounts = await auth.api.listUserAccounts({
    headers: await headers(),
  });
  return (
    <>
      <h1>Settings</h1>
      <h2>{u.name}</h2>
      <p>{guest ? "Shared read-only workspace" : u.email}</p>
      <p>Linked accounts · {accounts.map((a) => a.providerId).join(", ")}</p>
      {guest ? (
        <a href="/sign-up">Create account</a>
      ) : (
        <Profile
          name={u.name}
          providers={Object.keys(providers).filter(
            (p) => !accounts.some((a) => a.providerId === p),
          )}
        />
      )}
      <div className="row">
        Theme <Theme />
      </div>
      <p>
        {Math.max(
          0,
          limit(guest, process.env.GUEST_DAILY_AI_LIMIT) - (await used(u.id)),
        )}{" "}
        AI requests left today
      </p>
      {!guest && u.id === process.env.ADMIN_USER_ID && (
        <section>
          <h2>Administration</h2>
          <p>
            Guest reset ·{" "}
            {(
              await db
                .select()
                .from(workspaces)
                .where(eq(workspaces.id, guestId))
            )[0]?.updatedAt.toUTCString()}
          </p>
          <p>
            Requests today ·{" "}
            {(
              await db
                .select({ total: sum(usage.count) })
                .from(usage)
                .where(like(usage.id, day() + ":ai:%"))
            )[0].total ?? 0}
          </p>
        </section>
      )}
    </>
  );
}
