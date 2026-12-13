"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, FileText, Loader2, Target, Upload } from "lucide-react";
import { extractJobDescriptionFromFile } from "@/lib/pdf/extract-jd";
import { saveInitialJobDescription } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

interface TargetJdPanelProps {
  value: string;
  onChange: (next: string) => void;
  title?: string;
  helperText?: string;
  defaultOpen?: boolean;
  persist?: boolean;
}

/**
 * Shared collapsible Job Description pre-targeting well used on `/` (ephemeral by default)
 * and `/studio` (persisted locally for Sync Diff + X-Ray). Supports paste or PDF/TXT upload.
 */
export function TargetJdPanel({
  value,
  onChange,
  title = "Optional: Target Job Description (Pre-tailor From Start)",
  helperText = "Paste text or upload a Job Description PDF so GitHub mining prioritizes matching repos (even lower-star ones) and X-Ray tracks keyword coverage live.",
  defaultOpen = false,
  persist = true,
}: TargetJdPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [parsingPdf, setParsingPdf] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const applyValue = (next: string) => {
    onChange(next);
    if (persist) {
      saveInitialJobDescription(next);
    }
  };

  const handleFile = async (file: File) => {
    setParsingPdf(true);
    setUploadNote(null);
    setUploadError(null);
    try {
      const { text, pageCount } = await extractJobDescriptionFromFile(file);
      applyValue(text);
      setOpen(true);
      setUploadNote(
        `Loaded ${file.name}${pageCount ? ` (${pageCount}p)` : ""} · ${text.length} chars`
      );
      playTactileClick("success");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to read JD file");
      setOpen(true);
    } finally {
      setParsingPdf(false);
    }
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const file = e.dataTransfer.files?.[0];
        if (file && /\.(pdf|txt|md)$/i.test(file.name)) {
          e.preventDefault();
          void handleFile(file);
        }
      }}
      className="skeuo-well rounded-xl border border-zinc-800 px-4 py-2.5"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.txt,.md"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playTactileClick("toggle");
            setOpen((prev) => !prev);
          }}
          aria-expanded={open}
          className="flex flex-1 items-center justify-between gap-2 text-left min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Target className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-zinc-200 truncate">{title}</span>
            {!persist && (
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-300 shrink-0">
                NOT SAVED
              </span>
            )}
            {value.trim() && (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300 shrink-0">
                <span className="led-jewel led-emerald !h-1.5 !w-1.5" />
                JD ACTIVE
              </span>
            )}
          </div>
          <ChevronDown
            className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-150 shrink-0 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        <button
          type="button"
          disabled={parsingPdf}
          onClick={() => {
            playTactileClick("press");
            fileInputRef.current?.click();
          }}
          className="skeuo-btn rounded-lg px-2 py-1 font-mono text-[10px] text-amber-300 shrink-0"
          title="Upload a Job Description PDF, TXT, or MD file"
        >
          {parsingPdf ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Upload className="h-3 w-3" />
          )}
          <span>{parsingPdf ? "Reading..." : "Upload JD PDF"}</span>
        </button>
      </div>

      {open && (
        <div className="drawer-unfold mt-2.5 space-y-2">
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {helperText}
            {!persist && (
              <>
                {" "}
                <span className="text-amber-200 font-medium">
                  Not saved in Instant Demo (erased on reload) —{" "}
                  <Link href="/studio" className="text-emerald-300 underline hover:text-emerald-200">
                    upload in Studio to save
                  </Link>
                  .
                </span>
              </>
            )}
          </p>
          <textarea
            rows={3}
            value={value}
            onChange={(e) => applyValue(e.target.value)}
            placeholder="Paste Job Description text or drop/upload a .pdf above (e.g. Go, Kubernetes, Kafka, PostgreSQL...)"
            className="skeuo-input w-full rounded-lg px-3 py-2 text-xs text-zinc-100 leading-relaxed"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 font-mono text-[10px]">
              {uploadNote && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <FileText className="h-3 w-3 shrink-0" />
                  <span>{uploadNote}</span>
                </span>
              )}
              {uploadError && <span className="text-red-300">{uploadError}</span>}
            </div>
            {!persist && (
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-300 shrink-0">
                NOT SAVED
              </span>
            )}
            {value.trim() && (
              <button
                type="button"
                onClick={() => {
                  playTactileClick("toggle");
                  applyValue("");
                  setUploadNote(null);
                  setUploadError(null);
                }}
                className="font-mono text-[10px] text-zinc-400 hover:text-red-300 ml-auto"
              >
                Clear Target JD
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
