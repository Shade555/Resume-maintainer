"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, FolderGit2, GitPullRequest, Globe, Key, LogOut } from "lucide-react";
import { TactileButton } from "@/components/TactileButton";
import { LinkedInDropzone } from "@/components/editor/LinkedInDropzone";
import { AIProviderSwitcher } from "@/components/settings/AIProviderSwitcher";
import { mergeLinkedInSeedIntoResume } from "@/lib/ingest/linkedin";
import { commitAndSyncResume, loadDraftResume } from "@/lib/ui/client-store";
import { playTactileClick } from "@/lib/ui/sound";

export default function SettingsPage() {
  const [sessionInfo, setSessionInfo] = useState<{
    authenticated: boolean;
    oauthEnabled: boolean;
    user: { username: string; displayName?: string | null } | null;
  } | null>(null);
  const [localHandle, setLocalHandle] = useState("");
  const [ingestToken, setIngestToken] = useState<string>("");
  const [tokenAuthRequired, setTokenAuthRequired] = useState(false);
  const [copiedWorkflow, setCopiedWorkflow] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  const loadMeta = async () => {
    const [sessRes, keyRes] = await Promise.all([
      fetch("/api/auth/session"),
      fetch("/api/settings/sync-key"),
    ]);
    if (sessRes.ok) {
      setSessionInfo(await sessRes.json());
    }
    if (keyRes.ok) {
      const data = (await keyRes.json()) as { ingestToken?: string };
      setIngestToken(data.ingestToken || "");
      setTokenAuthRequired(false);
    } else if (keyRes.status === 401) {
      setIngestToken("");
      setTokenAuthRequired(true);
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  const handleLocalClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localHandle.trim()) return;
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: localHandle.trim() }),
    });
    if (res.ok) {
      playTactileClick("success");
      setLocalHandle("");
      await loadMeta();
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await loadMeta();
  };

  const actionWorkflowYaml = `name: CommitCV Weekly Resume Sync

on:
  schedule:
    - cron: "0 18 * * 0" # Every Sunday 18:00 UTC
  release:
    types: [published]
  workflow_dispatch:

permissions:
  contents: write
  pull-requests: write

jobs:
  sync-resume:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run CommitCV Auto-PR Action
        uses: Shade555/Resume-maintainer/packages/github-action@main
        with:
          github-token: \${{ secrets.GITHUB_TOKEN }}
          ai-provider: "openai" # openai | anthropic | google | local
          ai-api-key: \${{ secrets.AI_API_KEY }}
          resume-path: "resume.json"
          output-pdf: "resume.pdf"
          template: "ats-2026"`;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6">
      <div className="skeuo-panel rounded-2xl p-5">
        <h1 className="font-mono text-sm font-bold uppercase tracking-wider text-zinc-100">
          System Configuration · AI Routing, Auth &amp; GitHub CI/CD
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Configure your AI provider mode, link GitHub or a local workspace handle, import LinkedIn archives, and generate your automated PR workflow.
        </p>
      </div>

      {/* 3-Mode AI Provider Switcher */}
      <div data-tour="settings-ai">
        <AIProviderSwitcher />
      </div>

      {/* Workspace Identity / GitHub OAuth */}
      <div className="skeuo-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderGit2 className="h-4 w-4 text-amber-400" />
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
              GitHub OAuth &amp; Workspace Identity
            </h2>
          </div>

          {sessionInfo?.authenticated && sessionInfo.user ? (
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-emerald-300">
                Signed in as @{sessionInfo.user.username}
              </span>
              <TactileButton size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </TactileButton>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {sessionInfo?.oauthEnabled && (
                <a href="/api/auth/github">
                  <TactileButton variant="amber" size="sm">
                    <FolderGit2 className="h-3.5 w-3.5" />
                    <span>Connect GitHub OAuth</span>
                  </TactileButton>
                </a>
              )}
            </div>
          )}
        </div>

        {!sessionInfo?.authenticated && !sessionInfo?.oauthEnabled && (
          <form onSubmit={handleLocalClaim} className="skeuo-well rounded-xl p-3 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={localHandle}
              onChange={(e) => setLocalHandle(e.target.value)}
              placeholder="Claim local workspace handle (e.g. your-github-username)"
              className="skeuo-input flex-1 rounded-lg px-3 py-1.5 font-mono text-xs text-zinc-100"
            />
            <TactileButton type="submit" size="sm" variant="emerald">
              Claim Workspace
            </TactileButton>
          </form>
        )}
      </div>

      {/* LinkedIn Import + Chrome Extension Webhook Token */}
      <div className="skeuo-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-amber-400" />
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
            LinkedIn Import &amp; Companion Chrome Extension Token
          </h2>
        </div>

        <LinkedInDropzone
          onSeedImported={(seed) => {
            const current = loadDraftResume();
            const merged = mergeLinkedInSeedIntoResume(current, seed);
            commitAndSyncResume(merged, {
              trigger: "linkedin-import",
              message: `Imported profile: ${merged.basics.name || "LinkedIn / Resume seed"}`,
              authenticated: Boolean(sessionInfo?.authenticated),
            });
          }}
        />

        <div className="skeuo-well rounded-xl p-3.5 space-y-2">
          <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-300">
            <Key className="h-3.5 w-3.5 text-amber-400" />
            <span>Personal Ingest Token for Local Chrome Extension (POST /api/ingest/linkedin-json)</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-black/50 px-3 py-2 border border-zinc-800">
            <code className="font-mono text-[11px] text-emerald-300 truncate">
              {ingestToken ||
                (tokenAuthRequired
                  ? "Connect GitHub OAuth above to generate your personal ingest token."
                  : "Loading token...")}
            </code>
            <TactileButton
              size="sm"
              onClick={() => {
                if (!ingestToken) return;
                navigator.clipboard?.writeText(ingestToken);
                setCopiedToken(true);
                setTimeout(() => setCopiedToken(false), 1800);
              }}
            >
              {copiedToken ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedToken ? "Copied" : "Copy"}</span>
            </TactileButton>
          </div>
        </div>
      </div>

      {/* GitHub Action Workflow Generator */}
      <div className="skeuo-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitPullRequest className="h-4 w-4 text-emerald-400" />
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
              CI/CD Auto-PR Workflow (.github/workflows/commitcv.yml)
            </h2>
          </div>
          <TactileButton
            size="sm"
            variant="amber"
            onClick={() => {
              navigator.clipboard?.writeText(actionWorkflowYaml);
              setCopiedWorkflow(true);
              setTimeout(() => setCopiedWorkflow(false), 1800);
            }}
          >
            {copiedWorkflow ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedWorkflow ? "Copied YAML" : "Copy Workflow"}</span>
          </TactileButton>
        </div>

        <pre className="skeuo-well rounded-xl p-4 overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-300">
          {actionWorkflowYaml}
        </pre>
      </div>
    </div>
  );
}
