import type { ByokProvider } from "@/lib/schema/resume";

export const DEFAULT_HOSTED_MODELS: Record<string, string> = {
  google: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  openrouter: "google/gemini-2.0-flash-001",
  groq: "llama-3.3-70b-versatile",
};

export interface RuntimeStatus {
  hostedAvailable: boolean;
  hostedProvider: ByokProvider;
  hostedModel: string | null;
  deployed: boolean;
  baseUrl: string;
  databaseConfigured: boolean;
  githubTokenConfigured: boolean;
  oauthEnabled: boolean;
  updatedAt: string;
}

function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

function isLocalHostname(urlOrHost: string): boolean {
  const lower = urlOrHost.trim().toLowerCase();
  return (
    lower.includes("localhost") ||
    lower.includes("127.0.0.1") ||
    lower.startsWith("0.0.0.0") ||
    lower.startsWith("[::1]")
  );
}

/**
 * Resolves the canonical public base URL across explicit config and platform-injected vars
 * (Vercel, Render, Railway) before falling back to localhost.
 */
export function resolveBaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const explicit = env.NEXT_PUBLIC_BASE_URL?.trim();
  if (explicit) return normalizeUrl(explicit);

  const vercelProd = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return normalizeUrl(`https://${vercelProd}`);

  const vercelUrl = env.VERCEL_URL?.trim();
  if (vercelUrl) return normalizeUrl(`https://${vercelUrl}`);

  const renderUrl = env.RENDER_EXTERNAL_URL?.trim();
  if (renderUrl) return normalizeUrl(renderUrl);

  const railwayDomain = env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (railwayDomain) return normalizeUrl(`https://${railwayDomain}`);

  return "http://localhost:3000";
}

/**
 * Returns non-secret runtime availability telemetry so UI and README badges
 * automatically adapt when deployed or when DEFAULT_AI_API_KEY is added.
 */
export function getRuntimeStatus(
  env: Record<string, string | undefined> = process.env,
  requestHost?: string | null
): RuntimeStatus {
  const hostedAvailable = Boolean(env.DEFAULT_AI_API_KEY?.trim());
  const rawProvider = env.DEFAULT_AI_PROVIDER?.trim() as ByokProvider | undefined;
  const hostedProvider: ByokProvider =
    rawProvider && rawProvider in DEFAULT_HOSTED_MODELS ? rawProvider : "google";
  const hostedModel = hostedAvailable
    ? env.DEFAULT_AI_MODEL?.trim() || DEFAULT_HOSTED_MODELS[hostedProvider] || "gemini-2.5-flash"
    : null;

  const baseUrl = resolveBaseUrl(env);
  const platformDeployed = Boolean(
    env.VERCEL ||
      env.VERCEL_URL ||
      env.VERCEL_PROJECT_PRODUCTION_URL ||
      env.RAILWAY_ENVIRONMENT ||
      env.RENDER ||
      env.FLY_APP_NAME
  );
  const nonLocalBase = !isLocalHostname(baseUrl);
  const nonLocalHost = Boolean(requestHost && !isLocalHostname(requestHost));

  return {
    hostedAvailable,
    hostedProvider,
    hostedModel,
    deployed: platformDeployed || nonLocalBase || nonLocalHost,
    baseUrl,
    databaseConfigured: Boolean(env.DATABASE_URL?.trim()),
    githubTokenConfigured: Boolean(env.GITHUB_TOKEN?.trim()),
    oauthEnabled: Boolean(env.GITHUB_CLIENT_ID?.trim() && env.GITHUB_CLIENT_SECRET?.trim()),
    updatedAt: new Date().toISOString(),
  };
}
