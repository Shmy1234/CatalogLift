"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rate, digest } from "../db";
import { auth } from ".";
import { guestId } from "../../model";
export async function demo(destination: string) {
  if (!(await rate(await headers(), "demo", 40))) redirect("/sign-in?slow=1");
  await auth.api.signInEmail({
    body: { email: "demo@cataloglift.invalid", password: digest(guestId) },
  });
  redirect(/^\/app(\/[a-z-]+)*$/.test(destination) ? destination : "/app");
}
