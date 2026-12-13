import { auth, current } from "@/server/auth";
import { challenge, rate } from "@/server/db";
import { guestId } from "@/model";
import { toNextJsHandler } from "better-auth/next-js";
const handler = toNextJsHandler(auth);
export const GET = handler.GET;
export async function POST(req: Request) {
  const action = new URL(req.url).pathname.slice("/api/auth/".length);
  const deny = (message: string) => Response.json({ message }, { status: 403 });
  if (
    ![
      "sign-in/email",
      "sign-up/email",
      "sign-in/social",
      "sign-out",
      "update-user",
      "link-social",
    ].includes(action)
  )
    return deny("Use a supported sign-in method.");
  if (action === "link-social" || action === "update-user") {
    const user = await current();
    if (!user || user.id === guestId)
      return deny("Sign in to your own account first.");
  }
  if (action.startsWith("sign-")) {
    if (!(await rate(req.headers, action, 25)))
      return deny("Please try again in a minute.");
    if (
      action === "sign-up/email" &&
      !(await challenge(req.headers.get("x-proof")))
    )
      return deny("Complete the check and try again.");
  }
  return handler.POST(req);
}
