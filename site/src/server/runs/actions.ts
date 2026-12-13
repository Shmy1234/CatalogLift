"use server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "../auth";
import { db } from "../db";
import { entries } from "../db/schema";
import { dataset, library } from ".";
import { canMove, guestId } from "../../model";
export async function change(
  action: "folder" | "save" | "move" | "rename" | "star",
  id: string,
  value: string | null,
) {
  const user = await requireUser();
  if (user.id === guestId) throw Error("Read only");
  const workspace = user.id;
  const list = await library(workspace);
  const entry = list.find((e) => e.id === id);
  const folders = list.filter((e) => !e.run);
  const name = value?.trim().slice(0, 90);
  if (
    action === "folder" &&
    name &&
    (!id || folders.some((f) => f.id === id))
  ) {
    await db
      .insert(entries)
      .values({ workspace, id: crypto.randomUUID(), name, parent: id || null });
  } else if (action === "save") {
    const run = (await dataset()).grid.find((r) => r.id === id);
    if (!run) throw Error("Unknown run");
    await db
      .insert(entries)
      .values({
        workspace,
        id: crypto.randomUUID(),
        name: name || run.query,
        run: id,
      });
  } else if (entry) {
    const where = and(eq(entries.id, id), eq(entries.workspace, workspace));
    if (action === "move" && canMove(folders, id, value)) {
      await db.execute(sql`select move_entry(${workspace},${id},${value})`);
    } else if (action === "rename" && name)
      await db
        .update(entries)
        .set({ name, updatedAt: new Date() })
        .where(where);
    else if (action === "star")
      await db
        .update(entries)
        .set({ starred: !entry.starred, updatedAt: new Date() })
        .where(where);
    else throw Error("Invalid change");
  } else throw Error("Invalid entry");
  revalidatePath("/app", "layout");
}
