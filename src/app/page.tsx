"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Cpu,
  FolderGit2,
  GitPullRequest,
  Lock,
  Sparkles,
  Star,
  Terminal,
  Zap,
} from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { TypstPreviewDeck } from "@/components/preview/TypstPreviewDeck";
import { LinkedInDropzone } from "@/components/editor/LinkedInDropzone";
import { mergeLinkedInSeedIntoResume } from "@/lib/ingest/linkedin";
import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import type { GitHubDigest, Resume } from "@/lib/schema/resume";
import { buildAIHeaders, loadDraftResume, saveDraftResume } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

const PRESET_DEVS = [
  { username: "karpathy", label: "karpathy" },
  { username: "rauchg", label: "rauchg" },
  { username: "gaearon", label: "gaearon" },
  { username: "torvalds", label: "torvalds" },
];

type PipelineStage = "idle" | "mining" | "synthesizing" | "compiling" | "done" | "error";

export default function HomePage() {
  const router = useRouter();
  const [usernameInput, setUsernameInput] = useState("");
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resume, setResume] = useState<Resume>(DEFAULT_RESUME);
  const [importedSeed, setImportedSeed] = useState<Partial<Resume> | null>(null);
  const [digest, setDigest] = useState<GitHubDigest | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);

  const runInstantPipeline = async (targetUser: string) => {
    const clean = targetUser.trim();
    if (!clean) return;
    setUsernameInput(clean);
    setErrorMsg(null);
    setStage("mining");
    setStatusMessage(`Mining pinned repos, orgs, manifests & PRs for @${clean}...`);

    try {
      const ingestRes = await fetch("/api/ingest/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: clean, maxRepos: 6 }),
      });
      const ingestJson = (await ingestRes.json()) as { digest?: GitHubDigest; error?: string };
      if (!ingestRes.ok || !ingestJson.digest) {
        throw new Error(ingestJson.error || "Could not load GitHub profile");
      }

      setDigest(ingestJson.digest);
      setStage("synthesizing");
      setStatusMessage(
        `Synthesizing 7-section ATS resume from ${ingestJson.digest.repos.length} repositories...`
      );

      // Preserve any LinkedIn/Resume seed imported on homepage or customized in Studio
      const storedDraft = loadDraftResume();
      const hasCustomDraft =
        storedDraft.basics.name !== DEFAULT_RESUME.basics.name &&
        storedDraft.basics.email !== DEFAULT_RESUME.basics.email;
      const seedPayload: Partial<Resume> | undefined =
        importedSeed ??
        (hasCustomDraft
          ? {
              meta: storedDraft.meta,
              basics: storedDraft.basics,
              work: storedDraft.work,
              education: storedDraft.education,
              leadership: storedDraft.leadership,
              achievements: storedDraft.achievements,
            }
          : undefined);

      const synthRes = await fetch("/api/ai/synthesize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildAIHeaders(),
        },
        body: JSON.stringify({
          digest: ingestJson.digest,
          ...(seedPayload ? { linkedinSeed: seedPayload } : {}),
        }),
      });
      const synthJson = (await synthRes.json()) as {
        resume?: Resume;
        meta?: { providerLabel: string; usedFallback: boolean; fallbackReason?: string };
        error?: string;
      };
      if (!synthRes.ok || !synthJson.resume) {
        throw new Error(synthJson.error || "Failed to synthesize resume");
      }

      setStage("compiling");
      setStatusMessage("Compiling Typst WASM into structured ATS PDF...");
      setResume(synthJson.resume);
      saveDraftResume(synthJson.resume);
      setProviderUsed(
        synthJson.meta?.usedFallback
          ? `${synthJson.meta.providerLabel} (Deterministic fallback)`
          : (synthJson.meta?.providerLabel ?? "Hosted Engine")
      );
      setStage("done");
      setStatusMessage(
        `Synced ${ingestJson.digest.repos.length} repos for @${ingestJson.digest.username}.`
      );
      playTactileClick("success");
    } catch (err) {
      setStage("error");
      setErrorMsg(err instanceof Error ? err.message : "Pipeline failed");
    }
  };

  const openInStudio = () => {
    saveDraftResume(resume);
    router.push("/studio");
  };

  const repoUrl = process.env.NEXT_PUBLIC_GITHUB_REPO || "https://github.com/Shade555/Resume-maintainer";

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-8 space-y-8">
      {/* Top Hero Hardware Console */}
      <section className="skeuo-panel rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        {/* Corner hardware rivets */}
        <span className="rivet-screw absolute top-4 left-4" aria-hidden="true" />
        <span className="rivet-screw absolute top-4 right-4" aria-hidden="true" />
        <span className="rivet-screw absolute bottom-4 left-4" aria-hidden="true" />
        <span className="rivet-screw absolute bottom-4 right-4" aria-hidden="true" />

        <div className="mx-auto max-w-4xl text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 font-mono text-[11px] uppercase tracking-wider text-amber-300">
            <span className="led-jewel led-amber !h-2 !w-2" />
            <span>Zero-Login Instant Demo · Typst WASM + 3-Mode AI</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-100">
            CI/CD for Your Resume.{" "}
            <span className="text-amber-400">Zero LaTeX Headaches.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-sm sm:text-base text-zinc-400 leading-relaxed">
            Enter any GitHub username to mine real repositories, manifests, and merged PRs into a{" "}
            <span className="text-zinc-200 font-medium">strictly typed resume.json</span> and compile
            an ATS-verified 1-page PDF in &lt;100ms right in your browser.
          </p>

          {/* Recessed Command Input Deck */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runInstantPipeline(usernameInput);
            }}
            className="skeuo-well mx-auto max-w-2xl rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3 py-1.5">
              <Terminal className="h-4 w-4 text-amber-400 shrink-0" />
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="Enter any GitHub username (e.g. karpathy, rauchg, or yours)"
                className="w-full bg-transparent font-mono text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <TactileButton
              type="submit"
              variant="amber"
              size="lg"
              disabled={stage === "mining" || stage === "synthesizing"}
              className="shrink-0"
            >
              <Zap className="h-4 w-4" />
              <span>
                {stage === "mining" || stage === "synthesizing"
                  ? "Building PDF..."
                  : "Compile ATS Resume"}
              </span>
            </TactileButton>
          </form>

          {/* Famous Dev Preset Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="font-mono text-[11px] text-zinc-500 uppercase tracking-wider">
              Try instant run:
            </span>
            {PRESET_DEVS.map((dev) => (
              <TactileButton
                key={dev.username}
                type="button"
                size="sm"
                onClick={() => void runInstantPipeline(dev.username)}
              >
                <span className="font-mono">@{dev.label}</span>
              </TactileButton>
            ))}
          </div>

          {/* Optional LinkedIn / Existing Resume PDF Seed */}
          <div className="mx-auto max-w-2xl text-left">
            <LinkedInDropzone
              onSeedImported={(seed) => {
                setImportedSeed(seed);
                const merged = mergeLinkedInSeedIntoResume(resume, seed);
                setResume(merged);
                saveDraftResume(merged);
              }}
            />
          </div>

          {/* Pipeline Telemetry Strip */}
          {stage !== "idle" && (
            <div className="skeuo-well mx-auto max-w-3xl rounded-xl p-3.5 text-left space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                {[
                  { key: "mining", label: "1. Mine GitHub" },
                  { key: "synthesizing", label: "2. Draft Bullets" },
                  { key: "compiling", label: "3. Typst WASM" },
                  { key: "done", label: "4. ATS Ready" },
                ].map((step, idx) => {
                  const order = ["mining", "synthesizing", "compiling", "done"];
                  const currIdx = order.indexOf(stage);
                  const active = stage === step.key;
                  const complete = stage === "done" || (currIdx > idx && stage !== "error");
                  return (
                    <div
                      key={step.key}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 border ${
                        active
                          ? "border-amber-500/50 bg-amber-500/10 text-amber-300"
                          : complete
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                            : "border-zinc-800 bg-zinc-900/60 text-zinc-500"
                      }`}
                    >
                      <span
                        className={`led-jewel !h-2 !w-2 ${
                          stage === "error" && active
                            ? "led-red"
                            : complete
                              ? "led-emerald"
                              : active
                                ? "led-amber animate-pulse"
                                : "led-off"
                        }`}
                      />
                      <span>{step.label}</span>
                    </div>
                  );
                })}
              </div>

              {errorMsg ? (
                <p className="font-mono text-xs text-red-400">{errorMsg}</p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-zinc-300">
                  <span>{statusMessage}</span>
                  {providerUsed && (
                    <span className="text-[11px] text-amber-300">Engine: {providerUsed}</span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Peak-Dopamine Action Bar when a live demo succeeds */}
      {stage === "done" && (
        <div className="skeuo-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border-amber-500/40">
          <div className="flex items-center gap-3">
            <span className="led-jewel led-emerald" />
            <div>
              <div className="text-sm font-bold text-zinc-100">
                Resume compiled for @{resume.basics.github}!
              </div>
              <div className="text-xs text-zinc-400">
                Edit bullets, lock lines, import LinkedIn PDF/ZIP, or enable weekly Auto-PRs.
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <TactileButton variant="amber" size="sm" onClick={openInStudio}>
              <span>Open in Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </TactileButton>
            <Link href="/tailor" onClick={() => saveDraftResume(resume)}>
              <TactileButton size="sm">Tailor to Job</TactileButton>
            </Link>
            <a href={repoUrl} target="_blank" rel="noreferrer">
              <TactileButton size="sm" variant="emerald">
                <Star className="h-3.5 w-3.5 fill-current" />
                <span>Star &amp; Enable Auto-PRs</span>
              </TactileButton>
            </a>
          </div>
        </div>
      )}

      {/* Split-Screen Live Workbench */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Mined Artifact Telemetry & Architecture Highlights */}
        <div className="lg:col-span-5 space-y-5">
          <div className="skeuo-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-amber-400" />
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
                  {digest ? `Mined Artifacts · @${digest.username}` : "Live Pipeline Telemetry"}
                </h2>
              </div>
              <TactileButton size="sm" onClick={openInStudio}>
                <span>Edit in Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </TactileButton>
            </div>

            {digest ? (
              <div className="space-y-2.5">
                {digest.repos.map((repo) => (
                  <div
                    key={repo.fullName}
                    className="skeuo-well rounded-xl p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-amber-300 truncate">
                        {repo.name}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                        ★ {repo.stars} · {repo.language || "Multi"}
                      </span>
                    </div>
                    {repo.description && (
                      <p className="text-xs text-zinc-400 line-clamp-2">{repo.description}</p>
                    )}
                    {repo.dependencies.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {repo.dependencies.slice(0, 5).map((dep) => (
                          <span
                            key={dep}
                            className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 border border-zinc-700/70"
                          >
                            {dep}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="skeuo-well rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    Deterministic Typst WASM (&lt;100ms)
                  </div>
                  <p className="text-xs text-zinc-400">
                    No server-side TeX Live bloat or broken LaTeX escaping. Validated{" "}
                    <code className="font-mono text-zinc-200">resume.json</code> compiles right in
                    your browser.
                  </p>
                </div>

                <div className="skeuo-well rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Lock className="h-3.5 w-3.5 text-amber-400" />
                    Human-in-the-Loop Bullet Locking
                  </div>
                  <p className="text-xs text-zinc-400">
                    Toggle the hardware lock latch on any bullet in Studio so AI syncs never
                    overwrite your handcrafted metrics.
                  </p>
                </div>

                <div className="skeuo-well rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <GitPullRequest className="h-3.5 w-3.5 text-emerald-400" />
                    Weekly GitHub Action Auto-PRs
                  </div>
                  <p className="text-xs text-zinc-400">
                    Automatically opens a Pull Request with a JSON diff + rendered PNG preview
                    whenever you ship a release or merged PR.
                  </p>
                </div>

                <div className="skeuo-well rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                    3 AI Modes: Hosted, BYOK, or Local Ollama
                  </div>
                  <p className="text-xs text-zinc-400">
                    Run free out of the box, bring an ephemeral API key, or point directly at{" "}
                    <code className="font-mono text-emerald-300">localhost:11434/v1</code>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Typst WASM PDF + ATS X-Ray Deck */}
        <div className="lg:col-span-7">
          <TypstPreviewDeck resume={resume} onChangeResume={setResume} />
        </div>
      </section>
    </div>
  );
}
