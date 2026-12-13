import { notFound } from "next/navigation";
const pages = {
  privacy: [
    "Privacy",
    "We store your profile, sign-in sessions, library, usage totals and hashed network identifiers for rate limits. Your theme stays on this device. No analytics run here. When configured, Turnstile checks submissions and OpenAI processes copilot requests. Avoid putting personal data in questions.",
  ],
  terms: [
    "Terms",
    "Use the demo to inspect simulated search results. Keep your login private and respect request limits. Check listing drafts against your source records before publishing. These results do not measure shopper behavior.",
  ],
  ai: [
    "How the copilot works",
    "Ask AI sends your question, selected query and product row with rank evidence to OpenAI when enabled. Without a key it shows a local explanation or listing draft. All products are simulated. Verify suggestions against the linked source. Personal accounts have 20 requests per UTC day. The demo shares a daily allowance.",
  ],
};
export default async function Info({
  params,
}: {
  params: Promise<{ info: string }>;
}) {
  const { info } = await params;
  if (!Object.hasOwn(pages, info)) notFound();
  const [title, text] = pages[info as keyof typeof pages];
  return (
    <article className="prose">
      <h1>{title}</h1>
      <p>{text}</p>
      <a href="/">Back to CatalogLift</a>
    </article>
  );
}
