"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  Loader2,
  Minimize2,
  ScanLine,
  Sparkles,
  UploadCloud,
  Wand2,
} from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import {
  type AtsXrayReport,
  renderPdfBytesToCanvases,
  runAtsXrayAnalysis,
} from "@/lib/pdf/ats-xray";
import {
  buildResumeClipboardHtml,
  exportResumeToDocxBlob,
} from "@/lib/pdf/export-docx";
import { exportResumeToLatex } from "@/lib/pdf/export-latex";
import { compileResumeToPdf, TIGHT_FIT_STEPS } from "@/lib/pdf/typst-compiler";
import type { Resume, ResumeTheme } from "@/lib/schema/resume";
import { buildAIHeaders } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

interface TypstPreviewDeckProps {
  resume: Resume;
  onChangeResume?: (next: Resume) => void;
  jobDescription?: string;
  onCompiledPdf?: (pdfBytes: Uint8Array) => void;
  onPublish?: (pdfBytes: Uint8Array) => Promise<void>;
  publishing?: boolean;
  compactHeader?: boolean;
}

const THEMES: Array<{ id: ResumeTheme; label: string }> = [
  { id: "ats-2026", label: "ATS 2026 ★" },
  { id: "classic-academic", label: "Academic" },
  { id: "jake-ats", label: "Jake ATS" },
  { id: "minimal-mono", label: "Minimal Mono" },
  { id: "compact-tech", label: "Compact Tech" },
];

export function TypstPreviewDeck({
  resume,
  onChangeResume,
  jobDescription,
  onCompiledPdf,
  onPublish,
  publishing = false,
  compactHeader = false,
}: TypstPreviewDeckProps) {
  const [viewMode, setViewMode] = useState<"pdf" | "xray">("pdf");
  const [compiling, setCompiling] = useState(false);
  const [fitting, setFitting] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingGoogleDocs, setExportingGoogleDocs] = useState(false);
  const [googleDocsState, setGoogleDocsState] = useState<{
    kind: "created" | "connect" | "manual";
    docUrl?: string;
    authUrl?: string;
    fileName?: string;
    clipboardCopied?: boolean;
  } | null>(null);
  const [cloningTemplate, setCloningTemplate] = useState(false);
  const [templateDragging, setTemplateDragging] = useState(false);
  const [compileMs, setCompileMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [xray, setXray] = useState<AtsXrayReport | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [fitNote, setFitNote] = useState<string | null>(null);

  const canvas1Ref = useRef<HTMLCanvasElement | null>(null);
  const canvas2Ref = useRef<HTMLCanvasElement | null>(null);
  const templatePdfInputRef = useRef<HTMLInputElement | null>(null);
  const compileSeqRef = useRef(0);

  const runCompile = useCallback(async () => {
    const seq = ++compileSeqRef.current;
    setCompiling(true);
    setError(null);
    try {
      const compiled = await compileResumeToPdf(resume);
      if (seq !== compileSeqRef.current) return;

      const report = await runAtsXrayAnalysis(compiled.pdfBytes, resume, jobDescription);
      if (seq !== compileSeqRef.current) return;

      setPdfBytes(compiled.pdfBytes);
      setCompileMs(compiled.compileMs);
      setXray(report);
      setPageCount(report.pageCount);
      onCompiledPdf?.(compiled.pdfBytes);
    } catch (err) {
      if (seq !== compileSeqRef.current) return;
      setError(err instanceof Error ? err.message : "Typst WASM compile error");
    } finally {
      if (seq === compileSeqRef.current) {
        setCompiling(false);
      }
    }
  }, [resume, jobDescription, onCompiledPdf]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void runCompile();
    }, 180);
    return () => clearTimeout(timer);
  }, [runCompile]);

  useEffect(() => {
    if (!pdfBytes || viewMode !== "pdf") return;
    let cancelled = false;
    const targets: HTMLCanvasElement[] = [];
    if (canvas1Ref.current) targets.push(canvas1Ref.current);
    if (pageCount > 1 && canvas2Ref.current) targets.push(canvas2Ref.current);
    if (targets.length === 0) return;

    void renderPdfBytesToCanvases(pdfBytes, targets, 1.5, () => cancelled).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, viewMode, pageCount]);

  const handleAutoFitOnePage = async () => {
    setFitting(true);
    setFitNote(null);
    try {
      // Step (a): Tighten Typst layout overrides within readable bounds
      for (let i = 1; i < TIGHT_FIT_STEPS.length; i++) {
        const step = TIGHT_FIT_STEPS[i]!;
        const attempt = await compileResumeToPdf(resume, step);
        const report = await runAtsXrayAnalysis(attempt.pdfBytes, resume, jobDescription);
        if (report.pageCount === 1) {
          onChangeResume?.({
            ...resume,
            meta: {
              ...resume.meta,
              layoutOverrides: step,
            },
          });
          setFitNote(`Fitted to 1 page via Typst layout tightening (${step.fontSize}pt).`);
          playTactileClick("success");
          return;
        }
      }

      // Step (b): Invoke AI bullet condense if layout tightening alone wasn't enough
      const res = await fetch("/api/ai/trim", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...buildAIHeaders(),
        },
        body: JSON.stringify({
          resume: {
            ...resume,
            meta: {
              ...resume.meta,
              layoutOverrides: TIGHT_FIT_STEPS[1],
            },
          },
        }),
      });
      const json = (await res.json()) as { resume?: Resume; notes?: string; error?: string };
      if (json.resume) {
        onChangeResume?.(json.resume);
        setFitNote(json.notes || "Condensed unlocked bullets to fit 1 page.");
        playTactileClick("success");
      } else {
        setFitNote(json.error || "Unable to condense further without unlocking bullets.");
      }
    } catch (err) {
      setFitNote(err instanceof Error ? err.message : "Auto-fit failed");
    } finally {
      setFitting(false);
    }
  };

  const downloadPdf = () => {
    if (!pdfBytes) return;
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (resume.basics.name || resume.basics.github || "resume")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${slug}-resume.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadLatex = () => {
    const tex = exportResumeToLatex(resume);
    const blob = new Blob([tex], { type: "application/x-tex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (resume.basics.name || resume.basics.github || "resume")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${slug}-resume.tex`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadDocx = async (): Promise<string | null> => {
    setExportingDocx(true);
    try {
      const blob = await exportResumeToDocxBlob(resume);
      const slug = (resume.basics.name || resume.basics.github || "resume")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      const fileName = `${slug}-resume.docx`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      setFitNote(`Exported editable Word document (${fileName}) with native right-tabs & paragraph rules.`);
      playTactileClick("success");
      return fileName;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate Word (.docx) file");
      return null;
    } finally {
      setExportingDocx(false);
    }
  };

  const handleEditInGoogleDocs = async () => {
    setExportingGoogleDocs(true);
    setError(null);
    setFitNote(null);

    try {
      const returnTo = typeof window !== "undefined" ? window.location.pathname : "/studio";
      const res = await fetch("/api/export/google-docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, returnTo }),
      });
      const json = (await res.json()) as {
        url?: string;
        name?: string;
        code?: string;
        authUrl?: string;
        error?: string;
      };

      if (res.ok && json.url) {
        playTactileClick("success");
        setGoogleDocsState({ kind: "created", docUrl: json.url });
        setFitNote(`Created native Google Doc "${json.name || "Resume"}" in your Drive.`);
        window.open(json.url, "_blank", "noopener,noreferrer");
        return;
      }

      if (res.status === 401 && json.authUrl) {
        setGoogleDocsState({ kind: "connect", authUrl: json.authUrl });
        return;
      }

      // Google OAuth not configured in .env: stay on CommitCV (do NOT open a blank doc!),
      // copy rich-text HTML to clipboard + download clean .docx + offer Drive Upload / Ctrl+V options
      let clipboardCopied = false;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard && typeof ClipboardItem !== "undefined") {
          const html = buildResumeClipboardHtml(resume);
          const plain = xray?.rawText || `${resume.basics.name}\n${resume.basics.summary || ""}`;
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/html": new Blob([html], { type: "text/html" }),
              "text/plain": new Blob([plain], { type: "text/plain" }),
            }),
          ]);
          clipboardCopied = true;
        }
      } catch {
        clipboardCopied = false;
      }

      const fileName = await downloadDocx();
      setGoogleDocsState({
        kind: "manual",
        fileName: fileName ?? undefined,
        clipboardCopied,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to prepare Google Docs export");
    } finally {
      setExportingGoogleDocs(false);
    }
  };

  const handleClonePdfTemplate = async (file: File) => {
    if (!onChangeResume) return;
    setCloningTemplate(true);
    setFitNote(null);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/templates/from-pdf", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        typstSource?: string;
        spec?: { summaryText: string };
        error?: string;
      };
      if (!res.ok || !json.typstSource) {
        throw new Error(json.error || "Could not clone format from PDF");
      }
      onChangeResume({
        ...resume,
        meta: {
          ...resume.meta,
          theme: "custom",
          customTemplateTypst: json.typstSource,
          customTemplateName: file.name,
          layoutOverrides: undefined,
        },
      });
      setFitNote(
        `Cloned custom layout from ${file.name}${json.spec?.summaryText ? ` (${json.spec.summaryText})` : ""}.`
      );
      playTactileClick("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF template cloning failed");
    } finally {
      setCloningTemplate(false);
    }
  };

  const atsPassedCount = xray?.checks.filter((c) => c.passed).length ?? 0;
  const atsTotalCount = xray?.checks.length ?? 6;

  return (
    <div className="skeuo-panel rounded-2xl overflow-hidden flex flex-col">
      {/* Hardware Instrument Deck Header */}
      <div className="border-b border-zinc-800/90 bg-[#1c2028] px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Status Telemetry LEDs */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="skeuo-well flex items-center gap-2 rounded-lg px-2.5 py-1 font-mono text-[11px]">
              <span
                className={`led-jewel !h-2 !w-2 ${
                  compiling ? "led-amber animate-pulse" : error ? "led-red" : "led-emerald"
                }`}
              />
              <span className="text-zinc-200">
                {compiling ? "COMPILING" : compileMs !== null ? `${compileMs}ms WASM` : "READY"}
              </span>
            </div>

            <div className="skeuo-well flex items-center gap-2 rounded-lg px-2.5 py-1 font-mono text-[11px]">
              <span
                className={`led-jewel !h-2 !w-2 ${pageCount === 1 ? "led-emerald" : "led-amber"}`}
              />
              <span className={pageCount === 1 ? "text-emerald-300" : "text-amber-300"}>
                {pageCount === 1 ? "1/1 PAGE FIT" : `${pageCount} PAGES`}
              </span>
            </div>

            {xray && (
              <div className="skeuo-well hidden sm:flex items-center gap-2 rounded-lg px-2.5 py-1 font-mono text-[11px]">
                <span
                  className={`led-jewel !h-2 !w-2 ${
                    atsPassedCount === atsTotalCount ? "led-emerald" : "led-amber"
                  }`}
                />
                <span className="text-zinc-300">
                  ATS {atsPassedCount}/{atsTotalCount}
                </span>
              </div>
            )}
          </div>

          {/* Visual PDF / ATS X-Ray Rocker Switch */}
          <div className="skeuo-well flex items-center rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                playTactileClick("toggle");
                setViewMode("pdf");
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                viewMode === "pdf"
                  ? "bg-gradient-to-b from-[#343946] to-[#232731] text-zinc-100 border border-zinc-600/60 shadow"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Visual PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTactileClick("toggle");
                setViewMode("xray");
              }}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                viewMode === "xray"
                  ? "bg-gradient-to-b from-amber-500/25 to-amber-600/15 text-amber-300 border border-amber-500/50 shadow"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>ATS X-Ray</span>
            </button>
          </div>
        </div>

        {/* Second Toolbar Row: Template Selector + Export Keys */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!compactHeader && onChangeResume ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={templatePdfInputRef}
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleClonePdfTemplate(file);
                  e.target.value = "";
                }}
              />

              <div className="skeuo-well flex flex-wrap items-center rounded-lg p-0.5 gap-0.5">
                {[
                  ...THEMES,
                  ...(resume.meta.customTemplateTypst
                    ? [
                        {
                          id: "custom" as ResumeTheme,
                          label: resume.meta.customTemplateName
                            ? `PDF: ${resume.meta.customTemplateName.replace(/\.pdf$/i, "").slice(0, 12)}`
                            : "Custom PDF",
                        },
                      ]
                    : []),
                ].map((t) => {
                  const active = resume.meta.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playTactileClick("toggle");
                        onChangeResume({
                          ...resume,
                          meta: { ...resume.meta, theme: t.id, layoutOverrides: undefined },
                        });
                      }}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition-all duration-150 ${
                        active
                          ? "bg-gradient-to-b from-zinc-600/80 to-zinc-800/90 text-amber-300 shadow-sm border border-zinc-500/40 scale-[1.02]"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Career Stage Rocker (Entry/Student vs Experienced) */}
              <div
                className="skeuo-well flex items-center rounded-lg p-0.5 gap-0.5"
                title="Career Stage controls section ordering in ATS 2026"
              >
                {(
                  [
                    ["entry", "Entry / Student"],
                    ["experienced", "Experienced"],
                  ] as const
                ).map(([stage, label]) => {
                  const active = (resume.meta.careerStage ?? "entry") === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => {
                        playTactileClick("toggle");
                        onChangeResume({
                          ...resume,
                          meta: { ...resume.meta, careerStage: stage },
                        });
                      }}
                      className={`rounded-md px-2 py-1 font-mono text-[10px] transition-all duration-150 ${
                        active
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm"
                          : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  playTactileClick("toggle");
                  templatePdfInputRef.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setTemplateDragging(true);
                }}
                onDragLeave={() => setTemplateDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setTemplateDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.name.toLowerCase().endsWith(".pdf")) {
                    void handleClonePdfTemplate(file);
                  }
                }}
                disabled={cloningTemplate}
                title="Drop or select any reference Resume PDF to clone its visual format into a custom Typst template"
                className="skeuo-btn rounded-lg px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-amber-300 border-amber-500/40"
              >
                {cloningTemplate ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Wand2 className="h-3 w-3 text-amber-400" />
                )}
                <span>{cloningTemplate ? "Cloning..." : "Clone PDF Format"}</span>
              </button>

              {resume.meta.theme !== "ats-2026" && (
                <button
                  type="button"
                  onClick={() => {
                    playTactileClick("toggle");
                    onChangeResume({
                      ...resume,
                      meta: {
                        ...resume.meta,
                        showEmptySections: !(resume.meta.showEmptySections ?? true),
                      },
                    });
                  }}
                  title="Always show all 7 core resume sections (Summary, Education, Experience, Projects, Leadership, Skills, Certifications)"
                  className={`rounded-lg border px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    (resume.meta.showEmptySections ?? true)
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                      : "border-zinc-700 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {(resume.meta.showEmptySections ?? true) ? "7-Section Blueprint: ON" : "Hide Empty Sections"}
                </button>
              )}
            </div>
          ) : (
            <div className="font-mono text-[11px] text-zinc-400">
              Template: <span className="text-amber-300">{resume.meta.theme}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {pageCount > 1 && onChangeResume && (
              <TactileButton
                size="sm"
                variant="amber"
                onClick={handleAutoFitOnePage}
                disabled={fitting}
              >
                {fitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Minimize2 className="h-3.5 w-3.5" />
                )}
                <span>Auto-Fit 1 Page</span>
              </TactileButton>
            )}

            <TactileButton size="sm" onClick={downloadLatex} title="Deterministic LaTeX Export">
              <FileCode2 className="h-3.5 w-3.5 text-amber-400" />
              <span>Export .tex</span>
            </TactileButton>

            <TactileButton
              size="sm"
              onClick={() => void downloadDocx()}
              disabled={exportingDocx}
              title="Download clean, natively editable Word (.docx) generated directly from resume.json"
            >
              {exportingDocx ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
              ) : (
                <FileText className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span>Word .docx</span>
            </TactileButton>

            <TactileButton
              size="sm"
              onClick={() => void handleEditInGoogleDocs()}
              disabled={exportingDocx || exportingGoogleDocs}
              title="Convert & open directly in Google Docs (via Google Drive OAuth if connected, or Drive import/clipboard)"
            >
              {exportingGoogleDocs ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
              ) : (
                <ExternalLink className="h-3.5 w-3.5 text-blue-400" />
              )}
              <span>{exportingGoogleDocs ? "Exporting..." : "Edit in Google Docs"}</span>
            </TactileButton>

            <TactileButton
              size="sm"
              variant="emerald"
              onClick={downloadPdf}
              disabled={!pdfBytes}
            >
              <Download className="h-3.5 w-3.5" />
              <span>PDF</span>
            </TactileButton>

            {onPublish && (
              <TactileButton
                size="sm"
                variant="amber"
                onClick={() => pdfBytes && onPublish(pdfBytes)}
                disabled={!pdfBytes || publishing}
              >
                {publishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                <span>Publish Live</span>
              </TactileButton>
            )}
          </div>
        </div>

        {fitNote && (
          <div className="drawer-unfold flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 text-xs text-emerald-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{fitNote}</span>
          </div>
        )}

        {googleDocsState && (
          <div className="drawer-unfold flex flex-col gap-2.5 rounded-xl bg-sky-500/10 border border-sky-400/35 px-3.5 py-2.5 text-xs text-sky-100">
            {googleDocsState.kind === "created" && googleDocsState.docUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Native Google Doc Created on Your Drive
                  </div>
                  <p className="text-[11px] text-zinc-300">
                    Your resume was converted from <code className="font-mono">.docx</code> into an editable Google Doc with native headings, borders, and tabs.
                  </p>
                </div>
                <a
                  href={googleDocsState.docUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="skeuo-btn skeuo-btn-emerald shrink-0 rounded-lg px-3 py-1.5 font-mono text-[11px]"
                >
                  Open Populated Doc ↗
                </a>
              </div>
            )}

            {googleDocsState.kind === "connect" && googleDocsState.authUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    1-Time Google Drive Connect Required for Direct Open
                  </div>
                  <p className="text-[11px] text-zinc-300">
                    Uses <code className="font-mono text-sky-200">drive.file</code> scope (only accesses docs created by CommitCV) so your resume opens pre-filled in Google Docs.
                  </p>
                </div>
                <a
                  href={googleDocsState.authUrl}
                  className="skeuo-btn skeuo-btn-amber shrink-0 rounded-lg px-3 py-1.5 font-mono text-[11px]"
                >
                  Connect Google Drive →
                </a>
              </div>
            )}

            {googleDocsState.kind === "manual" && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-300">
                    Google Docs OAuth Not Configured Yet — Use 2-Second Import
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Google Docs doesn&apos;t accept unauthenticated external files over URL.{" "}
                    <code className="font-mono text-sky-200">{googleDocsState.fileName || "resume.docx"}</code> was saved{googleDocsState.clipboardCopied ? " & formatted text copied to clipboard" : ""}.{" "}
                    <span className="font-semibold text-white">Best formatting:</span> drop the <code className="font-mono">.docx</code> onto Google Drive &amp; open with Google Docs (or open a doc &amp; press <code className="font-mono text-amber-200">Ctrl+V</code>). For 1-click direct opening, set <code className="font-mono text-amber-300">GOOGLE_CLIENT_ID</code> &amp; <code className="font-mono text-amber-300">GOOGLE_CLIENT_SECRET</code> in <code className="font-mono">.env</code>.
                  </p>
                </div>
                <div className="flex flex-wrap sm:flex-col gap-1.5 shrink-0">
                  <a
                    href="https://drive.google.com/drive/my-drive"
                    target="_blank"
                    rel="noreferrer"
                    className="skeuo-btn rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-sky-300 border-sky-400/40 text-center"
                  >
                    Upload .docx to Drive ↗
                  </a>
                  <a
                    href="https://docs.google.com/document/create"
                    target="_blank"
                    rel="noreferrer"
                    className="skeuo-btn rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-amber-300 border-amber-500/40 text-center"
                  >
                    Open Blank &amp; Ctrl+V ↗
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Drafting Mat / X-Ray Well (also accepts dropped reference PDF templates) */}
      <div
        onDragOver={(e) => {
          if (onChangeResume) {
            e.preventDefault();
            setTemplateDragging(true);
          }
        }}
        onDragLeave={() => setTemplateDragging(false)}
        onDrop={(e) => {
          if (!onChangeResume) return;
          e.preventDefault();
          setTemplateDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file && file.name.toLowerCase().endsWith(".pdf")) {
            void handleClonePdfTemplate(file);
          }
        }}
        className={`skeuo-well relative min-h-[560px] max-h-[820px] overflow-auto p-4 sm:p-6 transition-all ${
          templateDragging ? "ring-2 ring-inset ring-amber-400/70 bg-amber-500/5" : ""
        }`}
      >
        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/50 p-3.5 text-xs text-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
            <div>
              <div className="font-semibold">Compilation Diagnostic</div>
              <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-red-300">
                {error}
              </pre>
            </div>
          </div>
        )}

        {viewMode === "pdf" ? (
          <div key="view-pdf" className="tab-panel-enter flex flex-col items-center gap-5">
            {!pdfBytes && compiling && (
              <div className="flex flex-col items-center justify-center py-28 gap-3 text-zinc-400">
                <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
                <p className="font-mono text-xs uppercase tracking-widest">
                  Initializing Typst WASM Engine...
                </p>
              </div>
            )}

            <div className={`drafting-paper rounded-sm overflow-hidden transition-all duration-300 ${pdfBytes ? "opacity-100 scale-100" : "opacity-0 scale-[0.985] h-0"}`}>
              <canvas ref={canvas1Ref} className="block max-w-full h-auto" />
            </div>

            {pageCount > 1 && (
              <div className="drafting-paper rounded-sm overflow-hidden transition-all duration-300">
                <canvas ref={canvas2Ref} className="block max-w-full h-auto" />
              </div>
            )}
          </div>
        ) : (
          <div key="view-xray" className="tab-panel-enter relative space-y-4">
            {/* Animated X-Ray Laser Sweep */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 overflow-hidden">
              <div className="xray-scanline h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_14px_#f59e0b]" />
            </div>

            {/* 5-Point ATS Telemetry Cards */}
            {xray && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {xray.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="skeuo-panel rounded-xl p-3 flex items-start gap-2.5"
                  >
                    {chk.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">{chk.label}</div>
                      <div className="text-[11px] text-zinc-400">{chk.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* JD Keyword Highlights when present */}
            {xray?.jdMatch && (
              <div className="skeuo-panel rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-zinc-200">
                    JD PDF-Layer Keyword Match
                  </span>
                  <span className="font-mono text-xs font-bold text-amber-300">
                    {xray.jdMatch.score}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {xray.jdMatch.matched.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 font-mono text-[10px] text-emerald-300"
                    >
                      ✓ {kw}
                    </span>
                  ))}
                  {xray.jdMatch.missing.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-red-500/10 border border-red-500/30 px-2 py-0.5 font-mono text-[10px] text-red-300"
                    >
                      ✗ {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Exact Plain-Text Stream Extracted from Compiled PDF */}
            <div className="skeuo-panel rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
                <span>RAW PDF TEXT LAYER (WHAT GREENHOUSE / WORKDAY SEES)</span>
                <span>
                  {xray?.wordCount ?? 0} words · {xray?.characterCount ?? 0} chars
                </span>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-lg bg-black/60 p-3.5 font-mono text-[11px] leading-relaxed text-emerald-300/95 border border-zinc-800 whitespace-pre-wrap">
                {xray?.rawText || "Compiling PDF text stream..."}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
