"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileArchive, FileText, Info, Loader2, Upload, X } from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import type { Resume } from "@/lib/schema/resume";
import { buildAIHeaders } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

interface LinkedInDropzoneProps {
  onSeedImported: (seed: Partial<Resume>, stats: { source: string; workCount: number; educationCount: number; skillCount: number }) => void;
  demoOnlyNotice?: boolean;
}

export function LinkedInDropzone({ onSeedImported, demoOnlyNotice = false }: LinkedInDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const processFile = async (file: File) => {
    setLoading(true);
    setStatus(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/ingest/linkedin", {
        method: "POST",
        headers: buildAIHeaders(),
        body: formData,
      });

      const json = (await res.json()) as {
        seed?: Partial<Resume>;
        stats?: { source: string; workCount: number; educationCount: number; skillCount: number; achievementCount?: number };
        error?: string;
      };

      if (!res.ok || !json.seed || !json.stats) {
        throw new Error(json.error || "Failed to parse profile/resume file");
      }

      onSeedImported(json.seed, json.stats);
      playTactileClick("success");
      setStatus({
        ok: true,
        message: `Imported ${json.stats.workCount} role(s), ${json.stats.educationCount} edu, ${json.seed.leadership?.length ?? 0} leadership, ${json.stats.achievementCount ?? 0} cert(s) via ${json.stats.source}.`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        message: err instanceof Error ? err.message : "Upload failed",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void processFile(file);
      }}
      className={`skeuo-well rounded-xl p-4 border transition-colors ${
        dragging ? "border-amber-400/70 bg-amber-500/5" : "border-zinc-800"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.zip"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void processFile(file);
          e.target.value = "";
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <FileText className="h-3.5 w-3.5 text-amber-400" />
            <span>Import Existing Resume PDF, LinkedIn Save-to-PDF, or Export ZIP</span>
          </div>
          <p className="text-[11px] text-zinc-400">
            Zero scraping: drop a Resume PDF or LinkedIn export to populate Education, Experience, Leadership &amp; Certifications automatically{demoOnlyNotice ? "." : " (saved locally in Studio; edit Name & Contact under Studio → Basics)."}
          </p>
          {demoOnlyNotice && (
            <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200 leading-snug">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Instant Demo Sandbox:</strong> Info uploaded or generated here is <strong>not saved</strong> and is erased once you reload or restart the website.{" "}
                <Link href="/studio" className="font-semibold text-emerald-300 underline hover:text-emerald-200">
                  Upload in Studio page to save →
                </Link>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTactileClick("toggle");
              setShowGuide((prev) => !prev);
            }}
            aria-expanded={showGuide}
            title="How to download your LinkedIn PDF or Data Archive ZIP"
            className={`skeuo-btn rounded-lg px-2.5 py-1.5 text-[11px] font-mono transition-all ${
              showGuide
                ? "border-amber-500/60 text-amber-300"
                : "text-zinc-300 hover:text-amber-300"
            }`}
          >
            {showGuide ? <X className="h-3.5 w-3.5" /> : <Info className="h-3.5 w-3.5 text-amber-400" />}
            <span>How to get it</span>
          </button>

          <TactileButton
            type="button"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            <span>{loading ? "Parsing..." : "Select PDF / ZIP"}</span>
          </TactileButton>
        </div>
      </div>

      {showGuide && (
        <div className="drawer-unfold mt-3 rounded-xl border border-amber-500/30 bg-zinc-950/85 p-3.5 text-[11px] text-zinc-300 space-y-2 shadow-inner">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
            3 Ways to Export Your Profile Data (Zero Scraping)
          </div>
          <ol className="space-y-1.5 list-decimal list-inside text-zinc-300 leading-relaxed">
            <li>
              <span className="font-semibold text-zinc-100">LinkedIn Save-to-PDF (10 seconds):</span>{" "}
              Open your LinkedIn Profile page → click <span className="font-mono text-amber-200">More</span> (below your headline) → select <span className="font-mono text-amber-200">Save to PDF</span> → drop the PDF here.
            </li>
            <li>
              <span className="font-semibold text-zinc-100">Official LinkedIn Data Archive (.zip):</span>{" "}
              Go to <span className="font-mono text-emerald-300">Settings &amp; Privacy → Data privacy → Get a copy of your data</span> → request <span className="font-mono text-zinc-100">Profile, Positions, Education, Skills, Certifications</span> → upload the <span className="font-mono">.zip</span> (zero AI tokens used!).
            </li>
            <li>
              <span className="font-semibold text-zinc-100">Existing Resume PDF:</span>{" "}
              Drop any prior resume PDF here to extract its content, or use <span className="font-mono text-amber-200">Clone PDF Format</span> above the preview to copy its exact layout.
            </li>
          </ol>
        </div>
      )}

      {status && (
        <div
          className={`mt-2.5 flex items-center gap-2 font-mono text-[11px] ${
            status.ok ? "text-emerald-300" : "text-red-300"
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <FileArchive className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{status.message}</span>
        </div>
      )}
    </div>
  );
}
