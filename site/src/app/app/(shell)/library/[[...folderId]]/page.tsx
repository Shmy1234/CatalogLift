import { requireUser } from "@/server/auth";
import { library, dataset } from "@/server/runs";
import { Library } from "@/components/library";
import { guestId } from "@/model";
import { notFound } from "next/navigation";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ folderId?: string[] }>;
  searchParams: Promise<{ copy?: string }>;
}) {
  const user = await requireUser(),
    entries = await library(user.id);
  const { folderId } = await params,
    { copy } = await searchParams;
  let parent: string | null = null;
  if (folderId?.[0]) {
    try {
      parent = decodeURIComponent(folderId[0]);
    } catch {
      notFound();
    }
  }
  if (
    folderId &&
    (folderId.length !== 1 || !entries.some((e) => e.id === parent && !e.run))
  )
    notFound();
  return (
    <Library
      entries={entries}
      guest={user.id === guestId}
      parent={parent}
      copy={
        copy && (await dataset()).grid.some((r) => r.id === copy)
          ? copy
          : undefined
      }
    />
  );
}
