import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import * as schema from "../db/schema";
const env = process.env;
export const providers = {
  ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
    ? {
        github: {
          clientId: env.GITHUB_CLIENT_ID,
          clientSecret: env.GITHUB_CLIENT_SECRET,
        },
      }
    : {}),
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }
    : {}),
};
export const siteKey = env.TURNSTILE_SECRET_KEY
  ? env.TURNSTILE_SITE_KEY
  : undefined;
export const auth = betterAuth({
  appName: "CatalogLift",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  socialProviders: providers,
  plugins: [nextCookies()],
  rateLimit: { enabled: false },
});
export async function current() {
  return (await auth.api.getSession({ headers: await headers() }))?.user;
}
export async function requireUser() {
  const u = await current();
  if (!u) redirect("/sign-in");
  return u;
}
