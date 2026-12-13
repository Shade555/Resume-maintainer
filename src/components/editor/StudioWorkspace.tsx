"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  GitCompare,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { LinkedInDropzone } from "@/components/editor/LinkedInDropzone";
import { TypstPreviewDeck } from "@/components/preview/TypstPreviewDeck";
import { mergeLinkedInSeedIntoResume } from "@/lib/ingest/linkedin";
import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import type { Highlight, Resume, ResumePatch, ResumePatchItem } from "@/lib/schema/resume";
import { buildAIHeaders, loadDraftResume, saveDraftResume } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

type EditorTab =
  | "basics"
  | "work"
  | "projects"
  | "education"
  | "leadership"
  | "skills"
  | "certs"
  | "json";

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function SourceBadge({ source }: { source: Highlight["source"] }) {
  const styles: Record<Highlight["source"], string> = {
    github: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    ai: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    linkedin: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    manual: "bg-zinc-800 text-zinc-300 border-zinc-700",
  };
  const labels: Record<Highlight["source"], string> = {
    github: "GITHUB",
    ai: "AI DRAFT",
    linkedin: "LINKEDIN",
    manual: "HUMAN",
  };
  return (
    <span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${styles[source]}`}>
      {labels[source]}
    </span>
  );
}

function HighlightEditorRow({
  highlight,
  onToggleLock,
  onVerifyAndLock,
  onChangeText,
}: {
  highlight: Highlight;
  onToggleLock: () => void;
  onVerifyAndLock: () => void;
  onChangeText: (text: string) => void;
}) {
  const needsReview = Boolean(highlight.needsReview) && !highlight.locked && highlight.source !== "manual";
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 pl-8">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <SourceBadge source={highlight.source} />
          {highlight.evidence && (
            <span className="truncate max-w-[240px] font-mono text-[10px] text-zinc-500" title={highlight.evidence}>
              {highlight.evidence}
            </span>
          )}
        </div>
        {highlight.locked ? (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-emerald-300">
            <ShieldCheck className="h-2.5 w-2.5" />
            Verified · Locked
          </span>
        ) : needsReview ? (
          <button
            type="button"
            onClick={onVerifyAndLock}
            className="inline-flex items-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-amber-300 hover:bg-amber-500/25 transition-colors"
            title="Mark this drafted bullet verified and lock against future AI overwrites"
          >
            <Check className="h-2.5 w-2.5" />
            Needs Review · Verify &amp; Lock
          </button>
        ) : null}
      </div>

      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onToggleLock}
          title={
            highlight.locked
              ? "Locked: AI sync will never overwrite this bullet"
              : "Unlocked: AI sync may propose updates to this bullet"
          }
          className={`mt-1 shrink-0 rounded-md p-1.5 border transition-all ${
            highlight.locked
              ? "bg-amber-500/20 border-amber-500/60 text-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.3)]"
              : "bg-zinc-900 border-zinc-700 text-zinc-500 hover:text-zinc-300"
          }`}
        >
          {highlight.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
        </button>
        <textarea
          rows={2}
          value={highlight.text}
          onChange={(e) => onChangeText(e.target.value)}
          className="skeuo-input flex-1 rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-200 leading-relaxed"
        />
      </div>

      {highlight.claimWarning && !highlight.locked && (
        <div className="ml-8 flex items-start gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[10px] text-amber-200">
          <AlertTriangle className="h-3 w-3 text-amber-400 shrink-0 mt-0.5" />
          <span>{highlight.claimWarning}</span>
        </div>
      )}
    </div>
  );
}

export function StudioWorkspace() {
  const [resume, setResume] = useState<Resume>(DEFAULT_RESUME);
  const [activeTab, setActiveTab] = useState<EditorTab>("projects");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);

  const [diffLoading, setDiffLoading] = useState(false);
  const [patch, setPatch] = useState<ResumePatch | null>(null);
  const [diffError, setDiffError] = useState<string | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [publishedInfo, setPublishedInfo] = useState<{
    username: string;
    publicPdfUrl: string;
    badgeUrl: string;
  } | null>(null);
  const [copiedBadge, setCopiedBadge] = useState(false);

  useEffect(() => {
    const draft = loadDraftResume();
    setResume(draft);
    setJsonText(JSON.stringify(draft, null, 2));
  }, []);

  const updateResume = (next: Resume) => {
    setResume(next);
    saveDraftResume(next);
    setJsonText(JSON.stringify(next, null, 2));
    setJsonError(null);
  };

  const handleSyncGitHubDiff = async () => {
    setDiffLoading(true);
    setDiffError(null);
    setPatch(null);
    try {
      const res = await fetch("/api/ai/diff", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildAIHeaders(),
        },
        body: JSON.stringify({
          resume,
          githubUsername: resume.basics.github,
        }),
      });
      const json = (await res.json()) as { patch?: ResumePatch; error?: string };
      if (!res.ok || !json.patch) {
        throw new Error(json.error || "Diff check failed");
      }
      setPatch(json.patch);
      playTactileClick("success");
    } catch (err) {
      setDiffError(err instanceof Error ? err.message : "Failed to run GitHub diff");
    } finally {
      setDiffLoading(false);
    }
  };

  const applyPatchItem = (item: ResumePatchItem) => {
    const next: Resume = {
      ...resume,
      meta: { ...resume.meta, lastSyncedAt: new Date().toISOString() },
    };

    if (item.section === "projects" && item.newProject) {
      next.projects = [item.newProject, ...next.projects];
    } else if (item.section === "projects" && item.targetId && item.newHighlights) {
      next.projects = next.projects.map((p) => {
        if (p.id !== item.targetId) return p;
        const locked = p.highlights.filter((h) => h.locked);
        return { ...p, highlights: [...locked, ...item.newHighlights!] };
      });
    } else if (item.section === "work" && item.targetId && item.newHighlights) {
      next.work = next.work.map((w) => {
        if (w.id !== item.targetId) return w;
        const locked = w.highlights.filter((h) => h.locked);
        return { ...w, highlights: [...locked, ...item.newHighlights!] };
      });
    } else if (item.section === "skills" && item.newSkillKeywords) {
      const cat = item.newSkillKeywords.category;
      const existing = next.skills.find((s) => s.category.toLowerCase() === cat.toLowerCase());
      if (existing) {
        existing.keywords = Array.from(
          new Set([...existing.keywords, ...item.newSkillKeywords.keywords])
        );
      } else {
        next.skills = [
          ...next.skills,
          { id: `skill-${Date.now()}`, category: cat, keywords: item.newSkillKeywords.keywords },
        ];
      }
    } else if (item.section === "basics" && item.updatedSummary) {
      next.basics = { ...next.basics, summary: item.updatedSummary };
    }

    updateResume(next);
    if (patch) {
      setPatch({
        ...patch,
        items: patch.items.filter((i) => i.id !== item.id),
      });
    }
    playTactileClick("success");
  };

  const handlePublish = async (pdfBytes: Uint8Array) => {
    setPublishing(true);
    try {
      const username = (resume.basics.github || resume.basics.name || "developer")
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "");
      const res = await fetch("/api/resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          slug: "master",
          title: "Master Resume",
          resume,
          pdfBase64: uint8ToBase64(pdfBytes),
          isPublished: true,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        record?: { username: string; publicPdfUrl: string; badgeUrl: string };
        error?: string;
      };
      if (!res.ok || !json.record) {
        throw new Error(json.error || "Publish failed");
      }
      setPublishedInfo(json.record);
      playTactileClick("success");
    } catch (err) {
      setDiffError(err instanceof Error ? err.message : "Failed to publish live PDF");
    } finally {
      setPublishing(false);
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const badgeMarkdown = publishedInfo
    ? `[![Resume](${origin}${publishedInfo.badgeUrl})](${origin}${publishedInfo.publicPdfUrl})`
    : "";

  const allHighlights = [
    ...resume.work.flatMap((w) => w.highlights),
    ...resume.projects.flatMap((p) => p.highlights),
  ];
  const lockedCount = allHighlights.filter((h) => h.locked).length;
  const pendingReviewCount = allHighlights.filter(
    (h) => h.needsReview && !h.locked && h.source !== "manual"
  ).length;
  const claimWarningCount = allHighlights.filter(
    (h) => Boolean(h.claimWarning) && !h.locked
  ).length;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6 space-y-5">
      {/* Studio Header Bar */}
      <div className="skeuo-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="led-jewel led-emerald" />
            <h1 className="font-mono text-sm font-bold uppercase tracking-wider text-zinc-100">
              CommitCV Studio · Reviewable Resume Workbench
            </h1>
            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
              {lockedCount} Verified/Locked
            </span>
            {pendingReviewCount > 0 && (
              <span className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                {pendingReviewCount} Needs Review
              </span>
            )}
            {claimWarningCount > 0 && (
              <span className="rounded-md border border-red-500/40 bg-red-500/10 px-2 py-0.5 font-mono text-[10px] text-red-300">
                {claimWarningCount} Metric Check
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400">
            Verify code-mined drafts, add real metrics, and engage the lock latch so AI syncs never overwrite human-reviewed claims.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TactileButton
            variant="amber"
            size="sm"
            onClick={handleSyncGitHubDiff}
            disabled={diffLoading}
          >
            {diffLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{diffLoading ? "Checking GitHub..." : "Sync GitHub Diff"}</span>
          </TactileButton>
        </div>
      </div>

      {/* Published Live URL + README Badge Banner */}
      {publishedInfo && (
        <div className="skeuo-panel rounded-2xl p-4 border-emerald-500/40 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <span className="led-jewel led-emerald" />
              <span>Published Live Resume Endpoint Active</span>
            </div>
            <a
              href={publishedInfo.publicPdfUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-xs text-amber-300 underline"
            >
              {origin}
              {publishedInfo.publicPdfUrl}
            </a>
          </div>
          <div className="skeuo-well rounded-xl p-2.5 flex items-center justify-between gap-2">
            <code className="font-mono text-[11px] text-zinc-200 truncate">{badgeMarkdown}</code>
            <TactileButton
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(badgeMarkdown);
                setCopiedBadge(true);
                setTimeout(() => setCopiedBadge(false), 1800);
              }}
            >
              {copiedBadge ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedBadge ? "Copied" : "Copy README Badge"}</span>
            </TactileButton>
          </div>
        </div>
      )}

      {/* Diff Review Cards (when GitHub Sync finds updates) */}
      {diffError && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/50 px-4 py-2.5 text-xs text-red-200">
          {diffError}
        </div>
      )}

      {patch && (
        <div className="skeuo-panel rounded-2xl p-4 border-amber-500/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-amber-400" />
              <span className="font-mono text-xs font-bold uppercase text-amber-300">
                Proposed GitHub Sync Patch
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPatch(null)}
              className="text-zinc-400 hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-zinc-300">{patch.summary}</p>
          {patch.items.length === 0 ? (
            <p className="font-mono text-[11px] text-emerald-300">
              No pending changes needed — master resume matches latest GitHub signals.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {patch.items.map((item) => {
                const targetProject =
                  item.section === "projects" && item.targetId
                    ? resume.projects.find((p) => p.id === item.targetId)
                    : undefined;
                const targetWork =
                  item.section === "work" && item.targetId
                    ? resume.work.find((w) => w.id === item.targetId)
                    : undefined;
                const replacedHighlights =
                  targetProject?.highlights.filter((h) => !h.locked) ??
                  targetWork?.highlights.filter((h) => !h.locked) ??
                  [];
                return (
                  <div key={item.id} className="skeuo-well rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-zinc-100">{item.title}</span>
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                        {item.section} · {item.action}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">{item.reason}</p>

                    {/* Concrete Before / After Diff Lines */}
                    <div className="rounded-lg bg-black/50 border border-zinc-800/90 p-2 font-mono text-[10px] space-y-1">
                      {replacedHighlights.map((oldH) => (
                        <div key={oldH.id} className="text-red-300/90 leading-snug">
                          - {oldH.text}
                        </div>
                      ))}
                      {item.newProject && (
                        <>
                          <div className="text-emerald-300 font-semibold">
                            + Project: {item.newProject.name} [{item.newProject.techStack.join(", ")}]
                          </div>
                          {item.newProject.highlights.map((nh) => (
                            <div key={nh.id} className="text-emerald-300/90 leading-snug">
                              + {nh.text}
                            </div>
                          ))}
                        </>
                      )}
                      {item.newHighlights?.map((nh) => (
                        <div key={nh.id} className="space-y-0.5">
                          <div className="text-emerald-300/90 leading-snug">+ {nh.text}</div>
                          {nh.claimWarning && (
                            <div className="text-amber-300">! {nh.claimWarning}</div>
                          )}
                        </div>
                      ))}
                      {item.newSkillKeywords && (
                        <div className="text-emerald-300/90">
                          + {item.newSkillKeywords.category}: {item.newSkillKeywords.keywords.join(", ")}
                        </div>
                      )}
                      {item.updatedSummary && (
                        <>
                          {resume.basics.summary && (
                            <div className="text-red-300/90 leading-snug">- {resume.basics.summary}</div>
                          )}
                          <div className="text-emerald-300/90 leading-snug">+ {item.updatedSummary}</div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <TactileButton
                        size="sm"
                        variant="emerald"
                        onClick={() => applyPatchItem(item)}
                      >
                        <Check className="h-3 w-3" />
                        <span>Merge Patch</span>
                      </TactileButton>
                      <TactileButton
                        size="sm"
                        onClick={() =>
                          setPatch({
                            ...patch,
                            items: patch.items.filter((i) => i.id !== item.id),
                          })
                        }
                      >
                        Dismiss
                      </TactileButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Split-Screen Editor + Live Typst Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Editor Deck */}
        <div className="lg:col-span-5 space-y-4">
          <LinkedInDropzone
            onSeedImported={(seed) => {
              const merged = mergeLinkedInSeedIntoResume(resume, seed);
              updateResume(merged);
            }}
          />

          <div className="skeuo-panel rounded-2xl overflow-hidden">
            {/* Section Selector Keys */}
            <div className="skeuo-well m-3 rounded-xl p-1 grid grid-cols-4 sm:grid-cols-8 gap-1">
              {(
                [
                  ["basics", "Basics"],
                  ["work", "Work"],
                  ["projects", "Projects"],
                  ["education", "Edu"],
                  ["leadership", "Lead"],
                  ["skills", "Skills"],
                  ["certs", "Certs"],
                  ["json", "JSON"],
                ] as Array<[EditorTab, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playTactileClick("toggle");
                    setActiveTab(id);
                  }}
                  className={`rounded-lg py-1.5 font-mono text-[11px] font-semibold transition-all duration-200 ${
                    activeTab === id
                      ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 border border-zinc-600/70 shadow scale-[1.03]"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/35"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div key={activeTab} className="tab-panel-enter p-4 pt-1 space-y-4 max-h-[700px] overflow-y-auto">
              {/* BASICS */}
              {activeTab === "basics" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ["name", "Full Name"],
                      ["label", "Target Role / Headline"],
                      ["email", "Email"],
                      ["phone", "Phone"],
                      ["location", "Location"],
                      ["github", "GitHub Username"],
                      ["linkedin", "LinkedIn Handle"],
                      ["url", "Portfolio URL"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={resume.basics[field] ?? ""}
                        onChange={(e) =>
                          updateResume({
                            ...resume,
                            basics: { ...resume.basics, [field]: e.target.value },
                          })
                        }
                        className="skeuo-input w-full rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                      Optional Concise Summary
                    </label>
                    <textarea
                      rows={2}
                      value={resume.basics.summary ?? ""}
                      onChange={(e) =>
                        updateResume({
                          ...resume,
                          basics: { ...resume.basics, summary: e.target.value },
                        })
                      }
                      className="skeuo-input w-full rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                  </div>
                </div>
              )}

              {/* WORK EXPERIENCE */}
              {activeTab === "work" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-xs text-zinc-400">
                      {resume.work.length} position(s)
                    </span>
                    <TactileButton
                      size="sm"
                      onClick={() =>
                        updateResume({
                          ...resume,
                          work: [
                            {
                              id: `work-${Date.now()}`,
                              company: "New Company",
                              position: "Software Engineer",
                              location: "Remote",
                              startDate: "Jan 2025",
                              endDate: "Present",
                              highlights: [
                                {
                                  id: `wh-${Date.now()}`,
                                  text: "Engineered scalable service reducing API p95 latency.",
                                  source: "manual",
                                  locked: false,
                                },
                              ],
                            },
                            ...resume.work,
                          ],
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Role</span>
                    </TactileButton>
                  </div>

                  {resume.work.map((job, jobIdx) => (
                    <div key={job.id} className="skeuo-well rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={job.position}
                          onChange={(e) => {
                            const work = [...resume.work];
                            work[jobIdx] = { ...job, position: e.target.value };
                            updateResume({ ...resume, work });
                          }}
                          className="skeuo-input flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-100"
                          placeholder="Position"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateResume({
                              ...resume,
                              work: resume.work.filter((w) => w.id !== job.id),
                            })
                          }
                          className="text-zinc-500 hover:text-red-400 p-1"
                          title="Delete role"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={job.company}
                          onChange={(e) => {
                            const work = [...resume.work];
                            work[jobIdx] = { ...job, company: e.target.value };
                            updateResume({ ...resume, work });
                          }}
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                          placeholder="Company"
                        />
                        <input
                          value={job.startDate}
                          onChange={(e) => {
                            const work = [...resume.work];
                            work[jobIdx] = { ...job, startDate: e.target.value };
                            updateResume({ ...resume, work });
                          }}
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                          placeholder="Start"
                        />
                        <input
                          value={job.endDate}
                          onChange={(e) => {
                            const work = [...resume.work];
                            work[jobIdx] = { ...job, endDate: e.target.value };
                            updateResume({ ...resume, work });
                          }}
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                          placeholder="End"
                        />
                      </div>

                      {/* Bullet Provenance & Lock Latches */}
                      <div className="space-y-3 pt-1">
                        {job.highlights.map((h, hIdx) => (
                          <HighlightEditorRow
                            key={h.id}
                            highlight={h}
                            onToggleLock={() => {
                              playTactileClick("latch");
                              const work = [...resume.work];
                              const highlights = [...job.highlights];
                              highlights[hIdx] = {
                                ...h,
                                locked: !h.locked,
                                ...(!h.locked ? { needsReview: false } : {}),
                              };
                              work[jobIdx] = { ...job, highlights };
                              updateResume({ ...resume, work });
                            }}
                            onVerifyAndLock={() => {
                              playTactileClick("success");
                              const work = [...resume.work];
                              const highlights = [...job.highlights];
                              highlights[hIdx] = {
                                ...h,
                                locked: true,
                                needsReview: false,
                                claimWarning: undefined,
                              };
                              work[jobIdx] = { ...job, highlights };
                              updateResume({ ...resume, work });
                            }}
                            onChangeText={(text) => {
                              const work = [...resume.work];
                              const highlights = [...job.highlights];
                              highlights[hIdx] = {
                                ...h,
                                text,
                                source: "manual",
                                evidence: "Human-edited",
                                needsReview: false,
                                claimWarning: undefined,
                              };
                              work[jobIdx] = { ...job, highlights };
                              updateResume({ ...resume, work });
                            }}
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const work = [...resume.work];
                            work[jobIdx] = {
                              ...job,
                              highlights: [
                                ...job.highlights,
                                {
                                  id: `wh-${Date.now()}`,
                                  text: "Delivered measurable impact by...",
                                  source: "manual",
                                  locked: false,
                                },
                              ],
                            };
                            updateResume({ ...resume, work });
                          }}
                          className="font-mono text-[10px] text-amber-400 hover:underline"
                        >
                          + Add Bullet
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* PROJECTS */}
              {activeTab === "projects" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-xs text-zinc-400">
                      {resume.projects.filter((p) => p.visible).length}/{resume.projects.length} visible
                    </span>
                    <TactileButton
                      size="sm"
                      onClick={() =>
                        updateResume({
                          ...resume,
                          projects: [
                            {
                              id: `proj-${Date.now()}`,
                              name: "New Project",
                              url: "https://github.com/",
                              techStack: ["TypeScript"],
                              visible: true,
                              highlights: [
                                {
                                  id: `ph-${Date.now()}`,
                                  text: "Built a high-throughput tool solving...",
                                  source: "manual",
                                  locked: false,
                                },
                              ],
                            },
                            ...resume.projects,
                          ],
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Project</span>
                    </TactileButton>
                  </div>

                  {resume.projects.map((proj, pIdx) => (
                    <div key={proj.id} className="skeuo-well rounded-xl p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={proj.name}
                          onChange={(e) => {
                            const projects = [...resume.projects];
                            projects[pIdx] = { ...proj, name: e.target.value };
                            updateResume({ ...resume, projects });
                          }}
                          className="skeuo-input flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-200"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            playTactileClick("toggle");
                            const projects = [...resume.projects];
                            projects[pIdx] = { ...proj, visible: !proj.visible };
                            updateResume({ ...resume, projects });
                          }}
                          title={proj.visible ? "Hide from PDF" : "Show on PDF"}
                          className="p-1 text-zinc-400 hover:text-amber-300"
                        >
                          {proj.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateResume({
                              ...resume,
                              projects: resume.projects.filter((p) => p.id !== proj.id),
                            })
                          }
                          className="p-1 text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <input
                        value={proj.subtitle ?? ""}
                        onChange={(e) => {
                          const projects = [...resume.projects];
                          projects[pIdx] = { ...proj, subtitle: e.target.value };
                          updateResume({ ...resume, projects });
                        }}
                        className="skeuo-input w-full rounded-lg px-2.5 py-1 text-[11px] text-zinc-200"
                        placeholder="Concise subtitle (e.g. AI-Powered Mock Interview Platform)"
                      />

                      <input
                        value={proj.techStack.join(", ")}
                        onChange={(e) => {
                          const projects = [...resume.projects];
                          projects[pIdx] = {
                            ...proj,
                            techStack: e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          };
                          updateResume({ ...resume, projects });
                        }}
                        className="skeuo-input w-full rounded-lg px-2.5 py-1 font-mono text-[11px] text-zinc-300"
                        placeholder="Tech stack (comma-separated)"
                      />

                      <div className="space-y-3">
                        {proj.highlights.map((h, hIdx) => (
                          <HighlightEditorRow
                            key={h.id}
                            highlight={h}
                            onToggleLock={() => {
                              playTactileClick("latch");
                              const projects = [...resume.projects];
                              const highlights = [...proj.highlights];
                              highlights[hIdx] = {
                                ...h,
                                locked: !h.locked,
                                ...(!h.locked ? { needsReview: false } : {}),
                              };
                              projects[pIdx] = { ...proj, highlights };
                              updateResume({ ...resume, projects });
                            }}
                            onVerifyAndLock={() => {
                              playTactileClick("success");
                              const projects = [...resume.projects];
                              const highlights = [...proj.highlights];
                              highlights[hIdx] = {
                                ...h,
                                locked: true,
                                needsReview: false,
                                claimWarning: undefined,
                              };
                              projects[pIdx] = { ...proj, highlights };
                              updateResume({ ...resume, projects });
                            }}
                            onChangeText={(text) => {
                              const projects = [...resume.projects];
                              const highlights = [...proj.highlights];
                              highlights[hIdx] = {
                                ...h,
                                text,
                                source: "manual",
                                evidence: "Human-edited",
                                needsReview: false,
                                claimWarning: undefined,
                              };
                              projects[pIdx] = { ...proj, highlights };
                              updateResume({ ...resume, projects });
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* EDUCATION */}
              {activeTab === "education" && (
                <div className="space-y-3">
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      updateResume({
                        ...resume,
                        education: [
                          ...resume.education,
                          {
                            id: `edu-${Date.now()}`,
                            institution: "University Name",
                            studyType: "B.S.",
                            area: "Computer Science",
                            startDate: "2020",
                            endDate: "2024",
                          },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Education</span>
                  </TactileButton>

                  {resume.education.map((edu, idx) => (
                    <div key={edu.id} className="skeuo-well rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={edu.institution}
                          onChange={(e) => {
                            const education = [...resume.education];
                            education[idx] = { ...edu, institution: e.target.value };
                            updateResume({ ...resume, education });
                          }}
                          className="skeuo-input flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateResume({
                              ...resume,
                              education: resume.education.filter((e) => e.id !== edu.id),
                            })
                          }
                          className="text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={edu.studyType}
                          onChange={(e) => {
                            const education = [...resume.education];
                            education[idx] = { ...edu, studyType: e.target.value };
                            updateResume({ ...resume, education });
                          }}
                          placeholder="Degree (e.g. B.S.)"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={edu.area}
                          onChange={(e) => {
                            const education = [...resume.education];
                            education[idx] = { ...edu, area: e.target.value };
                            updateResume({ ...resume, education });
                          }}
                          placeholder="Major / Area"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={edu.startDate}
                          onChange={(e) => {
                            const education = [...resume.education];
                            education[idx] = { ...edu, startDate: e.target.value };
                            updateResume({ ...resume, education });
                          }}
                          placeholder="Start"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={edu.endDate}
                          onChange={(e) => {
                            const education = [...resume.education];
                            education[idx] = { ...edu, endDate: e.target.value };
                            updateResume({ ...resume, education });
                          }}
                          placeholder="End"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={edu.gpa ?? ""}
                          onChange={(e) => {
                            const education = [...resume.education];
                            education[idx] = { ...edu, gpa: e.target.value };
                            updateResume({ ...resume, education });
                          }}
                          placeholder="GPA / CGPA (e.g. 8.85)"
                          className="skeuo-input col-span-2 rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* LEADERSHIP & ACTIVITIES */}
              {activeTab === "leadership" && (
                <div className="space-y-3">
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      updateResume({
                        ...resume,
                        leadership: [
                          ...(resume.leadership ?? []),
                          {
                            id: `lead-${Date.now()}`,
                            role: "Technical Lead",
                            organization: "Developer Community / Organization",
                            startDate: "2025",
                            endDate: "Present",
                            description: "Led technical initiatives, architecture reviews, and member workshops.",
                          },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Leadership Role</span>
                  </TactileButton>

                  {(resume.leadership ?? []).map((item, idx) => (
                    <div key={item.id} className="skeuo-well rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={item.role}
                          onChange={(e) => {
                            const leadership = [...(resume.leadership ?? [])];
                            leadership[idx] = { ...item, role: e.target.value };
                            updateResume({ ...resume, leadership });
                          }}
                          placeholder="Role (e.g. Technical Head)"
                          className="skeuo-input flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateResume({
                              ...resume,
                              leadership: (resume.leadership ?? []).filter((l) => l.id !== item.id),
                            })
                          }
                          className="text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={item.organization}
                          onChange={(e) => {
                            const leadership = [...(resume.leadership ?? [])];
                            leadership[idx] = { ...item, organization: e.target.value };
                            updateResume({ ...resume, leadership });
                          }}
                          placeholder="Organization"
                          className="skeuo-input col-span-1 rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={item.startDate}
                          onChange={(e) => {
                            const leadership = [...(resume.leadership ?? [])];
                            leadership[idx] = { ...item, startDate: e.target.value };
                            updateResume({ ...resume, leadership });
                          }}
                          placeholder="Start"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={item.endDate}
                          onChange={(e) => {
                            const leadership = [...(resume.leadership ?? [])];
                            leadership[idx] = { ...item, endDate: e.target.value };
                            updateResume({ ...resume, leadership });
                          }}
                          placeholder="End"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) => {
                          const leadership = [...(resume.leadership ?? [])];
                          leadership[idx] = { ...item, description: e.target.value };
                          updateResume({ ...resume, leadership });
                        }}
                        placeholder="Impact & activities description"
                        className="skeuo-input w-full rounded-lg px-2.5 py-1.5 text-[11px] text-zinc-200"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* CERTIFICATIONS & ACHIEVEMENTS */}
              {activeTab === "certs" && (
                <div className="space-y-3">
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      updateResume({
                        ...resume,
                        achievements: [
                          ...resume.achievements,
                          {
                            id: `ach-${Date.now()}`,
                            title: "Certification / Honor Title",
                            issuer: "Issuing Organization",
                            date: "2026",
                          },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Certification</span>
                  </TactileButton>

                  {resume.achievements.map((cert, idx) => (
                    <div key={cert.id} className="skeuo-well rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={cert.title}
                          onChange={(e) => {
                            const achievements = [...resume.achievements];
                            achievements[idx] = { ...cert, title: e.target.value };
                            updateResume({ ...resume, achievements });
                          }}
                          placeholder="Certification or Award"
                          className="skeuo-input flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateResume({
                              ...resume,
                              achievements: resume.achievements.filter((a) => a.id !== cert.id),
                            })
                          }
                          className="text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={cert.issuer ?? ""}
                          onChange={(e) => {
                            const achievements = [...resume.achievements];
                            achievements[idx] = { ...cert, issuer: e.target.value };
                            updateResume({ ...resume, achievements });
                          }}
                          placeholder="Issuer (optional)"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                        <input
                          value={cert.date ?? ""}
                          onChange={(e) => {
                            const achievements = [...resume.achievements];
                            achievements[idx] = { ...cert, date: e.target.value };
                            updateResume({ ...resume, achievements });
                          }}
                          placeholder="Year / Date"
                          className="skeuo-input rounded-lg px-2 py-1 text-[11px] text-zinc-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* SKILLS */}
              {activeTab === "skills" && (
                <div className="space-y-3">
                  <TactileButton
                    size="sm"
                    onClick={() =>
                      updateResume({
                        ...resume,
                        skills: [
                          ...resume.skills,
                          { id: `skill-${Date.now()}`, category: "New Category", keywords: [] },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Skill Group</span>
                  </TactileButton>

                  {resume.skills.map((cat, idx) => (
                    <div key={cat.id} className="skeuo-well rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={cat.category}
                          onChange={(e) => {
                            const skills = [...resume.skills];
                            skills[idx] = { ...cat, category: e.target.value };
                            updateResume({ ...resume, skills });
                          }}
                          className="skeuo-input flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateResume({
                              ...resume,
                              skills: resume.skills.filter((s) => s.id !== cat.id),
                            })
                          }
                          className="text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={cat.keywords.join(", ")}
                        onChange={(e) => {
                          const skills = [...resume.skills];
                          skills[idx] = {
                            ...cat,
                            keywords: e.target.value
                              .split(",")
                              .map((k) => k.trim())
                              .filter(Boolean),
                          };
                          updateResume({ ...resume, skills });
                        }}
                        className="skeuo-input w-full rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-zinc-200"
                        placeholder="Comma-separated skills"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* RAW CANONICAL JSON */}
              {activeTab === "json" && (
                <div className="space-y-2">
                  <textarea
                    rows={22}
                    value={jsonText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setJsonText(val);
                      try {
                        const parsed = JSON.parse(val) as Resume;
                        setResume(parsed);
                        saveDraftResume(parsed);
                        setJsonError(null);
                      } catch (err) {
                        setJsonError(err instanceof Error ? err.message : "Invalid JSON");
                      }
                    }}
                    className="skeuo-input w-full rounded-xl p-3 font-mono text-[11px] text-emerald-300 leading-relaxed"
                  />
                  {jsonError && <p className="font-mono text-[11px] text-red-400">{jsonError}</p>}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Preview Deck */}
        <div className="lg:col-span-7">
          <TypstPreviewDeck
            resume={resume}
            onChangeResume={updateResume}
            onPublish={handlePublish}
            publishing={publishing}
          />
        </div>
      </div>
    </div>
  );
}
