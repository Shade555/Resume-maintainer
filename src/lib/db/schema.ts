import { boolean, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Resume } from "@/lib/schema/resume";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  githubUsername: text("github_username").notNull().unique(),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  githubAccessTokenEnc: text("github_access_token_enc"),
  byokProvider: text("byok_provider"),
  byokApiKeyEnc: text("byok_api_key_enc"),
  autoSyncEnabled: boolean("auto_sync_enabled").default(false).notNull(),
  ingestToken: text("ingest_token").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const resumes = pgTable("resumes", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: text("username").notNull(),
  slug: text("slug").notNull().default("master"),
  title: text("title").notNull().default("Master Resume"),
  data: jsonb("data").$type<Resume>().notNull(),
  pdfBase64: text("pdf_base64"),
  isPublished: boolean("is_published").default(true).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
