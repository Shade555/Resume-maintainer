"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, Sparkles, X } from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { playTactileClick } from "@/lib/ui/sound";

interface TourStep {
  id: string;
  route: "/" | "/studio" | "/tailor" | "/settings";
  query?: string;
  studioTab?: "basics" | "projects" | "history";
  routeLabel: string;
  target: string;
  title: string;
  body: string;
  tip: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "hero-input",
    route: "/",
    routeLabel: "Instant Demo (/)",
    target: "hero-input",
    title: "1. Mine Real Engineering Proof From GitHub",
    body: "Enter any GitHub username here to pull real repositories, dependency manifests (package.json, pyproject.toml, Cargo.toml, go.mod), README excerpts, releases, and merged PRs. Zero login required for public demos.",
    tip: "Instead of pasting vague prompts into chat, CommitCV inspects real repo metadata before writing a single bullet.",
  },
  {
    id: "seed-and-jd",
    route: "/",
    routeLabel: "Instant Demo (/)",
    target: "seed-and-jd",
    title: "2. Ephemeral LinkedIn Test & Optional Target JD PDF",
    body: "You can test a LinkedIn Save-to-PDF / ZIP or upload/paste a Job Description PDF right here for a live demo run. Important: anything uploaded or generated on Instant Demo is NOT saved and disappears on reload — upload in Studio to save.",
    tip: "Uploading your target JD PDF upfront lets the miner rank lower-star matching repos instead of dropping them.",
  },
  {
    id: "preview-deck",
    route: "/",
    routeLabel: "Resume Viewer (/)",
    target: "preview-deck",
    title: "3. Live Typst WASM Viewer, Demo Switch & X-Ray",
    body: "Compiles resume.json to a pixel-sharp PDF right inside your browser in <100ms. Use the DEMO ON/OFF rocker switch to toggle between the sample showcase (default ON for new visitors) and your own latest saved resume (default OFF once saved).",
    tip: "Flip to 'X-Ray Checks' to inspect the raw PDF.js text layer, 6 parseability checks, and Word (.docx) / LaTeX (.tex) / PDF exports.",
  },
  {
    id: "workbench-left",
    route: "/",
    routeLabel: "Diff Workbench (/)",
    target: "workbench-left",
    title: "4. Transparent Diffs & 5 Before/After Cases",
    body: "Explore 5 Before -> After synthetic persona cases anytime, or inspect a Reviewable Diff right after running a GitHub lookup. Every drafted bullet carries repo provenance, NEEDS REVIEW tags, and a Claim Guard warning if ungrounded numbers appear.",
    tip: "You always stay in control: toggle projects in/out of the PDF or verify claims before exporting.",
  },
  {
    id: "studio-basics",
    route: "/studio",
    query: "?tab=basics",
    studioTab: "basics",
    routeLabel: "Studio -> Basics",
    target: "studio-tabs",
    title: "5. Studio: Where Your Name, Contact & Bullets Live",
    body: "All personal identity details (Full Name, Email, Phone, LinkedIn, Portfolio, Summary) are stored cleanly under Studio -> Basics. Switch across Work, Projects, Edu, Lead, Skills, Certs, or raw JSON tabs to fine-tune every line.",
    tip: "Use the Lock Latch button next to any bullet to protect handcrafted metrics from future AI syncs.",
  },
  {
    id: "studio-sync",
    route: "/studio",
    routeLabel: "Studio -> Sync & Pre-JD",
    target: "studio-sync-controls",
    title: "6. Studio Saved Sync, JD PDF Upload & Commits",
    body: "Only uploads and edits made here in Studio are saved. Drop your LinkedIn export or Target Job Description PDF here, then run 'Sync GitHub Diff' to inspect exact Before/After lines before merging.",
    tip: "Click 'Commit Snapshot' anytime to save a named checkpoint before experimenting.",
  },
  {
    id: "studio-history",
    route: "/studio",
    query: "?tab=history",
    studioTab: "history",
    routeLabel: "Studio -> History",
    target: "studio-tabs",
    title: "7. Git-Style Resume Version Control (History)",
    body: "CommitCV automatically records a #hash snapshot whenever you sync GitHub, import LinkedIn, tailor a JD, or save manually. Inspect 'Diff vs Current' on any revision or click 'Checkout' to roll back cleanly.",
    tip: "Checking out an older commit saves a safety snapshot of your current edits automatically.",
  },
  {
    id: "tailor-page",
    route: "/tailor",
    routeLabel: "Tailor JD (/tailor)",
    target: "tailor-workspace",
    title: "8. Non-Destructive Job-Description Branching",
    body: "Paste a job posting here to re-rank your most relevant projects, align unlocked summary wording, and inspect live JD keyword match % against the actual compiled PDF text stream — without overwriting your master resume.",
    tip: "Any JD entered on / or in Studio pre-populates here automatically.",
  },
  {
    id: "settings-ai",
    route: "/settings",
    routeLabel: "Settings (/settings)",
    target: "settings-ai",
    title: "9. 3-Mode AI Routing, GitHub OAuth & Auto-PRs",
    body: "Switch seamlessly between 1) Hosted Default, 2) Bring Your Own Key (OpenAI, Claude, Gemini, Groq, OpenRouter in ephemeral localStorage), or 3) 100% private Local Ollama (localhost:11434/v1). Below, connect GitHub OAuth or copy the weekly Auto-PR GitHub Action.",
    tip: "That completes the full CommitCV workflow — click Finish Tour or End Tutorial to jump right in!",
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTutorial() {
  const router = useRouter();
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const closeTutorial = useCallback(() => {
    playTactileClick("toggle");
    setActive(false);
    setRect(null);
  }, []);

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0]!;

  // Start event listener & Esc key instant exit
  useEffect(() => {
    const onStart = () => {
      playTactileClick("success");
      setStepIdx(0);
      setActive(true);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && active) {
        closeTutorial();
      }
    };
    window.addEventListener("commitcv:start-tutorial", onStart);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("commitcv:start-tutorial", onStart);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active, closeTutorial]);

  // Navigate to step route/tab & locate target spotlight rect
  useEffect(() => {
    if (!active) return;

    const targetUrl = currentStep.route + (currentStep.query ?? "");
    if (pathname !== currentStep.route) {
      router.push(targetUrl);
    } else if (currentStep.studioTab) {
      window.dispatchEvent(new CustomEvent("commitcv:studio-tab", { detail: currentStep.studioTab }));
    }

    let cancelled = false;
    let attempts = 0;

    const measure = (scrollToTarget = false): boolean => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${currentStep.target}"]`);
      if (!el) return false;
      if (scrollToTarget) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        const pad = 6;
        setRect({
          top: Math.max(4, box.top - pad),
          left: Math.max(4, box.left - pad),
          width: box.width + pad * 2,
          height: box.height + pad * 2,
        });
        return true;
      }
      return false;
    };

    // Retry briefly after route transition finishes
    const timer = window.setInterval(() => {
      if (cancelled) return;
      attempts += 1;
      const found = measure(attempts === 1 || attempts === 3);
      if (found && currentStep.studioTab) {
        window.dispatchEvent(new CustomEvent("commitcv:studio-tab", { detail: currentStep.studioTab }));
      }
      if (found && attempts >= 4) {
        window.clearInterval(timer);
      } else if (attempts >= 24) {
        window.clearInterval(timer);
      }
    }, 120);

    const onReflow = () => {
      if (!cancelled) void measure(false);
    };
    window.addEventListener("scroll", onReflow, true);
    window.addEventListener("resize", onReflow);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("scroll", onReflow, true);
      window.removeEventListener("resize", onReflow);
    };
  }, [active, currentStep, pathname, router]);

  if (!active) return null;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <>
      {/* Dimmed Backdrop Spotlight around Active Element */}
      {rect ? (
        <div
          aria-hidden="true"
          style={{
            top: `${rect.top}px`,
            left: `${rect.left}px`,
            width: `${rect.width}px`,
            height: `${rect.height}px`,
          }}
          className="pointer-events-none fixed z-[80] rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(6,8,12,0.62),0_0_32px_rgba(245,158,11,0.45)] transition-all duration-300"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[80] bg-black/55 transition-opacity duration-200"
        />
      )}

      {/* Skeuomorphic Dialogue Console */}
      <aside
        role="dialog"
        aria-modal="false"
        aria-label="CommitCV Interactive Walkthrough"
        className="drawer-unfold fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[95] w-[calc(100vw-2rem)] max-w-md skeuo-panel rounded-2xl border border-amber-500/50 p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.92)] space-y-3.5"
      >
        {/* Top Hardware Header + Immediate End Tutorial Exit */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="led-jewel led-amber !h-2 !w-2 shrink-0" />
            <Compass className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
              Step {stepIdx + 1}/{TOUR_STEPS.length} · {currentStep.routeLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={closeTutorial}
            className="inline-flex items-center gap-1 rounded-lg border border-red-500/45 bg-red-500/15 px-2 py-1 font-mono text-[10px] font-bold uppercase text-red-200 hover:bg-red-500/25 transition-colors shrink-0"
            title="Exit guided tutorial immediately (Esc)"
          >
            <X className="h-3 w-3" />
            <span>End Tutorial</span>
          </button>
        </div>

        {/* Clickable Step Progress Bar */}
        <div className="grid grid-cols-9 gap-1">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playTactileClick("toggle");
                setStepIdx(idx);
              }}
              aria-label={`Jump to step ${idx + 1}: ${s.title}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIdx
                  ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.7)]"
                  : idx < stepIdx
                    ? "bg-emerald-400/75 hover:bg-emerald-300"
                    : "bg-zinc-700 hover:bg-zinc-600"
              }`}
            />
          ))}
        </div>

        {/* Step Dialogue Copy */}
        <div className="space-y-2">
          <h3 className="text-sm sm:text-base font-bold text-zinc-100 leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs text-zinc-300 leading-relaxed">{currentStep.body}</p>
        </div>

        {/* Key Insight Well */}
        <div className="skeuo-well rounded-xl px-3 py-2 flex items-start gap-2 text-[11px] text-amber-200/95">
          <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
          <span>{currentStep.tip}</span>
        </div>

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <TactileButton
            size="sm"
            disabled={isFirst}
            onClick={() => {
              playTactileClick("toggle");
              setStepIdx((prev) => Math.max(0, prev - 1));
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </TactileButton>

          <div className="flex items-center gap-2">
            <TactileButton size="sm" onClick={closeTutorial}>
              <span>End</span>
            </TactileButton>
            {isLast ? (
              <TactileButton size="sm" variant="emerald" onClick={closeTutorial}>
                <span>Finish Tour</span>
              </TactileButton>
            ) : (
              <TactileButton
                size="sm"
                variant="amber"
                onClick={() => {
                  playTactileClick("toggle");
                  setStepIdx((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1));
                }}
              >
                <span>Next Step</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </TactileButton>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
