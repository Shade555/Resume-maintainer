import crypto from "node:crypto";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";
import type { AIProviderMode, ByokProvider } from "@/lib/schema/resume";

export interface ResolvedAIRequestConfig {
  mode: AIProviderMode;
  provider: ByokProvider | "ollama" | "custom-local";
  model: string;
  apiKey?: string;
  baseURL?: string;
}

export interface LanguageModelResolution {
  model: LanguageModel | null;
  label: string;
  mode: AIProviderMode;
  reasonIfUnavailable?: string;
}

const DEFAULT_HOSTED_MODELS: Record<string, string> = {
  google: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  openrouter: "google/gemini-2.0-flash-001",
  groq: "llama-3.3-70b-versatile",
};

export const BYOK_DEFAULT_MODELS: Record<ByokProvider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-latest",
  google: "gemini-2.5-flash",
  groq: "llama-3.3-70b-versatile",
  openrouter: "google/gemini-2.0-flash-001",
};

/**
 * Extracts 3-mode AI configuration from request headers (Ephemeral BYOK / Local)
 * or falls back to the hosted default tier.
 */
export function parseAIConfigFromHeaders(
  headers: Headers,
  bodyOverride?: Partial<ResolvedAIRequestConfig>
): ResolvedAIRequestConfig {
  const modeHeader = (bodyOverride?.mode ?? headers.get("x-ai-mode") ?? "hosted") as AIProviderMode;
  const providerHeader = bodyOverride?.provider ?? headers.get("x-ai-provider") ?? undefined;
  const modelHeader = bodyOverride?.model ?? headers.get("x-ai-model") ?? undefined;
  const apiKeyHeader = bodyOverride?.apiKey ?? headers.get("x-ai-api-key") ?? undefined;
  const baseUrlHeader = bodyOverride?.baseURL ?? headers.get("x-ai-base-url") ?? undefined;

  if (modeHeader === "byok") {
    const provider = (providerHeader as ByokProvider) || "openai";
    return {
      mode: "byok",
      provider,
      model: modelHeader?.trim() || BYOK_DEFAULT_MODELS[provider],
      apiKey: apiKeyHeader?.trim(),
    };
  }

  if (modeHeader === "local") {
    return {
      mode: "local",
      provider: "ollama",
      model: modelHeader?.trim() || "llama3.2",
      baseURL: baseUrlHeader?.trim() || "http://localhost:11434/v1",
      apiKey: apiKeyHeader?.trim() || "ollama",
    };
  }

  const hostedProvider =
    (process.env.DEFAULT_AI_PROVIDER as ByokProvider | undefined) || "google";
  return {
    mode: "hosted",
    provider: hostedProvider,
    model:
      process.env.DEFAULT_AI_MODEL ||
      DEFAULT_HOSTED_MODELS[hostedProvider] ||
      "gemini-2.5-flash",
    apiKey: process.env.DEFAULT_AI_API_KEY?.trim() || undefined,
  };
}

/**
 * Unified 3-Mode Vercel AI SDK factory:
 * 1. hosted — Uses server DEFAULT_AI_API_KEY
 * 2. byok   — Uses ephemeral request key for OpenAI / Anthropic / Google / Groq / OpenRouter
 * 3. local  — Uses OpenAI-compatible baseURL (Ollama, LM Studio, vLLM)
 */
export function getLanguageModel(config: ResolvedAIRequestConfig): LanguageModelResolution {
  if (config.mode === "local") {
    const baseURL = (config.baseURL || "http://localhost:11434/v1").replace(/\/+$/, "");
    const compat = createOpenAICompatible({
      name: "local-llm",
      baseURL,
      apiKey: config.apiKey || "ollama",
      supportsStructuredOutputs: false,
    });
    return {
      model: compat(config.model || "llama3.2"),
      label: `Local (${config.model || "llama3.2"} @ ${baseURL})`,
      mode: "local",
    };
  }

  const apiKey = config.apiKey;
  if (!apiKey) {
    return {
      model: null,
      label:
        config.mode === "hosted"
          ? "Deterministic Engine (DEFAULT_AI_API_KEY not set)"
          : "Missing BYOK API Key",
      mode: config.mode,
      reasonIfUnavailable:
        config.mode === "hosted"
          ? "DEFAULT_AI_API_KEY is not configured; using deterministic GitHub synthesis."
          : "No BYOK API key was provided in request headers.",
    };
  }

  const provider = config.provider;
  const modelName =
    config.model ||
    (provider in BYOK_DEFAULT_MODELS
      ? BYOK_DEFAULT_MODELS[provider as ByokProvider]
      : "gpt-4o-mini");

  switch (provider) {
    case "openai": {
      const openai = createOpenAI({ apiKey });
      return { model: openai(modelName), label: `OpenAI (${modelName})`, mode: config.mode };
    }
    case "anthropic": {
      const anthropic = createAnthropic({ apiKey });
      return { model: anthropic(modelName), label: `Anthropic (${modelName})`, mode: config.mode };
    }
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey });
      return { model: google(modelName), label: `Google (${modelName})`, mode: config.mode };
    }
    case "groq": {
      const groq = createOpenAICompatible({
        name: "groq",
        baseURL: "https://api.groq.com/openai/v1",
        apiKey,
        supportsStructuredOutputs: false,
      });
      return { model: groq(modelName), label: `Groq (${modelName})`, mode: config.mode };
    }
    case "openrouter": {
      const openrouter = createOpenAICompatible({
        name: "openrouter",
        baseURL: "https://openrouter.ai/api/v1",
        apiKey,
        headers: {
          "HTTP-Referer": process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000",
          "X-Title": process.env.NEXT_PUBLIC_APP_NAME || "CommitCV",
        },
        supportsStructuredOutputs: true,
      });
      return { model: openrouter(modelName), label: `OpenRouter (${modelName})`, mode: config.mode };
    }
    default: {
      const openai = createOpenAI({ apiKey });
      return { model: openai(modelName), label: `OpenAI (${modelName})`, mode: config.mode };
    }
  }
}

/**
 * AES-256-GCM encryption helpers for users who explicitly opt into storing
 * a BYOK key for scheduled cloud auto-sync. Never called for ephemeral mode.
 */
const EPHEMERAL_FALLBACK_ENC_SECRET = crypto.randomBytes(32).toString("hex");

function getAesKey(): Buffer {
  const configured = process.env.ENCRYPTION_SECRET?.trim();
  const secret =
    configured && !configured.includes("replace-with-")
      ? configured
      : process.env.NODE_ENV === "production"
        ? EPHEMERAL_FALLBACK_ENC_SECRET
        : "commitcv-dev-only-secret-change-in-prod";
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecretAtRest(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptSecretAtRest(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted secret format");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getAesKey(),
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Lightweight in-memory + sliding-window rate limiter for the hosted free tier.
 */
const hostedRateWindow = new Map<string, { count: number; resetAt: number }>();

export function checkHostedRateLimit(
  identifier: string,
  limit = 10,
  windowMs = 24 * 60 * 60 * 1000
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const current = hostedRateWindow.get(identifier);
  if (!current || current.resetAt <= now) {
    const next = { count: 1, resetAt: now + windowMs };
    hostedRateWindow.set(identifier, next);
    return { allowed: true, remaining: limit - 1, resetAt: next.resetAt };
  }
  if (current.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: current.resetAt };
  }
  current.count += 1;
  return { allowed: true, remaining: limit - current.count, resetAt: current.resetAt };
}

export function enforceHostedRateLimit(
  req: Request,
  config: ResolvedAIRequestConfig,
  bucket = "ai",
  limit = 10
): { allowed: true; remaining?: number } | { allowed: false; retryAfterSec: number } {
  if (config.mode !== "hosted") {
    return { allowed: true };
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local";
  const result = checkHostedRateLimit(`${bucket}:${ip}`, limit);
  if (!result.allowed) {
    const retryAfterSec = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, remaining: result.remaining };
}

/**
 * Redacts API keys or OAuth bearer tokens from upstream error messages before returning HTTP JSON.
 */
export function sanitizeErrorMessage(err: unknown, fallback = "Request failed"): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : fallback;
  return raw
    .replace(/\b(sk-[a-zA-Z0-9_-]{12,}|gsk_[a-zA-Z0-9_-]{12,}|AIza[a-zA-Z0-9_-]{16,}|gh[pousr]_[a-zA-Z0-9]{16,}|ya29\.[a-zA-Z0-9._-]{16,})\b/g, "[REDACTED_KEY]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{12,}/gi, "$1[REDACTED]");
}

/**
 * Validates user-supplied OpenAI-compatible baseURLs to block SSRF against cloud metadata services.
 */
export function validateLocalModelBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid Base URL format. Use e.g. http://localhost:11434/v1");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// or https:// URLs are allowed for local AI endpoints.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "169.254.169.254" ||
    host.startsWith("169.254.") ||
    host === "100.100.100.200" ||
    host === "metadata.google.internal" ||
    host.endsWith(".internal") ||
    host.startsWith("fe80:")
  ) {
    throw new Error("Blocked disallowed metadata/link-local host.");
  }
  return rawUrl.replace(/\/+$/, "");
}
