import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { resumes, users } from "./schema";
import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import type { Resume } from "@/lib/schema/resume";

export interface StoredResumeRecord {
  username: string;
  slug: string;
  title: string;
  data: Resume;
  pdfBase64?: string | null;
  isPublished: boolean;
  updatedAt: string;
}

export interface StoredUserRecord {
  githubUsername: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  ingestToken: string;
  autoSyncEnabled: boolean;
  byokProvider?: string | null;
  byokApiKeyEnc?: string | null;
}

interface LocalFileStore {
  users: Record<string, StoredUserRecord>;
  resumes: Record<string, StoredResumeRecord>;
}

const DATA_FILE = path.join(process.cwd(), ".data", "store.json");

let pgDb: ReturnType<typeof drizzle> | null = null;
let initPromise: Promise<void> | null = null;

async function getPgDb() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!pgDb) {
    const client = postgres(url, { max: 5, idle_timeout: 20 });
    pgDb = drizzle(client);
  }
  if (!initPromise) {
    initPromise = (async () => {
      await pgDb!.execute(`
        CREATE TABLE IF NOT EXISTS users (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          github_username text NOT NULL UNIQUE,
          display_name text,
          avatar_url text,
          github_access_token_enc text,
          byok_provider text,
          byok_api_key_enc text,
          auto_sync_enabled boolean NOT NULL DEFAULT false,
          ingest_token text NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS resumes (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          username text NOT NULL,
          slug text NOT NULL DEFAULT 'master',
          title text NOT NULL DEFAULT 'Master Resume',
          data jsonb NOT NULL,
          pdf_base64 text,
          is_published boolean NOT NULL DEFAULT true,
          updated_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS resumes_username_slug_idx ON resumes (username, slug);
      `);
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return pgDb;
}

async function readLocalStore(): Promise<LocalFileStore> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(raw) as LocalFileStore;
  } catch {
    return {
      users: {},
      resumes: {
        "ada-lovelace::master": {
          username: "ada-lovelace",
          slug: "master",
          title: "Master Resume",
          data: DEFAULT_RESUME,
          pdfBase64: null,
          isPublished: true,
          updatedAt: new Date().toISOString(),
        },
      },
    };
  }
}

async function writeLocalStore(store: LocalFileStore): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

function resumeKey(username: string, slug: string): string {
  return `${username.toLowerCase()}::${slug.toLowerCase()}`;
}

export async function upsertUserProfile(input: {
  githubUsername: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}): Promise<StoredUserRecord> {
  const username = input.githubUsername.toLowerCase();
  const db = await getPgDb();

  if (db) {
    const existing = await db.select().from(users).where(eq(users.githubUsername, username)).limit(1);
    if (existing[0]) {
      const [updated] = await db
        .update(users)
        .set({
          displayName: input.displayName ?? existing[0].displayName,
          avatarUrl: input.avatarUrl ?? existing[0].avatarUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.githubUsername, username))
        .returning();
      return {
        githubUsername: updated!.githubUsername,
        displayName: updated!.displayName,
        avatarUrl: updated!.avatarUrl,
        ingestToken: updated!.ingestToken,
        autoSyncEnabled: updated!.autoSyncEnabled,
        byokProvider: updated!.byokProvider,
        byokApiKeyEnc: updated!.byokApiKeyEnc,
      };
    }
    const ingestToken = `ccv_${crypto.randomBytes(20).toString("hex")}`;
    const [created] = await db
      .insert(users)
      .values({
        githubUsername: username,
        displayName: input.displayName ?? null,
        avatarUrl: input.avatarUrl ?? null,
        ingestToken,
        autoSyncEnabled: false,
      })
      .returning();
    return {
      githubUsername: created!.githubUsername,
      displayName: created!.displayName,
      avatarUrl: created!.avatarUrl,
      ingestToken: created!.ingestToken,
      autoSyncEnabled: created!.autoSyncEnabled,
    };
  }

  const store = await readLocalStore();
  const prev = store.users[username];
  const record: StoredUserRecord = prev
    ? {
        ...prev,
        displayName: input.displayName ?? prev.displayName,
        avatarUrl: input.avatarUrl ?? prev.avatarUrl,
      }
    : {
        githubUsername: username,
        displayName: input.displayName ?? null,
        avatarUrl: input.avatarUrl ?? null,
        ingestToken: `ccv_${crypto.randomBytes(20).toString("hex")}`,
        autoSyncEnabled: false,
      };
  store.users[username] = record;
  await writeLocalStore(store);
  return record;
}

export async function getUserByIngestToken(token: string): Promise<StoredUserRecord | null> {
  const db = await getPgDb();
  if (db) {
    const found = await db.select().from(users).where(eq(users.ingestToken, token)).limit(1);
    if (!found[0]) return null;
    return {
      githubUsername: found[0].githubUsername,
      displayName: found[0].displayName,
      avatarUrl: found[0].avatarUrl,
      ingestToken: found[0].ingestToken,
      autoSyncEnabled: found[0].autoSyncEnabled,
      byokProvider: found[0].byokProvider,
      byokApiKeyEnc: found[0].byokApiKeyEnc,
    };
  }
  const store = await readLocalStore();
  return Object.values(store.users).find((u) => u.ingestToken === token) ?? null;
}

export async function saveUserByokSyncConfig(input: {
  githubUsername: string;
  autoSyncEnabled: boolean;
  byokProvider?: string | null;
  byokApiKeyEnc?: string | null;
}): Promise<void> {
  const username = input.githubUsername.toLowerCase();
  const db = await getPgDb();
  if (db) {
    await db
      .update(users)
      .set({
        autoSyncEnabled: input.autoSyncEnabled,
        byokProvider: input.byokProvider ?? null,
        byokApiKeyEnc: input.byokApiKeyEnc ?? null,
        updatedAt: new Date(),
      })
      .where(eq(users.githubUsername, username));
    return;
  }
  const store = await readLocalStore();
  const user = store.users[username];
  if (user) {
    user.autoSyncEnabled = input.autoSyncEnabled;
    user.byokProvider = input.byokProvider ?? null;
    user.byokApiKeyEnc = input.byokApiKeyEnc ?? null;
    await writeLocalStore(store);
  }
}

export async function saveResumeRecord(input: {
  username: string;
  slug?: string;
  title?: string;
  data: Resume;
  pdfBase64?: string | null;
  isPublished?: boolean;
}): Promise<StoredResumeRecord> {
  const username = input.username.toLowerCase();
  const slug = (input.slug || "master").toLowerCase();
  const title = input.title || (slug === "master" ? "Master Resume" : slug);
  const isPublished = input.isPublished ?? true;

  const db = await getPgDb();
  if (db) {
    const existing = await db
      .select()
      .from(resumes)
      .where(and(eq(resumes.username, username), eq(resumes.slug, slug)))
      .limit(1);

    if (existing[0]) {
      const [updated] = await db
        .update(resumes)
        .set({
          title,
          data: input.data,
          pdfBase64: input.pdfBase64 !== undefined ? input.pdfBase64 : existing[0].pdfBase64,
          isPublished,
          updatedAt: new Date(),
        })
        .where(eq(resumes.id, existing[0].id))
        .returning();
      return {
        username: updated!.username,
        slug: updated!.slug,
        title: updated!.title,
        data: updated!.data,
        pdfBase64: updated!.pdfBase64,
        isPublished: updated!.isPublished,
        updatedAt: updated!.updatedAt.toISOString(),
      };
    }

    const [created] = await db
      .insert(resumes)
      .values({
        username,
        slug,
        title,
        data: input.data,
        pdfBase64: input.pdfBase64 ?? null,
        isPublished,
      })
      .returning();
    return {
      username: created!.username,
      slug: created!.slug,
      title: created!.title,
      data: created!.data,
      pdfBase64: created!.pdfBase64,
      isPublished: created!.isPublished,
      updatedAt: created!.updatedAt.toISOString(),
    };
  }

  const store = await readLocalStore();
  const key = resumeKey(username, slug);
  const prev = store.resumes[key];
  const record: StoredResumeRecord = {
    username,
    slug,
    title,
    data: input.data,
    pdfBase64: input.pdfBase64 !== undefined ? input.pdfBase64 : (prev?.pdfBase64 ?? null),
    isPublished,
    updatedAt: new Date().toISOString(),
  };
  store.resumes[key] = record;
  await writeLocalStore(store);
  return record;
}

export async function getResumeRecord(
  username: string,
  slug = "master"
): Promise<StoredResumeRecord | null> {
  const uname = username.toLowerCase();
  const s = slug.toLowerCase();

  const db = await getPgDb();
  if (db) {
    const found = await db
      .select()
      .from(resumes)
      .where(and(eq(resumes.username, uname), eq(resumes.slug, s)))
      .limit(1);
    if (!found[0]) return null;
    return {
      username: found[0].username,
      slug: found[0].slug,
      title: found[0].title,
      data: found[0].data,
      pdfBase64: found[0].pdfBase64,
      isPublished: found[0].isPublished,
      updatedAt: found[0].updatedAt.toISOString(),
    };
  }

  const store = await readLocalStore();
  return store.resumes[resumeKey(uname, s)] ?? null;
}

export async function listUserResumeVariants(username: string): Promise<StoredResumeRecord[]> {
  const uname = username.toLowerCase();
  const db = await getPgDb();
  if (db) {
    const rows = await db.select().from(resumes).where(eq(resumes.username, uname));
    return rows.map((r) => ({
      username: r.username,
      slug: r.slug,
      title: r.title,
      data: r.data,
      pdfBase64: r.pdfBase64,
      isPublished: r.isPublished,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  const store = await readLocalStore();
  return Object.values(store.resumes).filter((r) => r.username === uname);
}
