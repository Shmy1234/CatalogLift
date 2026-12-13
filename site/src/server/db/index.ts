import { drizzle as local } from "drizzle-orm/postgres-js";
import { drizzle as neon } from "drizzle-orm/neon-http";
import postgres from "postgres";
import { sql, eq } from "drizzle-orm";
import { usage } from "./schema";
import { createHmac } from "node:crypto";
const url = process.env.DATABASE_URL!;
export const db = /@(?:localhost|127\.0\.0\.1)(:|\/)/.test(url)
  ? local(postgres(url, { max: 3, idle_timeout: 5 }))
  : neon(url);
export function digest(value: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update(value)
    .digest("hex");
}
export function day() {
  return new Date().toISOString().slice(0, 10);
}
export async function consume(id: string, max: number) {
  return !!(
    await db
      .insert(usage)
      .values({ id, count: 1 })
      .onConflictDoUpdate({
        target: usage.id,
        set: { count: sql`usage.count+1` },
        setWhere: sql`usage.count < ${max}`,
      })
      .returning()
  )[0];
}
export async function used(user: string) {
  return (
    (
      await db
        .select()
        .from(usage)
        .where(eq(usage.id, day() + ":ai:" + user))
    )[0]?.count ?? 0
  );
}
export function rate(headers: Headers, action: string, max: number) {
  const ip =
    (process.env.VERCEL && headers.get("x-vercel-forwarded-for")) || "local";
  return consume(
    day() +
      ":" +
      action +
      ":" +
      digest(ip) +
      ":" +
      Math.floor(Date.now() / 60000),
    max,
  );
}
export async function challenge(token: unknown) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.TURNSTILE_SITE_KEY) return true;
  if (typeof token !== "string" || !token) return false;
  const result = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body: new URLSearchParams({ secret, response: token }) },
  );
  return (await result.json()).success === true;
}
