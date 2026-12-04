import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId"),
  title: varchar("title", { length: 180 }).notNull(),
  type: mysqlEnum("type", ["Recap", "Subtitle", "Voice-over", "Short", "Story"]).notNull().default("Recap"),
  status: mysqlEnum("status", ["Ready", "Processing", "Draft", "Exported"]).notNull().default("Draft"),
  sourceFileName: varchar("sourceFileName", { length: 255 }),
  sourceStorageKey: varchar("sourceStorageKey", { length: 512 }),
  prompt: text("prompt"),
  transcript: text("transcript"),
  script: text("script"),
  voiceStorageKey: varchar("voiceStorageKey", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;
