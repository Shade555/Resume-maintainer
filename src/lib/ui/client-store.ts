"use client";

import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import type { AIProviderClientConfig, Resume } from "@/lib/schema/resume";

const DRAFT_KEY = "commitcv_resume_draft";
const AI_CONFIG_KEY = "commitcv_ai_config";
const EPHEMERAL_KEY_STORAGE = "commitcv_ai_ephemeral_key";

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

export function saveDraftResume(resume: Resume): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(resume));
  } catch {
    // ignore quota issues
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
