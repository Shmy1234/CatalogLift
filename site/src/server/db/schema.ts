import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
} from "drizzle-orm/pg-core";
const id = () => text().primaryKey();
const dates = () => ({
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});
export const user = pgTable("users", {
  id: id(),
  name: text().notNull(),
  email: text().unique().notNull(),
  emailVerified: boolean().notNull(),
  image: text(),
  ...dates(),
});
const owner = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
export const session = pgTable("sessions", {
  id: id(),
  userId: owner(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().unique().notNull(),
  ipAddress: text(),
  userAgent: text(),
  ...dates(),
});
export const account = pgTable("accounts", {
  id: id(),
  userId: owner(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  ...dates(),
});
export const verification = pgTable("verifications", {
  id: id(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  ...dates(),
});
export const workspaces = pgTable("workspaces", {
  id: owner().primaryKey(),
  ...dates(),
});
export const runs = pgTable("runs", { id: id(), data: jsonb().notNull() });
export const entries = pgTable("entries", {
  id: id(),
  workspace: owner(),
  name: text().notNull(),
  parent: text(),
  run: text().references(() => runs.id),
  starred: boolean().default(false).notNull(),
  ...dates(),
});
export type Entry = typeof entries.$inferSelect;
export const usage = pgTable("usage", { id: id(), count: integer().notNull() });
