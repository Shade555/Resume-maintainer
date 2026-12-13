"use client";

import React, { useState } from "react";
import { ChevronDown, Target } from "lucide-react";
import { saveInitialJobDescription } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

interface TargetJdPanelProps {
  value: string;
  onChange: (next: string) => void;
  title?: string;
  helperText?: string;
  defaultOpen?: boolean;
}

/**
 * Shared collapsible Job Description pre-targeting well used on both `/` (initial mining)
 * and `/studio` (GitHub diff sync + live X-Ray keyword matching).
 */
export function TargetJdPanel({
  value,
  onChange,
  title = "Optional: Target Job Description (Pre-tailor From Start)",
  helperText = "Paste your target Job Description so GitHub mining & Sync Diff prioritize matching repos (even lower-star ones) and X-Ray tracks keyword coverage live.",
  defaultOpen = false,
}: TargetJdPanelProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="skeuo-well rounded-xl border border-zinc-800 px-4 py-2.5">
      <button
        type="button"
        onClick={() => {
          playTactileClick("toggle");
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Target className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span className="text-xs font-semibold text-zinc-200 truncate">{title}</span>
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

      {open && (
        <div className="drawer-unfold mt-2.5 space-y-2">
          <p className="text-[11px] text-zinc-400 leading-relaxed">{helperText}</p>
          <textarea
            rows={3}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              saveInitialJobDescription(e.target.value);
            }}
            placeholder="e.g. Seeking Backend Engineer with Go, Kubernetes, Kafka, PostgreSQL, and Terraform..."
            className="skeuo-input w-full rounded-lg px-3 py-2 text-xs text-zinc-100 leading-relaxed"
          />
          {value.trim() && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  saveInitialJobDescription("");
                }}
                className="font-mono text-[10px] text-zinc-400 hover:text-red-300"
              >
                Clear Target JD
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
