import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  ConsoleTopBar,
  HardwareChassis,
  LedJewel,
  SkeuoPanel,
  SkeuoWell,
  TactileKeycap,
} from "../components/HardwarePrimitives";
import { COLORS, FONT_MONO } from "../lib/theme";

export const Scene3XrayLock: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lock1Snapped = frame >= 34;
  const lock2Snapped = frame >= 52;
  const xrayActive = frame >= 74;

  const scanlineProgress = interpolate(frame, [76, 124], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.4, 0, 0.2, 1),
  });

  const checks = [
    { label: "Single-Page Fit", detail: "1 US-Letter page verified", delay: 84 },
    { label: "Contact Extraction", detail: "Name & email parsed verbatim", delay: 94 },
    { label: "Linear Reading Order", detail: "Single-column ATS flow", delay: 104 },
    { label: "Standard ATS Headings", detail: "4/4 headings detected", delay: 114 },
    { label: "Unicode Text Layer", detail: "Zero garbled ligatures", delay: 124 },
  ];

  return (
    <HardwareChassis>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <ConsoleTopBar activeTab="Studio" aiMode="BYOK" />

        <div style={{ padding: "32px 64px", display: "grid", gridTemplateColumns: "5fr 7fr", gap: 30, flex: 1 }}>
          {/* Left: Studio Bullet Lock Latches */}
          <SkeuoPanel rivets style={{ padding: "30px 32px", display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.amberLight, letterSpacing: "0.1em" }}>
                HUMAN-IN-THE-LOOP STUDIO
              </div>
              <h2 style={{ margin: "6px 0 0", fontSize: 34, fontWeight: 800, letterSpacing: "-0.02em" }}>
                Lock Handcrafted Bullets.
              </h2>
              <p style={{ margin: "6px 0 0", fontSize: 17, color: COLORS.textSecondary }}>
                Weekly AI syncs only refine unlocked bullets—your metrics stay untouched.
              </p>
            </div>

            <SkeuoWell style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 17, fontWeight: 700, color: COLORS.amberLight }}>
                  CloudForge Systems · Senior SWE
                </span>
                <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.textMuted }}>
                  SOURCE: LINKEDIN
                </span>
              </div>

              {/* Bullet 1 with Lock Latch */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                <div
                  style={{
                    marginTop: 4,
                    padding: "10px 12px",
                    borderRadius: 10,
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    fontWeight: 700,
                    background: lock1Snapped
                      ? "rgba(245, 158, 11, 0.22)"
                      : "rgba(39, 39, 42, 0.8)",
                    border: lock1Snapped
                      ? "1px solid rgba(245, 158, 11, 0.75)"
                      : "1px solid #3f3f46",
                    color: lock1Snapped ? "#fcd34d" : "#a1a1aa",
                    boxShadow: lock1Snapped ? "0 0 14px rgba(245, 158, 11, 0.35)" : "none",
                    minWidth: 108,
                    textAlign: "center",
                  }}
                >
                  {lock1Snapped ? "LOCKED" : "UNLOCKED"}
                </div>
                <SkeuoWell style={{ flex: 1, padding: "12px 16px", fontSize: 16, lineHeight: 1.4, color: "#e4e4e7" }}>
                  Architected an incremental build-cache proxy in Rust and TypeScript, cutting CI latency by 58%.
                </SkeuoWell>
              </div>

              {/* Bullet 2 with Lock Latch */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                <div
                  style={{
                    marginTop: 4,
                    padding: "10px 12px",
                    borderRadius: 10,
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    fontWeight: 700,
                    background: lock2Snapped
                      ? "rgba(245, 158, 11, 0.22)"
                      : "rgba(39, 39, 42, 0.8)",
                    border: lock2Snapped
                      ? "1px solid rgba(245, 158, 11, 0.75)"
                      : "1px solid #3f3f46",
                    color: lock2Snapped ? "#fcd34d" : "#a1a1aa",
                    boxShadow: lock2Snapped ? "0 0 14px rgba(245, 158, 11, 0.35)" : "none",
                    minWidth: 108,
                    textAlign: "center",
                  }}
                >
                  {lock2Snapped ? "LOCKED" : "UNLOCKED"}
                </div>
                <SkeuoWell style={{ flex: 1, padding: "12px 16px", fontSize: 16, lineHeight: 1.4, color: "#e4e4e7" }}>
                  Designed multi-region PostgreSQL read-replica routing with sub-15ms p99 failover.
                </SkeuoWell>
              </div>
            </SkeuoWell>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto" }}>
              <TactileKeycap
                label="Export .tex (Overleaf)"
                style={{ padding: "12px 18px", fontSize: 15 }}
              />
              <TactileKeycap
                label="Publish /u/ada.pdf"
                variant="emerald"
                style={{ padding: "12px 18px", fontSize: 15 }}
              />
            </div>
          </SkeuoPanel>

          {/* Right: Real PDF-Layer ATS X-Ray Mode */}
          <SkeuoPanel
            rivets
            borderColor={xrayActive ? "rgba(245, 158, 11, 0.55)" : COLORS.panelBorder}
            style={{ padding: "26px 30px", display: "flex", flexDirection: "column", gap: 18 }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <LedJewel color="emerald" size={12} />
                <span style={{ fontFamily: FONT_MONO, fontSize: 17, fontWeight: 700 }}>
                  {xrayActive ? "ATS X-RAY · LIVE PDF STREAM" : "VISUAL PDF PREVIEW"}
                </span>
              </div>

              {/* Hardware Rocker Switch */}
              <SkeuoWell style={{ padding: 5, borderRadius: 12, display: "flex", gap: 6 }}>
                <div
                  style={{
                    padding: "7px 16px",
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 700,
                    background: !xrayActive ? "#323743" : "transparent",
                    color: !xrayActive ? "#fff" : "#71717a",
                  }}
                >
                  Visual PDF
                </div>
                <div
                  style={{
                    padding: "7px 16px",
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 700,
                    background: xrayActive
                      ? "linear-gradient(180deg, rgba(245,158,11,0.35), rgba(217,119,6,0.2))"
                      : "transparent",
                    border: xrayActive ? "1px solid rgba(245,158,11,0.6)" : "1px solid transparent",
                    color: xrayActive ? "#fcd34d" : "#71717a",
                  }}
                >
                  ATS X-Ray
                </div>
              </SkeuoWell>
            </div>

            <SkeuoWell style={{ position: "relative", flex: 1, padding: 24, overflow: "hidden", display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Animated X-Ray Scanline */}
              {xrayActive && scanlineProgress > 0 && scanlineProgress < 1 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: `${scanlineProgress * 100}%`,
                    height: 4,
                    background: "linear-gradient(90deg, transparent, #f59e0b, #fde68a, #f59e0b, transparent)",
                    boxShadow: "0 0 22px #f59e0b",
                    zIndex: 10,
                  }}
                />
              )}

              {/* 5-Point ATS Checks Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {checks.map((chk) => {
                  const p = spring({ frame: frame - chk.delay, fps, config: { damping: 180 } });
                  return (
                    <SkeuoPanel
                      key={chk.label}
                      style={{
                        padding: "12px 16px",
                        borderRadius: 12,
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        opacity: xrayActive ? interpolate(p, [0, 1], [0.25, 1]) : 0.25,
                      }}
                    >
                      <LedJewel color={xrayActive && frame >= chk.delay ? "emerald" : "off"} size={10} />
                      <div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "#f4f4f5" }}>{chk.label}</div>
                        <div style={{ fontSize: 13, color: COLORS.textSecondary }}>{chk.detail}</div>
                      </div>
                    </SkeuoPanel>
                  );
                })}
              </div>

              {/* Raw PDF Text Stream */}
              <div
                style={{
                  flex: 1,
                  backgroundColor: "rgba(0,0,0,0.68)",
                  border: "1px solid #27272a",
                  borderRadius: 12,
                  padding: "16px 20px",
                  fontFamily: FONT_MONO,
                  fontSize: 14,
                  lineHeight: 1.55,
                  color: COLORS.emeraldLight,
                }}
              >
                <div style={{ color: COLORS.textMuted, fontSize: 12, marginBottom: 8 }}>
                  RAW PDF TEXT LAYER (WHAT GREENHOUSE / WORKDAY SEES) · 261 WORDS · 100% PARSEABLE
                </div>
                <div>ADA LOVELACE · San Francisco, CA · ada@analytical.dev · github.com/ada-lovelace</div>
                <div>EXPERIENCE — Senior Software Engineer, CloudForge Systems (Jun 2023 – Present)</div>
                <div>• Architected an incremental build-cache proxy in Rust and TypeScript...</div>
                <div>• Designed multi-region PostgreSQL read-replica routing with sub-15ms failover.</div>
                <div>PROJECTS — CommitCV | TypeScript, Next.js, Typst WASM, Zod, GitHub Actions</div>
                <div>EDUCATION — UC Berkeley, B.S. Computer Science &amp; Engineering (GPA: 3.92)</div>
                <div>TECHNICAL SKILLS — TypeScript, Rust, Go, Python, PostgreSQL, Docker, Typst</div>
              </div>
            </SkeuoWell>
          </SkeuoPanel>
        </div>
      </div>
    </HardwareChassis>
  );
};
