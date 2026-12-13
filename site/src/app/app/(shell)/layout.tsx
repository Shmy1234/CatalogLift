import { Shell } from "@/components/shell";
import { requireUser } from "@/server/auth";
import { options } from "@/server/ai/options";
import { used } from "@/server/db";
import { limit, guestId } from "@/model";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const u = await requireUser(),
    guest = u.id === guestId;
  return (
    <Shell
      guest={guest}
      left={Math.max(
        0,
        limit(guest, process.env.GUEST_DAILY_AI_LIMIT) - (await used(u.id)),
      )}
      options={await options(u.id)}
    >
      {children}
    </Shell>
  );
}
