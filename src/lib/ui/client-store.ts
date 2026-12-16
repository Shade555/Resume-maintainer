"use client";

import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import { ResumeSchema, type AIProviderClientConfig, type Resume } from "@/lib/schema/resume";
import {
  computeResumeHash,
  type ResumeSnapshot,
  type SnapshotTrigger,
  summarizeResumeStats,
} from "@/lib/schema/version-history";

const DRAFT_KEY = "commitcv_resume_draft";
const HISTORY_KEY = "commitcv_resume_history";
const TARGET_JD_KEY = "commitcv_target_jd";
const AI_CONFIG_KEY = "commitcv_ai_config";
const EPHEMERAL_KEY_STORAGE = "commitcv_ai_ephemeral_key";
const MAX_HISTORY_SNAPSHOTS = 30;

export interface ClientAISettings extends AIProviderClientConfig {
  apiKey?: string;
}

export function loadDraftResume(): Resume {
  if (typeof window === "undefined") return DEFAULT_RESUME;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return DEFAULT_RESUME;
    return JSON.parse(raw) as Resume;
  } catch {
    return DEFAULT_RESUME;
  }
}

/**
 * Returns true if the browser already stores real user resume info (distinct from the Ada Lovelace demo
 * and non-empty after any draft clear). Drives the homepage Demo Switch default ON/OFF state.
 */
export function hasSavedUserResume(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return false;
    const draft = JSON.parse(raw) as Resume;
    const hasContent = Boolean(
      draft.basics?.name?.trim() ||
        draft.basics?.email?.trim() ||
        draft.basics?.github?.trim() ||
        draft.work?.length ||
        draft.projects?.length ||
        draft.education?.length
    );
    if (!hasContent) return false;
    return computeResumeHash(draft) !== computeResumeHash(DEFAULT_RESUME);
  } catch {
    return false;
  }
}

export function saveDraftResume(resume: Resume): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(resume));
  } catch {
    // ignore quota issues
  }
}

export function loadResumeHistory(): ResumeSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ResumeSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function commitResumeSnapshot(
  resume: Resume,
  { trigger, message }: { trigger: SnapshotTrigger; message: string }
): ResumeSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const existing = loadResumeHistory();
    const hash = computeResumeHash(resume);
    // Avoid duplicate consecutive identical commits unless user explicitly wrote a manual commit message
    if (trigger !== "manual" && existing[0]?.hash === hash) {
      return existing;
    }
    const snapshot: ResumeSnapshot = {
      id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hash,
      createdAt: new Date().toISOString(),
      trigger,
      message: message.trim() || "Resume checkpoint",
      summaryStats: summarizeResumeStats(resume),
      resume: structuredClone(resume),
    };
    const next = [snapshot, ...existing].slice(0, MAX_HISTORY_SNAPSHOTS);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("commitcv:history-updated"));
    return next;
  } catch {
    return loadResumeHistory();
  }
}

export function deleteResumeSnapshot(snapshotId: string): ResumeSnapshot[] {
  if (typeof window === "undefined") return [];
  const next = loadResumeHistory().filter((s) => s.id !== snapshotId);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("commitcv:history-updated"));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function loadInitialJobDescription(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(TARGET_JD_KEY) || "";
  } catch {
    return "";
  }
}

export function saveInitialJobDescription(jd: string): void {
  if (typeof window === "undefined") return;
  try {
    if (jd.trim()) {
      window.localStorage.setItem(TARGET_JD_KEY, jd);
    } else {
      window.localStorage.removeItem(TARGET_JD_KEY);
    }
  } catch {
    // ignore quota errors
  }
}

export function loadClientAISettings(): ClientAISettings {
  if (typeof window === "undefined") {
    return { mode: "hosted", ephemeral: true };
  }
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as AIProviderClientConfig)
      : { mode: "hosted" as const, ephemeral: true };
    const apiKey = window.localStorage.getItem(EPHEMERAL_KEY_STORAGE) || "";
    return { ...parsed, apiKey };
  } catch {
    return { mode: "hosted", ephemeral: true };
  }
}

export function saveClientAISettings(settings: ClientAISettings): void {
  if (typeof window === "undefined") return;
  const { apiKey, ...rest } = settings;
  window.localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(rest));
  if (apiKey !== undefined) {
    if (apiKey.trim()) {
      window.localStorage.setItem(EPHEMERAL_KEY_STORAGE, apiKey.trim());
    } else {
      window.localStorage.removeItem(EPHEMERAL_KEY_STORAGE);
    }
  }
}

export function buildAIHeaders(settings?: ClientAISettings): Record<string, string> {
  const cfg = settings ?? loadClientAISettings();
  const headers: Record<string, string> = {
    "x-ai-mode": cfg.mode,
  };
  if (cfg.provider) headers["x-ai-provider"] = cfg.provider;
  if (cfg.model) headers["x-ai-model"] = cfg.model;
  if (cfg.baseURL) headers["x-ai-base-url"] = cfg.baseURL;
  if (cfg.mode === "byok" && cfg.apiKey) headers["x-ai-api-key"] = cfg.apiKey;
  return headers;
}

const VALID_TRIGGERS: ReadonlySet<string> = new Set([
  "manual",
  "github-sync",
  "linkedin-import",
  "tailor-jd",
  "auto-fit",
  "persona",
  "restore",
]);

function parseCloudSnapshotTitle(rawTitle?: string): {
  trigger: SnapshotTrigger;
  message: string;
} {
  if (!rawTitle) return { trigger: "manual", message: "Cloud snapshot" };
  const idx = rawTitle.indexOf(":");
  if (idx > 0) {
    const prefix = rawTitle.slice(0, idx).trim();
    if (VALID_TRIGGERS.has(prefix)) {
      return {
        trigger: prefix as SnapshotTrigger,
        message: rawTitle.slice(idx + 1).trim() || "Cloud snapshot",
      };
    }
  }
  return { trigger: "manual", message: rawTitle.trim() };
}

/**
 * Syncs a private non-published working backup (and optional snapshot entry) to Postgres/store
 * when the visitor has an active session. Never alters public `master` publish status.
 */
export async function syncSnapshotToCloud(
  resume: Resume,
  opts?: { snapshot?: ResumeSnapshot; authenticated?: boolean }
): Promise<{ synced: boolean }> {
  if (typeof window === "undefined") return { synced: false };
  try {
    let isAuthenticated = opts?.authenticated;
    if (isAuthenticated === undefined) {
      const sessRes = await fetch("/api/auth/session");
      if (!sessRes.ok) return { synced: false };
      const sessJson = (await sessRes.json()) as { authenticated?: boolean };
      isAuthenticated = Boolean(sessJson.authenticated);
    }
    if (!isAuthenticated) return { synced: false };

    const postRecord = async (slug: string, title: string) => {
      const res = await fetch("/api/resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          title: title.slice(0, 120),
          resume,
          isPublished: false,
        }),
      });
      return res.ok;
    };

    const draftOk = await postRecord("studio-draft", "Studio Working Backup");
    if (opts?.snapshot) {
      await postRecord(
        `snap-${opts.snapshot.hash}`,
        `${opts.snapshot.trigger}: ${opts.snapshot.message}`
      );
    }
    return { synced: draftOk };
  } catch {
    return { synced: false };
  }
}

/**
 * Saves draft locally, appends a deduplicated commit snapshot to browser history,
 * and triggers private cloud DB backup if authenticated.
 */
export function commitAndSyncResume(
  resume: Resume,
  {
    trigger,
    message,
    authenticated,
  }: { trigger: SnapshotTrigger; message: string; authenticated?: boolean }
): { history: ResumeSnapshot[]; syncPromise: Promise<{ synced: boolean }> } {
  saveDraftResume(resume);
  const history = commitResumeSnapshot(resume, { trigger, message });
  const syncPromise = syncSnapshotToCloud(resume, {
    snapshot: history[0],
    authenticated,
  });
  return { history, syncPromise };
}

/**
 * Hydrates working draft (only when requested) and cloud snapshot history entries for an authenticated user.
 */
export async function restoreHistoryFromCloud(
  username: string,
  opts?: { hydrateDraftIfEmpty?: boolean }
): Promise<{ draft: Resume | null; history: ResumeSnapshot[]; snapshotsRestored: number }> {
  const localHistory = loadResumeHistory();
  if (typeof window === "undefined" || !username.trim()) {
    return { draft: null, history: localHistory, snapshotsRestored: 0 };
  }
  try {
    const res = await fetch(`/api/resumes?username=${encodeURIComponent(username)}`);
    if (!res.ok) return { draft: null, history: localHistory, snapshotsRestored: 0 };

    const json = (await res.json()) as {
      variants?: Array<{
        slug: string;
        title?: string;
        data: unknown;
        updatedAt: string;
      }>;
    };
    const variants = Array.isArray(json.variants) ? json.variants : [];

    let draft: Resume | null = null;
    if (opts?.hydrateDraftIfEmpty) {
      const preferred =
        variants.find((v) => v.slug === "studio-draft") ??
        variants.find((v) => v.slug === "master");
      if (preferred) {
        const parsed = ResumeSchema.safeParse(preferred.data);
        if (parsed.success) {
          draft = parsed.data;
          saveDraftResume(draft);
        }
      }
    }

    const existingIds = new Set(localHistory.map((s) => `${s.hash}:${s.trigger}`));
    const cloudSnaps: ResumeSnapshot[] = [];
    for (const v of variants) {
      if (!v.slug.startsWith("snap-")) continue;
      const parsed = ResumeSchema.safeParse(v.data);
      if (!parsed.success) continue;
      const { trigger, message } = parseCloudSnapshotTitle(v.title);
      const hash = computeResumeHash(parsed.data);
      if (existingIds.has(`${hash}:${trigger}`)) continue;
      existingIds.add(`${hash}:${trigger}`);
      cloudSnaps.push({
        id: `cloud-${v.slug}-${Date.parse(v.updatedAt) || Date.now()}`,
        hash,
        createdAt: v.updatedAt || new Date().toISOString(),
        trigger,
        message,
        summaryStats: summarizeResumeStats(parsed.data),
        resume: parsed.data,
      });
    }

    if (cloudSnaps.length === 0) {
      return { draft, history: localHistory, snapshotsRestored: 0 };
    }

    const mergedHistory = [...localHistory, ...cloudSnaps]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, MAX_HISTORY_SNAPSHOTS);
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(mergedHistory));
      window.dispatchEvent(new Event("commitcv:history-updated"));
    } catch {
      // ignore quota issues
    }
    return { draft, history: mergedHistory, snapshotsRestored: cloudSnaps.length };
  } catch {
    return { draft: null, history: localHistory, snapshotsRestored: 0 };
  }
}
