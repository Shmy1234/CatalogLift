import { Ask } from "@/components/ai";
import { options } from "@/server/ai/options";
import { requireUser } from "@/server/auth";
export default async function Page() {
  return (
    <>
      <h1>Ask AI</h1>
      <Ask {...await options((await requireUser()).id)} />
    </>
  );
}
