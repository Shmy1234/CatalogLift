import { readFileSync, readdirSync } from "node:fs";
import postgres from "postgres";
import { hashPassword } from "better-auth/crypto";
import { digest } from "../src/server/db";
import { resetGuest } from "../src/server/runs";
import { guestId } from "../src/model";
async function seed() {
  const sql = postgres(process.env.DATABASE_URL!, { onnotice: () => {} });
  try {
    await sql.unsafe(readFileSync("drizzle/0001.sql", "utf8"));
    await sql.begin(async (tx) => {
      for (const file of readdirSync("data/runs").filter((f) =>
        f.endsWith(".json"),
      )) {
        const body = readFileSync("data/runs/" + file, "utf8");
        await tx`insert into runs values (${file.slice(0, -5)},${tx.json(JSON.parse(body))}) on conflict(id) do update set data=excluded.data`;
      }
      await tx`insert into users(id,email,name,"emailVerified") values (${guestId},'demo@cataloglift.invalid','Guest',true) on conflict(id) do nothing`;
      await tx`insert into accounts(id,"userId","accountId","providerId",password) values (${guestId},${guestId},${guestId},'credential',${await hashPassword(digest(guestId))}) on conflict(id) do update set password=excluded.password`;
    });
    await resetGuest();
  } finally {
    await sql.end();
  }
}
seed().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
