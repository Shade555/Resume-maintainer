"use client";

import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import type { AIProviderClientConfig, Resume } from "@/lib/schema/resume";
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
