"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FolderGit2,
  GitCompare,
  GitPullRequest,
  History,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  Unlock,
  UserCog,
  Zap,
} from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { TypstPreviewDeck } from "@/components/preview/TypstPreviewDeck";
import { LinkedInDropzone } from "@/components/editor/LinkedInDropzone";
import { TargetJdPanel } from "@/components/editor/TargetJdPanel";
import { mergeLinkedInSeedIntoResume } from "@/lib/ingest/linkedin";
import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import { SYNTHETIC_PERSONAS, type PersonaBeforeAfterExample } from "@/lib/schema/examples";
import type { GitHubDigest, Resume } from "@/lib/schema/resume";
import {
  buildAIHeaders,
  hasSavedUserResume,
  loadDraftResume,
} from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

const PRESET_DEVS = [
  { username: "karpathy", label: "karpathy" },
  { username: "rauchg", label: "rauchg" },
  { username: "gaearon", label: "gaearon" },
  { username: "torvalds", label: "torvalds" },
];

type PipelineStage = "idle" | "mining" | "synthesizing" | "compiling" | "done" | "error";
type LeftPaneTab = "diff" | "signals" | "personas";

const EMPTY_USER_RESUME: Resume = {
  ...DEFAULT_RESUME,
  basics: {
    name: "",
    label: "",
    email: "",
    phone: "",
    location: "",
    url: "",
    github: "",
    linkedin: "",
    summary: "",
  },
  work: [],
  projects: [],
  education: [],
  leadership: [],
  skills: [],
  achievements: [],
};

export default function HomePage() {
  const router = useRouter();
  const [usernameInput, setUsernameInput] = useState("");
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [userResume, setUserResume] = useState<Resume>(EMPTY_USER_RESUME);
  const [demoResume, setDemoResume] = useState<Resume>(DEFAULT_RESUME);
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [hasUserData, setHasUserData] = useState<boolean>(false);
  const [baselineResume, setBaselineResume] = useState<Resume>(DEFAULT_RESUME);
  const [importedSeed, setImportedSeed] = useState<Partial<Resume> | null>(null);
  const [digest, setDigest] = useState<GitHubDigest | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftPaneTab>("personas");
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(SYNTHETIC_PERSONAS[0]!.id);
  const [activePersonaBanner, setActivePersonaBanner] = useState<PersonaBeforeAfterExample | null>(null);
  const [initialJd, setInitialJd] = useState<string>("");
  const [hostedStatus, setHostedStatus] = useState<{
    hostedAvailable: boolean;
    hostedProvider: string;
    deployed: boolean;
  } | null>(null);

  useEffect(() => {
    const userExists = hasSavedUserResume();
    setHasUserData(userExists);
    if (userExists) {
      setUserResume(loadDraftResume());
      setDemoMode(false);
    } else {
      setUserResume(EMPTY_USER_RESUME);
      setDemoMode(true);
    }

    let cancelled = false;
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hostedAvailable?: boolean; hostedProvider?: string; deployed?: boolean } | null) => {
        if (!cancelled && data && typeof data.hostedAvailable === "boolean") {
          setHostedStatus({
            hostedAvailable: data.hostedAvailable,
            hostedProvider: data.hostedProvider || "google",
            deployed: Boolean(data.deployed),
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const resume = demoMode ? demoResume : userResume;

  const updateActiveViewerResume = (next: Resume) => {
    // Instant Demo changes stay purely in memory and never overwrite saved Studio data
    if (demoMode) {
      setDemoResume(next);
    } else {
      setUserResume(next);
    }
  };

  const runInstantPipeline = async (targetUser: string) => {
    const clean = targetUser.trim();
    if (!clean) return;
    const trimmedJd = initialJd.trim();
    setUsernameInput(clean);
    setErrorMsg(null);
    setStage("mining");
    setStatusMessage(
      trimmedJd
        ? `Mining & ranking @${clean}'s repos against your Target Job Description...`
        : `Mining pinned repos, orgs, manifests & PRs for @${clean}...`
    );

    try {
      const ingestRes = await fetch("/api/ingest/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: clean,
          maxRepos: trimmedJd ? 8 : 6,
          ...(trimmedJd ? { jobDescription: trimmedJd } : {}),
        }),
      });
      const ingestJson = (await ingestRes.json()) as { digest?: GitHubDigest; error?: string };
      if (!ingestRes.ok || !ingestJson.digest) {
        throw new Error(ingestJson.error || "Could not load GitHub profile");
      }

      setDigest(ingestJson.digest);
      setStage("synthesizing");
      setStatusMessage(
        `Drafting reviewable resume diff from ${ingestJson.digest.repos.length} repositories...`
      );

      // Use only any in-memory seed uploaded during this Instant Demo session (never overwrite or pull Studio)
      setBaselineResume(EMPTY_USER_RESUME);
      const seedPayload: Partial<Resume> | undefined = importedSeed ?? undefined;

      const synthRes = await fetch("/api/ai/synthesize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildAIHeaders(),
        },
        body: JSON.stringify({
          digest: ingestJson.digest,
          ...(seedPayload ? { linkedinSeed: seedPayload } : {}),
          ...(trimmedJd ? { jobDescription: trimmedJd } : {}),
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
      setStatusMessage("Compiling Typst WASM into parse-safe 1-page PDF...");
      setDemoResume(synthJson.resume);
      setDemoMode(true);
      setActivePersonaBanner(null);
      setLeftTab("diff");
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

  const loadPersonaIntoPreview = (persona: PersonaBeforeAfterExample) => {
    playTactileClick("success");
    setDemoResume(persona.resume);
    setDemoMode(true);
    setActivePersonaBanner(persona);
    setSelectedPersonaId(persona.id);
    setDigest(null);
    setStage("idle");
    setErrorMsg(null);
  };

  const selectedPersona =
    SYNTHETIC_PERSONAS.find((p) => p.id === selectedPersonaId) ?? SYNTHETIC_PERSONAS[0]!;

  const pendingReviewCount = resume.projects
    .flatMap((p) => p.highlights)
    .filter((h) => h.needsReview && !h.locked).length;

  const openInStudio = (tab?: string) => {
    router.push(tab ? `/studio?tab=${tab}` : "/studio");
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
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 font-mono text-[11px] uppercase tracking-wider text-amber-300">
              <span className="led-jewel led-amber !h-2 !w-2" />
              <span>Zero-Login Instant Demo · Typst WASM + 3-Mode AI</span>
            </div>
            {hostedStatus && (
              <Link
                href="/settings"
                onClick={() => playTactileClick("press")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  hostedStatus.hostedAvailable
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/50"
                    : "border-zinc-700/80 bg-zinc-900/75 text-zinc-300 hover:border-amber-500/40"
                }`}
              >
                <span
                  className={`led-jewel !h-1.5 !w-1.5 ${
                    hostedStatus.hostedAvailable ? "led-emerald" : "led-amber"
                  }`}
                />
                <span>
                  {hostedStatus.hostedAvailable
                    ? `Default LLM: Live (${hostedStatus.hostedProvider})`
                    : "Default LLM: Not available yet · BYOK / Deterministic Ready"}
                </span>
              </Link>
            )}
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-100">
            CI/CD for Your Resume.{" "}
            <span className="text-amber-400">Zero LaTeX Headaches.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-sm sm:text-base text-zinc-400 leading-relaxed">
            Enter any GitHub username to mine real repositories, manifests, and merged PRs into a{" "}
            <span className="text-zinc-200 font-medium">transparent reviewable diff</span>, then compile
            a parse-safe 1-page PDF in &lt;100ms right in your browser.
          </p>

          {/* Recessed Command Input Deck */}
          <form
            data-tour="hero-input"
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
                  ? "Drafting Diff..."
                  : "Draft Diff & Compile PDF"}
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

          {/* Optional LinkedIn / Existing Resume PDF Seed & Pre-JD */}
          <div data-tour="seed-and-jd" className="mx-auto max-w-2xl text-left space-y-2.5">
            <LinkedInDropzone
              demoOnlyNotice={true}
              onSeedImported={(seed) => {
                setImportedSeed(seed);
                const base = demoResume === DEFAULT_RESUME ? EMPTY_USER_RESUME : demoResume;
                const merged = mergeLinkedInSeedIntoResume(base, seed);
                setDemoResume(merged);
                setDemoMode(true);
              }}
            />

            <TargetJdPanel value={initialJd} onChange={setInitialJd} persist={false} />

            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-200 leading-relaxed">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Note (Instant Demo):</strong> Your <strong>GitHub username, LinkedIn upload, and Target Job Description</strong> here are <strong>not saved</strong> and are erased once you reload or restart the website.{" "}
                <Link href="/studio" className="font-semibold text-emerald-300 underline hover:text-emerald-200">
                  Upload &amp; sync in the Studio page to save →
                </Link>
              </span>
            </div>
          </div>

          {/* Pipeline Telemetry Strip */}
          {stage !== "idle" && (
            <div className="skeuo-well mx-auto max-w-3xl rounded-xl p-3.5 text-left space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                {[
                  { key: "mining", label: "1. Mine GitHub" },
                  { key: "synthesizing", label: "2. Reviewable Diff" },
                  { key: "compiling", label: "3. Typst WASM" },
                  { key: "done", label: "4. X-Ray Checked" },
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
            <span className="led-jewel led-amber" />
            <div>
              <div className="text-sm font-bold text-zinc-100">
                Instant Demo compiled for @{resume.basics.github} (Temporary Preview)
              </div>
              <div className="text-xs text-zinc-400">
                <strong className="text-amber-300">Not saved:</strong> Everything tested on Instant Demo is erased once you reload or restart the website —{" "}
                <strong className="text-emerald-300">upload &amp; edit in Studio</strong> to save permanently.
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <TactileButton size="sm" onClick={() => openInStudio("basics")}>
              <UserCog className="h-3.5 w-3.5 text-amber-400" />
              <span>Studio → Basics</span>
            </TactileButton>
            <TactileButton size="sm" onClick={() => openInStudio("history")}>
              <History className="h-3.5 w-3.5 text-emerald-400" />
              <span>History</span>
            </TactileButton>
            <TactileButton variant="amber" size="sm" onClick={() => openInStudio()}>
              <span>Upload &amp; Save in Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </TactileButton>
            <Link href="/tailor">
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
        {/* Left: Reviewable Diff, Raw Signals, & 5 Synthetic Before/After Personas */}
        <div data-tour="workbench-left" className="lg:col-span-5 space-y-5">
          <div className="skeuo-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {leftTab === "diff" ? (
                  <GitCompare className="h-4 w-4 text-amber-400" />
                ) : leftTab === "signals" ? (
                  <FolderGit2 className="h-4 w-4 text-amber-400" />
                ) : (
                  <GitPullRequest className="h-4 w-4 text-emerald-400" />
                )}
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
                  {leftTab === "diff" && digest
                    ? `Reviewable Diff · @${digest.username}`
                    : leftTab === "signals" && digest
                      ? `Mined Signals · @${digest.username}`
                      : "5 Before / After Examples"}
                </h2>
              </div>
              <TactileButton size="sm" onClick={() => openInStudio()}>
                <span>Edit in Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </TactileButton>
            </div>

            {/* Channel Switcher Tabs */}
            <div className="skeuo-well rounded-xl p-1 grid grid-cols-3 gap-1">
              {digest && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playTactileClick("toggle");
                      setLeftTab("diff");
                    }}
                    className={`rounded-lg py-1.5 font-mono text-[11px] font-semibold transition-all ${
                      leftTab === "diff"
                        ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 border border-zinc-600/70 shadow"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Review Diff ({pendingReviewCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTactileClick("toggle");
                      setLeftTab("signals");
                    }}
                    className={`rounded-lg py-1.5 font-mono text-[11px] font-semibold transition-all ${
                      leftTab === "signals"
                        ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 border border-zinc-600/70 shadow"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    Raw Signals ({digest.repos.length})
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  playTactileClick("toggle");
                  setLeftTab("personas");
                }}
                className={`rounded-lg py-1.5 font-mono text-[11px] font-semibold transition-all ${
                  !digest ? "col-span-3 text-amber-300 bg-gradient-to-b from-[#343946] to-[#232731] border border-zinc-600/70 shadow" : leftTab === "personas"
                    ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 border border-zinc-600/70 shadow"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                5 Before / After Cases
              </button>
            </div>

            {/* TAB 1: REVIEWABLE DIFF AFTER LIVE RUN */}
            {leftTab === "diff" && digest && (
              <div key="tab-diff" className="tab-panel-enter space-y-3">
                <div className="skeuo-well rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
                  <span className="truncate">
                    Active Identity: <strong className="text-zinc-100">{resume.basics.name}</strong> ({resume.basics.email})
                  </span>
                  <button
                    type="button"
                    onClick={() => openInStudio("basics")}
                    className="font-mono text-[10px] text-amber-300 hover:underline shrink-0"
                  >
                    Change in Studio → Basics
                  </button>
                </div>

                <div className="skeuo-well rounded-xl border-amber-500/30 px-3 py-2.5 text-[11px] text-zinc-300 leading-relaxed">
                  <span className="font-mono font-bold uppercase text-amber-300 mr-1.5">
                    Verify Before Publishing:
                  </span>
                  GitHub shows code architecture &amp; stack, not private business impact. Review every <span className="text-amber-200 font-medium">NEEDS REVIEW</span> line, toggle project visibility, or lock verified bullets right here.
                </div>

                {resume.work.some((w) => w.highlights.some((h) => h.locked)) && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-300 flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Preserved {resume.work.flatMap((w) => w.highlights).filter((h) => h.locked).length} locked work metric(s) verbatim from seed.
                    </span>
                  </div>
                )}

                <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
                  {resume.projects.map((proj, pIdx) => {
                    const existedBefore = baselineResume.projects.some(
                      (bp) => bp.name.toLowerCase() === proj.name.toLowerCase()
                    );
                    return (
                      <div key={proj.id} className="skeuo-well rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-mono text-xs font-bold text-amber-300">
                              + {proj.name}
                            </span>
                            <span className="ml-2 font-mono text-[10px] text-zinc-400">
                              {existedBefore ? "UPDATED FROM REPO" : "NEW FROM GITHUB"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              playTactileClick("toggle");
                              const nextProjects = [...resume.projects];
                              nextProjects[pIdx] = { ...proj, visible: !proj.visible };
                              updateActiveViewerResume({ ...resume, projects: nextProjects });
                            }}
                            title={proj.visible ? "Hide project from PDF" : "Include project in PDF"}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                              proj.visible
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                : "border-zinc-700 bg-zinc-900 text-zinc-400"
                            }`}
                          >
                            {proj.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            <span>{proj.visible ? "Included" : "Hidden"}</span>
                          </button>
                        </div>

                        <div className="space-y-2">
                          {proj.highlights.map((h, hIdx) => (
                            <div
                              key={h.id}
                              className="rounded-lg bg-black/45 border border-zinc-800/90 p-2.5 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="font-mono text-[9px] text-zinc-400 truncate max-w-[230px]">
                                  {h.evidence || `repo: ${digest.username}/${proj.name}`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTactileClick("latch");
                                    const nextProjects = [...resume.projects];
                                    const nextHighlights = [...proj.highlights];
                                    nextHighlights[hIdx] = {
                                      ...h,
                                      locked: !h.locked,
                                      needsReview: h.locked ? true : false,
                                      ...(h.locked ? {} : { claimWarning: undefined }),
                                    };
                                    nextProjects[pIdx] = { ...proj, highlights: nextHighlights };
                                    updateActiveViewerResume({ ...resume, projects: nextProjects });
                                  }}
                                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase transition-colors ${
                                    h.locked
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                                      : "border-amber-500/45 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                                  }`}
                                >
                                  {h.locked ? (
                                    <>
                                      <Lock className="h-2.5 w-2.5" />
                                      <span>Verified · Locked</span>
                                    </>
                                  ) : (
                                    <>
                                      <Check className="h-2.5 w-2.5" />
                                      <span>Needs Review · Verify</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              <div className="text-[11px] leading-relaxed text-emerald-200/95 font-mono">
                                + {h.text}
                              </div>

                              {h.claimWarning && !h.locked && (
                                <div className="flex items-start gap-1.5 rounded bg-amber-500/10 border border-amber-500/35 px-2 py-1 text-[10px] text-amber-200">
                                  <AlertTriangle className="h-3 w-3 text-amber-400 shrink-0 mt-0.5" />
                                  <span>{h.claimWarning}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: RAW MINED ARTIFACTS */}
            {leftTab === "signals" && digest && (
              <div key="tab-signals" className="tab-panel-enter space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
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
            )}

            {/* TAB 3: 5 BEFORE / AFTER EXAMPLES (SYNTHETIC PERSONAS) */}
            {leftTab === "personas" && (
              <div key="tab-personas" className="tab-panel-enter space-y-3.5">
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Five transparent walkthroughs (synthetic personas) showing how raw code signals turn into reviewable diffs without fabricating seniority or metrics:
                </p>

                {/* 5 Persona Selector Keys */}
                <div className="grid grid-cols-5 gap-1">
                  {SYNTHETIC_PERSONAS.map((persona, idx) => {
                    const active = selectedPersona.id === persona.id;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        onClick={() => {
                          playTactileClick("toggle");
                          setSelectedPersonaId(persona.id);
                        }}
                        className={`rounded-lg px-1.5 py-1.5 font-mono text-[10px] font-semibold transition-all text-center ${
                          active
                            ? "bg-gradient-to-b from-amber-500/25 to-amber-600/15 text-amber-300 border border-amber-500/50 shadow"
                            : "bg-zinc-900/70 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
                        }`}
                        title={persona.archetype}
                      >
                        #{idx + 1}
                      </button>
                    );
                  })}
                </div>

                {/* Active Persona Before -> Diff -> After Card */}
                <div className="skeuo-well rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-zinc-100">
                        {selectedPersona.personaName}
                      </div>
                      <div className="font-mono text-[10px] text-amber-300">
                        {selectedPersona.archetype}
                      </div>
                    </div>
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-300">
                      {selectedPersona.careerStage}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-zinc-200">
                    {selectedPersona.scenarioTitle}
                  </p>

                  {/* BEFORE */}
                  <div className="rounded-lg bg-black/50 border border-zinc-800 p-2.5 space-y-1">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                      BEFORE · {selectedPersona.beforeInputTitle}
                    </div>
                    {selectedPersona.beforeRawLines.map((line, i) => (
                      <div key={i} className="font-mono text-[10px] text-zinc-400 leading-snug">
                        {line}
                      </div>
                    ))}
                  </div>

                  {/* REVIEWABLE DIFF + GUARDRAILS */}
                  <div className="rounded-lg bg-black/60 border border-zinc-800 p-2.5 space-y-1.5">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-amber-300">
                      REVIEWABLE DIFF &amp; PROVENANCE
                    </div>
                    {selectedPersona.diffLines.map((diff, i) => (
                      <div key={i} className="space-y-0.5">
                        <div
                          className={`font-mono text-[10px] leading-snug ${
                            diff.kind === "removed"
                              ? "text-red-300/90"
                              : diff.kind === "guardrail"
                                ? "text-amber-300"
                                : diff.kind === "kept-locked"
                                  ? "text-sky-300"
                                  : "text-emerald-300"
                          }`}
                        >
                          {diff.kind === "removed"
                            ? `- ${diff.text}`
                            : diff.kind === "guardrail"
                              ? `! GUARDRAIL: ${diff.text}`
                              : diff.kind === "kept-locked"
                                ? `= LOCKED: ${diff.text}`
                                : `+ ${diff.text}`}
                        </div>
                        <div className="pl-3 font-mono text-[9px] text-zinc-500">
                          source: {diff.evidence}
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {selectedPersona.trustTakeaway}
                  </p>

                  <TactileButton
                    size="sm"
                    variant="amber"
                    className="w-full"
                    onClick={() => loadPersonaIntoPreview(selectedPersona)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Load into Live Typst + X-Ray Preview</span>
                  </TactileButton>
                </div>

                <div className="skeuo-well rounded-xl p-3 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <Unlock className="h-3.5 w-3.5 text-amber-400" />
                    Honest Verification Boundary
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    X-Ray validates PDF.js text-layer parseability and dates; locked bullet latches guarantee future GitHub Action PRs never alter your handcrafted metrics.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Typst WASM PDF + X-Ray Compatibility Deck */}
        <div data-tour="preview-deck" className="lg:col-span-7 space-y-3">
          {!demoMode && !hasUserData && (
            <div className="drawer-unfold skeuo-panel rounded-xl border-amber-500/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-zinc-300">
                <strong className="text-amber-300 font-mono">DEMO OFF:</strong> No saved personal resume found yet — enter a GitHub username, drop a LinkedIn export, or open Studio to create yours.
              </div>
              <button
                type="button"
                onClick={() => setDemoMode(true)}
                className="font-mono text-[11px] text-amber-300 hover:underline"
              >
                Flip Demo ON →
              </button>
            </div>
          )}

          {hasUserData && demoMode && !activePersonaBanner && (
            <div className="drawer-unfold skeuo-panel rounded-xl border-amber-500/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-zinc-200">
                <strong className="text-amber-300 font-mono">DEMO PREVIEW:</strong> Viewing sample showcase — your saved resume is safely untouched.
              </div>
              <button
                type="button"
                onClick={() => setDemoMode(false)}
                className="font-mono text-[11px] text-emerald-300 hover:underline"
              >
                Switch Back to Your Resume →
              </button>
            </div>
          )}

          {activePersonaBanner && (
            <div className="drawer-unfold skeuo-panel rounded-xl border-amber-500/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-zinc-200">
                <span className="led-jewel led-amber !h-2 !w-2" />
                <span>
                  Inspecting <strong className="text-amber-300">{activePersonaBanner.personaName}</strong> — try switching{" "}
                  <code className="font-mono text-zinc-100">X-Ray Checks</code> to inspect the PDF.js stream.
                </span>
              </div>
              <button
                type="button"
                onClick={() => openInStudio()}
                className="font-mono text-[11px] text-emerald-300 hover:underline"
              >
                Open Studio Workspace →
              </button>
            </div>
          )}
          <TypstPreviewDeck
            resume={resume}
            onChangeResume={updateActiveViewerResume}
            jobDescription={initialJd}
            demoSwitch={{
              active: demoMode,
              hasUserData,
              onToggle: () => {
                setActivePersonaBanner(null);
                setDemoMode((prev) => !prev);
              },
            }}
          />
        </div>
      </section>
    </div>
  );
}
