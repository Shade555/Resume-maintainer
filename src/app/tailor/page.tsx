"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, GitBranch, Loader2, Save, Sparkles, Target, Upload } from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { TypstPreviewDeck } from "@/components/preview/TypstPreviewDeck";
import { extractJobDescriptionFromFile } from "@/lib/pdf/extract-jd";
import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import type { Resume, TailorAnalysis } from "@/lib/schema/resume";
import {
  buildAIHeaders,
  commitResumeSnapshot,
  loadDraftResume,
  loadInitialJobDescription,
  saveInitialJobDescription,
} from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

export default function TailorPage() {
  const [masterResume, setMasterResume] = useState<Resume>(DEFAULT_RESUME);
  const [variantResume, setVariantResume] = useState<Resume>(DEFAULT_RESUME);
  const [variantName, setVariantName] = useState("tailored-swe");
  const [jobDescription, setJobDescription] = useState(
    "We are seeking a Senior Full-Stack & Systems Engineer experienced in TypeScript, Next.js, PostgreSQL, Docker, WebAssembly, and CI/CD automation (GitHub Actions) to build low-latency developer tools."
  );
  const [loading, setLoading] = useState(false);
  const [parsingJdPdf, setParsingJdPdf] = useState(false);
  const [jdFileNote, setJdFileNote] = useState<string | null>(null);
  const jdFileInputRef = useRef<HTMLInputElement | null>(null);
  const [analysis, setAnalysis] = useState<TailorAnalysis | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const draft = loadDraftResume();
    setMasterResume(draft);
    setVariantResume(draft);
    const initial = loadInitialJobDescription();
    if (initial) {
      setJobDescription(initial);
    }
  }, []);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/ai/tailor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildAIHeaders(),
        },
        body: JSON.stringify({
          resume: masterResume,
          jobDescription,
        }),
      });
      const json = (await res.json()) as { analysis?: TailorAnalysis; error?: string };
      if (!res.ok || !json.analysis) {
        throw new Error(json.error || "Tailor analysis failed");
      }
      setAnalysis(json.analysis);

      // Apply non-destructive project reordering & optional summary onto variant branch
      const orderMap = new Map(json.analysis.reorderedProjectIds.map((id, idx) => [id, idx]));
      const reorderedProjects = [...masterResume.projects].sort((a, b) => {
        const ai = orderMap.get(a.id) ?? 999;
        const bi = orderMap.get(b.id) ?? 999;
        return ai - bi;
      });

      const nextVariant: Resume = {
        ...masterResume,
        basics: {
          ...masterResume.basics,
          summary: json.analysis.tailoredSummary ?? masterResume.basics.summary,
        },
        projects: reorderedProjects,
      };

      // Apply suggested bullet refinements only on unlocked bullets
      for (const sug of json.analysis.suggestedBulletUpdates) {
        if (sug.section === "projects") {
          nextVariant.projects = nextVariant.projects.map((p) =>
            p.id !== sug.entryId
              ? p
              : {
                  ...p,
                  highlights: p.highlights.map((h) =>
                    h.id === sug.highlightId && !h.locked ? { ...h, text: sug.suggestedText, source: "ai" } : h
                  ),
                }
          );
        } else if (sug.section === "work") {
          nextVariant.work = nextVariant.work.map((w) =>
            w.id !== sug.entryId
              ? w
              : {
                  ...w,
                  highlights: w.highlights.map((h) =>
                    h.id === sug.highlightId && !h.locked ? { ...h, text: sug.suggestedText, source: "ai" } : h
                  ),
                }
          );
        }
      }

      setVariantResume(nextVariant);
      commitResumeSnapshot(nextVariant, {
        trigger: "tailor-jd",
        message: `Tailored for JD (${json.analysis.matchScore}% keyword match)`,
      });
      playTactileClick("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to tailor");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVariantBranch = async () => {
    setSavedMsg(null);
    const slug = variantName.toLowerCase().replace(/[^a-z0-9-]+/g, "-") || "tailored";
    const res = await fetch("/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: variantResume.basics.github || "local-developer",
        slug,
        title: `Variant: ${variantName}`,
        resume: variantResume,
        isPublished: false,
      }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (json.ok) {
      commitResumeSnapshot(variantResume, {
        trigger: "tailor-jd",
        message: `Saved tailored branch "${slug}"`,
      });
      playTactileClick("success");
      setSavedMsg(`Saved branch "${slug}" without mutating your master resume (added to Studio History).`);
    } else {
      setError(json.error || "Failed to save variant");
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6 space-y-6">
      <div className="skeuo-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-amber-400" />
            <h1 className="font-mono text-sm font-bold uppercase tracking-wider text-zinc-100">
              Job-Description Branching · Non-Destructive Tailoring
            </h1>
          </div>
          <p className="text-xs text-zinc-400">
            Re-ranks projects, optimizes unlocked bullets, and checks JD keyword overlap in the compiled PDF text stream without modifying <code className="font-mono text-zinc-200">master</code>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            value={variantName}
            onChange={(e) => setVariantName(e.target.value)}
            placeholder="branch-name"
            className="skeuo-input rounded-lg px-3 py-1.5 font-mono text-xs text-amber-300 w-40"
          />
          <TactileButton size="sm" onClick={handleSaveVariantBranch}>
            <Save className="h-3.5 w-3.5" />
            <span>Save Branch</span>
          </TactileButton>
        </div>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      <div data-tour="tailor-workspace" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: JD Input & Match Telemetry */}
        <div className="lg:col-span-5 space-y-5">
          <div className="skeuo-panel rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
                Target Job Description
              </label>
              <div>
                <input
                  ref={jdFileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setParsingJdPdf(true);
                    setError(null);
                    setJdFileNote(null);
                    try {
                      const { text, pageCount } = await extractJobDescriptionFromFile(file);
                      setJobDescription(text);
                      saveInitialJobDescription(text);
                      setJdFileNote(`Loaded ${file.name}${pageCount ? ` (${pageCount}p)` : ""}`);
                      playTactileClick("success");
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Failed to parse JD file");
                    } finally {
                      setParsingJdPdf(false);
                    }
                  }}
                />
                <TactileButton
                  size="sm"
                  type="button"
                  disabled={parsingJdPdf}
                  onClick={() => jdFileInputRef.current?.click()}
                >
                  {parsingJdPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-amber-400" />
                  )}
                  <span>{parsingJdPdf ? "Reading PDF..." : "Upload JD PDF"}</span>
                </TactileButton>
              </div>
            </div>
            {jdFileNote && (
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-300">
                <FileText className="h-3 w-3 shrink-0" />
                <span>{jdFileNote}</span>
              </div>
            )}
            <textarea
              rows={9}
              value={jobDescription}
              onChange={(e) => {
                setJobDescription(e.target.value);
                saveInitialJobDescription(e.target.value);
              }}
              placeholder="Paste the full job description here..."
              className="skeuo-input w-full rounded-xl p-3 text-xs text-zinc-200 leading-relaxed"
            />
            <TactileButton
              variant="amber"
              className="w-full"
              onClick={handleAnalyze}
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Target className="h-4 w-4" />
              )}
              <span>{loading ? "Tailoring Branch..." : "Tailor Variant & Score Keywords"}</span>
            </TactileButton>
          </div>

          {analysis && (
            <div className="skeuo-panel rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span className="font-mono text-xs font-bold uppercase text-zinc-200">
                    JD Alignment Telemetry
                  </span>
                </div>
                <div className="skeuo-well rounded-lg px-3 py-1 font-mono text-sm font-bold text-amber-300">
                  {analysis.matchScore}% Match
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase text-emerald-400">
                  Matched Keywords ({analysis.matchedKeywords.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] text-emerald-300"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              {analysis.missingKeywords.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase text-amber-400">
                    Missing / Consider Surfacing ({analysis.missingKeywords.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded-md bg-zinc-800 border border-zinc-700 px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Variant Live Typst Preview + JD X-Ray */}
        <div className="lg:col-span-7">
          <TypstPreviewDeck
            resume={variantResume}
            onChangeResume={setVariantResume}
            jobDescription={jobDescription}
          />
        </div>
      </div>
    </div>
  );
}
