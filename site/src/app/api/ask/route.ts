import { current } from "@/server/auth";
import { dataset } from "@/server/runs";
import { challenge, rate, consume, day } from "@/server/db";
import { guestId, limit } from "@/model";
import { answer } from "@/server/ai";
export async function POST(req: Request) {
  const u = await current();
  const fail = (s: string, status = 400) => new Response(s, { status });
  if (!u) return fail("Sign in to continue.", 401);
  if (
    req.headers.get("origin") !==
      new URL(process.env.BETTER_AUTH_URL || req.url).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return fail("Reopen the workspace and retry.", 403);
  if (!(await rate(req.headers, "questions", 30)))
    return fail("Please try again in a minute.", 429);
  const body = await req.json().catch(() => null);
  if (
    typeof body?.question !== "string" ||
    !body.question.trim() ||
    body.question.length > 600
  )
    return fail("Enter a short listing or ranking question.");
  const guest = u.id === guestId;
  if (guest && !(await challenge(body.proof)))
    return fail("Complete the check and retry.");
  const { catalog, grid } = await dataset();
  const item = catalog.items.find((i) => i.id === body.sku),
    run = grid.find((r) => r.id === body.run);
  if (!item || !run) return fail("Choose a recorded product and run.");
  if (
    !(await consume(
      day() + ":ai:" + u.id,
      limit(guest, process.env.GUEST_DAILY_AI_LIMIT),
    ))
  )
    return fail(
      "Daily limit reached. Browse Search or try again tomorrow at midnight UTC.",
      429,
    );
  return new Response(answer(item, run, body.question), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
