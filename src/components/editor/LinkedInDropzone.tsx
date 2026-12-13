"use client";

import React, { useRef, useState } from "react";
import { CheckCircle2, FileArchive, FileText, Loader2, Upload } from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import type { Resume } from "@/lib/schema/resume";
import { buildAIHeaders } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

interface LinkedInDropzoneProps {
  onSeedImported: (seed: Partial<Resume>, stats: { source: string; workCount: number; educationCount: number; skillCount: number }) => void;
}

export function LinkedInDropzone({ onSeedImported }: LinkedInDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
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
            Zero scraping: drop any existing Resume PDF or LinkedIn export to populate Education, Experience, Leadership &amp; Certifications automatically.
          </p>
        </div>

        <TactileButton
          type="button"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          className="shrink-0"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          <span>{loading ? "Parsing..." : "Select PDF / ZIP"}</span>
        </TactileButton>
      </div>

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
