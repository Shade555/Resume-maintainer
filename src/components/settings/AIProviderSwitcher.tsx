"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Cloud, Cpu, KeyRound, Loader2, ShieldCheck, Terminal, Wifi, XCircle } from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { BYOK_DEFAULT_MODELS } from "@/lib/ai/provider";
import type { AIProviderMode, ByokProvider } from "@/lib/schema/resume";
import {
  type ClientAISettings,
  loadClientAISettings,
  saveClientAISettings,
} from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

const PROVIDERS: Array<{ id: ByokProvider; name: string; placeholder: string }> = [
  { id: "openai", name: "OpenAI", placeholder: "sk-..." },
  { id: "anthropic", name: "Anthropic", placeholder: "sk-ant-..." },
  { id: "google", name: "Google Gemini", placeholder: "AIza..." },
  { id: "groq", name: "Groq", placeholder: "gsk_..." },
  { id: "openrouter", name: "OpenRouter", placeholder: "sk-or-..." },
];

export function AIProviderSwitcher({ compact = false }: { compact?: boolean }) {
  const [settings, setSettings] = useState<ClientAISettings>({
    mode: "hosted",
    ephemeral: true,
    provider: "openai",
    model: "",
    baseURL: "http://localhost:11434/v1",
    apiKey: "",
  });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    corsHint?: string;
  } | null>(null);
  const [autoSyncOptIn, setAutoSyncOptIn] = useState(false);
  const [syncSavedMsg, setSyncSavedMsg] = useState<string | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<{
    hostedAvailable: boolean;
    hostedProvider: string;
    hostedModel: string | null;
    deployed: boolean;
  } | null>(null);

  useEffect(() => {
    const loaded = loadClientAISettings();
    setSettings({
      ...loaded,
      provider: loaded.provider || "openai",
      baseURL: loaded.baseURL || "http://localhost:11434/v1",
    });

    let cancelled = false;
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            hostedAvailable?: boolean;
            hostedProvider?: string;
            hostedModel?: string | null;
            deployed?: boolean;
          } | null
        ) => {
          if (!cancelled && data && typeof data.hostedAvailable === "boolean") {
            setRuntimeStatus({
              hostedAvailable: data.hostedAvailable,
              hostedProvider: data.hostedProvider || "google",
              hostedModel: data.hostedModel ?? null,
              deployed: Boolean(data.deployed),
            });
          }
        }
      )
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const persist = (next: ClientAISettings) => {
    setSettings(next);
    saveClientAISettings(next);
    window.dispatchEvent(new Event("commitcv:ai-updated"));
  };

  const selectMode = (mode: AIProviderMode) => {
    playTactileClick("toggle");
    setTestResult(null);
    persist({
      ...settings,
      mode,
      model:
        mode === "local"
          ? settings.model || "llama3.2"
          : mode === "byok"
            ? settings.model || BYOK_DEFAULT_MODELS[settings.provider || "openai"]
            : "",
    });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      // If testing local Ollama directly from browser, check CORS as well
      if (settings.mode === "local" && settings.baseURL?.includes("localhost")) {
        try {
          const probe = await fetch(`${settings.baseURL.replace(/\/+$/, "")}/models`);
          if (!probe.ok) {
            throw new Error(`HTTP ${probe.status}`);
          }
        } catch {
          // Still try server-side test-local in case Next.js runs on same host as Ollama
        }
      }

      const res = await fetch("/api/ai/test-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: settings.mode,
          provider: settings.provider,
          model: settings.model,
          baseURL: settings.baseURL,
          apiKey: settings.apiKey,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        label?: string;
        latencyMs?: number;
        error?: string;
        corsHint?: string;
      };
      if (json.ok) {
        playTactileClick("success");
        setTestResult({
          ok: true,
          message: `Connected to ${json.label} in ${json.latencyMs}ms`,
        });
      } else {
        setTestResult({
          ok: false,
          message: json.error || "Connection test failed",
          corsHint: json.corsHint,
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Network error",
        corsHint:
          settings.mode === "local"
            ? 'Run Ollama with CORS enabled: OLLAMA_ORIGINS="*" ollama serve'
            : undefined,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveBackgroundSync = async () => {
    setSyncSavedMsg(null);
    const res = await fetch("/api/settings/sync-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        autoSyncEnabled: autoSyncOptIn,
        provider: settings.provider,
        apiKey: settings.apiKey,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; encryptedStored?: boolean; error?: string };
    if (json.ok) {
      playTactileClick("success");
      setSyncSavedMsg(
        json.encryptedStored
          ? "Encrypted with AES-256-GCM for background sync."
          : "Background sync disabled (ephemeral browser-only mode)."
      );
    } else {
      setSyncSavedMsg(json.error || "Failed to update background sync");
    }
  };

  return (
    <div className="skeuo-panel rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="led-jewel led-amber" />
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
                3-Tier AI Provider Selector
              </h3>
            </div>
            {runtimeStatus && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-900/90 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-300">
                <span
                  className={`led-jewel !h-1.5 !w-1.5 ${
                    runtimeStatus.deployed ? "led-emerald" : "led-amber"
                  }`}
                />
                {runtimeStatus.deployed ? "Deployed" : "Local Instance"}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            All modes share the exact same Zod-validated structured resume schema.
          </p>
        </div>
      </div>

      {/* 3-Position Hardware Selector Track */}
      <div className="skeuo-well grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => selectMode("hosted")}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-all duration-200 ${
            settings.mode === "hosted"
              ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 border border-zinc-600/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_8px_rgba(0,0,0,0.6)] scale-[1.01]"
              : "text-zinc-400 hover:text-zinc-200 border border-transparent"
          }`}
        >
          <Cloud className="h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold">1. Hosted Default</span>
              {runtimeStatus && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider border ${
                    runtimeStatus.hostedAvailable
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {runtimeStatus.hostedAvailable ? "Live" : "Not available yet"}
                </span>
              )}
            </div>
            <div className="text-[10px] text-zinc-400 truncate">
              {runtimeStatus
                ? runtimeStatus.hostedAvailable
                  ? `Free tier · ${runtimeStatus.hostedProvider}`
                  : "Deterministic fallback · use BYOK/Local"
                : "Checking server status..."}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectMode("byok")}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-all duration-200 ${
            settings.mode === "byok"
              ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 border border-zinc-600/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_8px_rgba(0,0,0,0.6)] scale-[1.01]"
              : "text-zinc-400 hover:text-zinc-200 border border-transparent"
          }`}
        >
          <KeyRound className="h-4 w-4 shrink-0" />
          <div>
            <div className="text-xs font-bold">2. Bring Your Key</div>
            <div className="text-[10px] text-zinc-400">OpenAI / Claude / Gemini</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => selectMode("local")}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-all duration-200 ${
            settings.mode === "local"
              ? "bg-gradient-to-b from-[#343946] to-[#232731] text-emerald-300 border border-zinc-600/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_8px_rgba(0,0,0,0.6)] scale-[1.01]"
              : "text-zinc-400 hover:text-zinc-200 border border-transparent"
          }`}
        >
          <Cpu className="h-4 w-4 shrink-0" />
          <div>
            <div className="text-xs font-bold">3. Self-Hosted / Local</div>
            <div className="text-[10px] text-zinc-400">Ollama / LM Studio / vLLM</div>
          </div>
        </button>
      </div>

      {/* Mode 1: Hosted */}
      {settings.mode === "hosted" && (
        <div key="mode-hosted" className="tab-panel-enter skeuo-well rounded-xl p-4 space-y-2">
          {runtimeStatus && !runtimeStatus.hostedAvailable ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <span className="led-jewel led-amber" />
                  Default Hosted LLM: Not Available Yet
                </div>
                <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                  Deterministic Mode Active
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                <code className="font-mono text-amber-300">DEFAULT_AI_API_KEY</code> is not configured on
                this server yet. Runs automatically use the deterministic GitHub synthesis engine, or you
                can select <strong className="text-zinc-200">2. Bring Your Key</strong> (Groq / Gemini /
                OpenAI / Claude) or <strong className="text-zinc-200">3. Self-Hosted / Local</strong>{" "}
                above. As soon as a default key is configured, this flips to Live automatically.
              </p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <span className="led-jewel led-emerald" />
                  Default App Model Active
                  {runtimeStatus?.hostedModel ? (
                    <span className="font-mono text-[11px] text-emerald-300">
                      ({runtimeStatus.hostedProvider} / {runtimeStatus.hostedModel})
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Requests route through the server&apos;s{" "}
                <code className="font-mono text-amber-300">DEFAULT_AI_API_KEY</code> (rate-limited free
                tier). Switch to BYOK or Local Ollama anytime for unlimited runs with your own model.
              </p>
            </>
          )}
        </div>
      )}

      {/* Mode 2: BYOK */}
      {settings.mode === "byok" && (
        <div key="mode-byok" className="tab-panel-enter space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
                Provider
              </label>
              <select
                value={settings.provider || "openai"}
                onChange={(e) => {
                  const provider = e.target.value as ByokProvider;
                  persist({
                    ...settings,
                    provider,
                    model: BYOK_DEFAULT_MODELS[provider],
                  });
                }}
                className="skeuo-input w-full rounded-xl px-3 py-2 text-xs text-zinc-100"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-zinc-900">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
                Model ID
              </label>
              <input
                type="text"
                value={settings.model || ""}
                onChange={(e) => persist({ ...settings, model: e.target.value })}
                placeholder={BYOK_DEFAULT_MODELS[settings.provider || "openai"]}
                className="skeuo-input w-full rounded-xl px-3 py-2 font-mono text-xs text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
              API Key (Ephemeral Browser Storage)
            </label>
            <input
              type="password"
              value={settings.apiKey || ""}
              onChange={(e) => persist({ ...settings, apiKey: e.target.value })}
              placeholder={
                PROVIDERS.find((p) => p.id === (settings.provider || "openai"))?.placeholder
              }
              className="skeuo-input w-full rounded-xl px-3 py-2 font-mono text-xs text-amber-200"
            />
            <div className="mt-2 flex items-center gap-2 text-[11px] text-emerald-400/90">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                Ephemeral Mode: Stored only in <code className="font-mono">localStorage</code> and sent per-request via <code className="font-mono">x-ai-api-key</code> header. Never persisted to DB.
              </span>
            </div>
          </div>

          {!compact && (
            <div className="skeuo-well rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSyncOptIn}
                  onChange={(e) => setAutoSyncOptIn(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-amber-500"
                />
                <span>Opt in: Encrypt key at rest (AES-256-GCM) for scheduled background sync</span>
              </label>
              <TactileButton size="sm" onClick={handleSaveBackgroundSync}>
                Save Opt-In
              </TactileButton>
            </div>
          )}
          {syncSavedMsg && (
            <p className="font-mono text-[11px] text-amber-300">{syncSavedMsg}</p>
          )}
        </div>
      )}

      {/* Mode 3: Local / Self-Hosted */}
      {settings.mode === "local" && (
        <div key="mode-local" className="tab-panel-enter space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
                OpenAI-Compatible Base URL
              </label>
              <input
                type="url"
                value={settings.baseURL || "http://localhost:11434/v1"}
                onChange={(e) => persist({ ...settings, baseURL: e.target.value })}
                placeholder="http://localhost:11434/v1"
                className="skeuo-input w-full rounded-xl px-3 py-2 font-mono text-xs text-emerald-300"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] uppercase tracking-wider text-zinc-400 mb-1.5">
                Local Model Name
              </label>
              <input
                type="text"
                value={settings.model || "llama3.2"}
                onChange={(e) => persist({ ...settings, model: e.target.value })}
                placeholder="llama3.2 / qwen2.5:7b"
                className="skeuo-input w-full rounded-xl px-3 py-2 font-mono text-xs text-zinc-100"
              />
            </div>
          </div>

          <div className="skeuo-well rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-300">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              <span>Ollama CORS Quick-Fix (if running browser against localhost):</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-black/50 px-3 py-2 font-mono text-[11px] text-emerald-300 border border-zinc-800">
              <code>OLLAMA_ORIGINS=&quot;*&quot; ollama serve</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText('OLLAMA_ORIGINS="*" ollama serve');
                  playTactileClick("press");
                }}
                className="text-[10px] uppercase tracking-wider text-zinc-400 hover:text-amber-300"
              >
                Copy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test Connection Bar */}
      {(settings.mode === "byok" || settings.mode === "local") && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <TactileButton
            variant="default"
            size="sm"
            onClick={handleTestConnection}
            disabled={testing}
            led={testResult ? (testResult.ok ? "emerald" : "red") : "off"}
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
            <span>{testing ? "Probing Endpoint..." : "Test Connection"}</span>
          </TactileButton>

          {testResult && (
            <div
              className={`flex items-center gap-1.5 text-xs font-mono ${
                testResult.ok ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <XCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>
      )}
      {testResult?.corsHint && (
        <p className="font-mono text-[11px] text-amber-300/90">{testResult.corsHint}</p>
      )}
    </div>
  );
}
