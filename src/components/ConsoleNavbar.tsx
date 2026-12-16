"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Cpu,
  FileCode2,
  FolderGit2,
  GitBranch,
  Settings,
  Sliders,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { loadClientAISettings } from "@/lib/ui/client-store";
import { isSoundEnabled, playTactileClick, setSoundEnabled } from "@/lib/ui/sound";

const NAV_ITEMS = [
  { href: "/", label: "Instant Demo", icon: Cpu },
  { href: "/studio", label: "Studio", icon: FileCode2 },
  { href: "/tailor", label: "Tailor JD", icon: GitBranch },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function ConsoleNavbar() {
  const pathname = usePathname();
  const [soundOn, setSoundOn] = useState(true);
  const [aiMode, setAiMode] = useState<"hosted" | "byok" | "local">("hosted");
  const [authStatus, setAuthStatus] = useState<{
    authenticated: boolean;
    oauthEnabled: boolean;
    username?: string;
  } | null>(null);
  const [hostedAvailable, setHostedAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
    const syncMode = () => setAiMode(loadClientAISettings().mode);
    syncMode();
    window.addEventListener("commitcv:ai-updated", syncMode);

    let cancelled = false;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; oauthEnabled?: boolean; user?: { username: string } | null } | null) => {
        if (!cancelled && data) {
          setAuthStatus({
            authenticated: Boolean(data.authenticated),
            oauthEnabled: Boolean(data.oauthEnabled),
            username: data.user?.username,
          });
        }
      })
      .catch(() => {});

    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { hostedAvailable?: boolean } | null) => {
        if (!cancelled && data && typeof data.hostedAvailable === "boolean") {
          setHostedAvailable(data.hostedAvailable);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.removeEventListener("commitcv:ai-updated", syncMode);
    };
  }, [pathname]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playTactileClick("toggle");
  };

  const repoUrl = process.env.NEXT_PUBLIC_GITHUB_REPO || "https://github.com/Shade555/Resume-maintainer";

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/90 bg-[#171a20]/95 backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Hardware Nameplate */}
        <Link
          href="/"
          onClick={() => playTactileClick("press")}
          className="flex items-center gap-3 group"
        >
          <div className="skeuo-panel flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30">
            <Sliders className="h-4 w-4 text-amber-400 transition-transform duration-200 group-hover:rotate-12" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold tracking-tight text-zinc-100">
                {process.env.NEXT_PUBLIC_APP_NAME || "CommitCV"}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-zinc-700/80 bg-zinc-900/90 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-400 shadow-inner">
                <span className="led-jewel led-emerald !h-1.5 !w-1.5" />
                TYPST WASM
              </span>
            </div>
            <p className="hidden md:block font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              CI/CD FOR YOUR CAREER
            </p>
          </div>
        </Link>

        {/* Recessed Hardware Channel Switcher */}
        <nav className="skeuo-well hidden md:flex items-center gap-1 rounded-xl p-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => playTactileClick("toggle")}
                className={`relative flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  active
                    ? "bg-gradient-to-b from-[#343946] to-[#232731] text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_6px_rgba(0,0,0,0.6)] border border-zinc-600/60 scale-[1.02]"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40 border border-transparent"
                }`}
              >
                {active && <span className="led-jewel led-amber !h-1.5 !w-1.5 shrink-0" />}
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Telemetry & Switches */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTactileClick("toggle");
              window.dispatchEvent(new Event("commitcv:start-tutorial"));
            }}
            title="Start interactive guided tour across CommitCV"
            className="skeuo-btn rounded-lg px-2.5 py-1.5 text-xs text-sky-300 border-sky-400/35 hover:text-sky-200"
          >
            <Compass className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline font-mono text-[11px]">Tutorial</span>
          </button>

          {authStatus?.authenticated && authStatus.username ? (
            <Link
              href="/settings"
              onClick={() => playTactileClick("press")}
              className="skeuo-well hidden lg:flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-emerald-300 border border-emerald-500/30 hover:border-emerald-400/60"
              title="Signed in via GitHub workspace"
            >
              <FolderGit2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>@{authStatus.username}</span>
            </Link>
          ) : authStatus?.oauthEnabled ? (
            <a
              href="/api/auth/github"
              onClick={() => playTactileClick("press")}
              className="skeuo-btn hidden lg:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-zinc-200"
              title="Connect your GitHub account via OAuth"
            >
              <FolderGit2 className="h-3.5 w-3.5 text-amber-400" />
              <span>Connect GitHub</span>
            </a>
          ) : null}

          <Link
            href="/settings"
            onClick={() => playTactileClick("press")}
            className="skeuo-well hidden sm:flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 hover:border-zinc-700"
            title={
              aiMode === "hosted" && hostedAvailable === false
                ? "Hosted Default LLM not available yet (Deterministic fallback active — click to switch to BYOK/Local)"
                : "Active AI Provider Mode"
            }
          >
            <span
              className={`led-jewel !h-2 !w-2 ${
                aiMode === "local"
                  ? "led-emerald"
                  : aiMode === "byok"
                    ? "led-amber"
                    : hostedAvailable === false
                      ? "led-amber"
                      : "led-emerald"
              }`}
            />
            <span className="uppercase">
              {aiMode === "hosted" && hostedAvailable === false ? "HOSTED · N/A" : aiMode}
            </span>
          </Link>

          <button
            type="button"
            onClick={toggleSound}
            title={soundOn ? "Mute mechanical clicks" : "Enable mechanical clicks"}
            className="skeuo-btn rounded-lg p-2 text-zinc-300"
            aria-label="Toggle mechanical sound"
          >
            {soundOn ? <Volume2 className="h-3.5 w-3.5 text-amber-400" /> : <VolumeX className="h-3.5 w-3.5 text-zinc-500" />}
          </button>

          <a
            href={repoUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => playTactileClick("press")}
            className="skeuo-btn skeuo-btn-amber rounded-lg px-3 py-1.5 text-xs"
          >
            <Star className="h-3.5 w-3.5 fill-current" />
            <span className="hidden sm:inline">Star Repo</span>
          </a>
        </div>
      </div>

      {/* Mobile compact nav strip */}
      <div className="flex md:hidden items-center justify-around border-t border-zinc-800/80 bg-[#13161b] px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => playTactileClick("toggle")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                active ? "bg-zinc-800 text-amber-300" : "text-zinc-400"
              }`}
            >
              <Icon className="h-3 w-3" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
