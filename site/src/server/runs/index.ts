import { eq, sql, desc } from "drizzle-orm";
import { db, day } from "../db";
import { runs, entries, workspaces } from "../db/schema";
import { guestId, type Run, type Catalog } from "../../model";
export async function dataset() {
  const all = await db.select().from(runs).orderBy(runs.id);
  return {
    catalog: all.find((x) => x.id === "catalog")!.data as Catalog,
    grid: all.filter((x) => x.id !== "catalog").map((x) => x.data as Run),
  };
}
export async function init(id: string, reset = false) {
  await db.execute(sql`with w as (insert into workspaces(id) values (${id}) on conflict(id) do update set "updatedAt"=now() where ${reset} returning id),
 f as (insert into entries(id,workspace,name) select id||':start',id,'Getting started' from w on conflict(id) do update set name=excluded.name,starred=false returning workspace,id)
 insert into entries(id,workspace,name,parent,run) select f.workspace||':'||r.id,f.workspace,r.data->>'query',f.id,r.id from f cross join runs r where r.id!='catalog' and (${id === guestId} or r.id!='lamp') on conflict(id) do update set name=excluded.name,parent=excluded.parent,starred=false`);
}
export async function library(id: string) {
  if (!(await db.select().from(workspaces).where(eq(workspaces.id, id)))[0])
    await init(id);
  return db
    .select()
    .from(entries)
    .where(eq(entries.workspace, id))
    .orderBy(desc(entries.updatedAt));
}
export async function resetGuest() {
  await init(guestId, true);
  await db.execute(sql`delete from usage where left(id,10)<${day()}`);
  await db.execute(sql`delete from sessions where "expiresAt"<now()`);
}
