import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  HardwareChassis,
  LedJewel,
  SceneBadge,
  SkeuoPanel,
  SkeuoWell,
  TactileKeycap,
} from "../components/HardwarePrimitives";
import { COLORS, FONT_MONO } from "../lib/theme";

export const Scene5AutoPrBadge: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const prSpring = spring({ frame: frame - 18, fps, config: { damping: 170 } });
  const merged = frame >= 106;
  const badgeSpring = spring({ frame: frame - 108, fps, config: { damping: 160 } });

  return (
    <HardwareChassis>
      <div
        style={{
          height: "100%",
          padding: "70px 100px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 28,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <SceneBadge text="GitHub Action · Automated PR Bot" led="emerald" delay={0} />
          <h2 style={{ margin: 0, fontSize: 66, fontWeight: 800, letterSpacing: "-0.03em" }}>
            Ship Code → Review PR →{" "}
            <span style={{ color: COLORS.amber }}>Live Resume Updated.</span>
          </h2>
        </div>

        {/* Main PR Console Card */}
        <div style={{ display: "grid", gridTemplateColumns: "7fr 5fr", gap: 30, flex: 1 }}>
          {/* Left: Pull Request #42 */}
          <SkeuoPanel
            rivets
            borderColor={merged ? "rgba(16, 185, 129, 0.55)" : "rgba(245, 158, 11, 0.45)"}
            style={{
              padding: "30px 34px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 18,
              opacity: interpolate(prSpring, [0, 1], [0, 1]),
              translate: `0px ${interpolate(prSpring, [0, 1], [30, 0])}px`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <LedJewel color={merged ? "emerald" : "amber"} size={13} />
                <span style={{ fontFamily: FONT_MONO, fontSize: 20, fontWeight: 700 }}>
                  PR #42 · chore(resume): sync v2.4 release
                </span>
              </div>
              <SkeuoWell
                style={{
                  padding: "6px 14px",
                  borderRadius: 9999,
                  fontFamily: FONT_MONO,
                  fontSize: 13,
                  fontWeight: 700,
                  color: merged ? COLORS.emeraldLight : COLORS.amberLight,
                }}
              >
                {merged ? "MERGED" : "OPEN"}
              </SkeuoWell>
            </div>

            <SkeuoWell style={{ padding: "18px 22px", fontFamily: FONT_MONO, fontSize: 15, lineHeight: 1.6, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
              <div style={{ flex: 1 }}>
                <div style={{ color: COLORS.textMuted, marginBottom: 8 }}>
                  branch: commitcv/update-2026-12-12 → main · locked bullets preserved
                </div>
                <div style={{ color: COLORS.emeraldLight }}>
                  + &quot;Engineered a Rust/WASI streaming cache, cutting p99 build times by 44%.&quot;
                </div>
                <div style={{ color: COLORS.emeraldLight }}>
                  + techStack: [&quot;Rust&quot;, &quot;WASI&quot;, &quot;Typst&quot;, &quot;GitHub Actions&quot;]
                </div>
                <div style={{ color: COLORS.amberLight, marginTop: 8 }}>
                  ✓ Compiled resume.pdf + preview.png via Typst CLI
                </div>
              </div>

              {/* Embedded PR preview.png mini sheet */}
              <div
                style={{
                  width: 148,
                  height: 186,
                  backgroundColor: COLORS.paper,
                  borderRadius: 4,
                  padding: "12px 14px",
                  color: "#111",
                  fontFamily: "Georgia, serif",
                  fontSize: 7,
                  lineHeight: 1.35,
                  boxShadow: "0 10px 24px rgba(0,0,0,0.7)",
                  flexShrink: 0,
                }}
              >
                <div style={{ textAlign: "center", fontWeight: 700, fontSize: 10, borderBottom: "1px solid #d4d4d8", paddingBottom: 3 }}>
                  Ada Lovelace
                </div>
                <div style={{ marginTop: 6, fontWeight: 700, borderBottom: "1px solid #18181b" }}>EXPERIENCE</div>
                <div style={{ marginTop: 3 }}>CloudForge Systems · Senior SWE</div>
                <div style={{ marginTop: 6, fontWeight: 700, borderBottom: "1px solid #18181b" }}>PROJECTS</div>
                <div style={{ marginTop: 3, backgroundColor: "#dcfce7", padding: "2px 3px", borderRadius: 2 }}>
                  + Rust/WASI streaming cache (44% faster)
                </div>
              </div>
            </SkeuoWell>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, color: COLORS.textSecondary }}>
                uses: Shade555/Resume-maintainer/packages/github-action@main
              </span>
              <TactileKeycap
                label={merged ? "✓ Merged & Published" : "Merge Pull Request"}
                variant="emerald"
                pressAtFrame={95}
                led={merged ? "emerald" : "amber"}
              />
            </div>
          </SkeuoPanel>

          {/* Right: Live Distribution Flywheel */}
          <SkeuoPanel rivets style={{ padding: "30px 32px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <LedJewel color={merged ? "emerald" : "off"} size={12} />
                <span style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: COLORS.textSecondary }}>
                  PERMANENT DISTRIBUTION FLYWHEEL
                </span>
              </div>

              <SkeuoWell style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.textMuted }}>
                  PERMANENT HOSTED PDF URL
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 700, color: COLORS.amberLight }}>
                  https://commitcv.dev/u/ada.pdf
                </div>
              </SkeuoWell>

              <SkeuoWell
                style={{
                  padding: 20,
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                  opacity: interpolate(badgeSpring, [0, 1], [0.4, 1]),
                  scale: String(interpolate(badgeSpring, [0, 1], [0.97, 1])),
                }}
              >
                <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.textMuted }}>
                  GITHUB PROFILE README BADGE
                </div>
                {/* SVG-style live badge preview */}
                <div style={{ display: "inline-flex", borderRadius: 6, overflow: "hidden", width: "fit-content", boxShadow: "0 4px 12px rgba(0,0,0,0.6)" }}>
                  <div style={{ backgroundColor: "#18181b", color: "#fff", padding: "8px 14px", fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700 }}>
                    Resume
                  </div>
                  <div style={{ backgroundColor: merged ? "#10b981" : "#2563eb", color: merged ? "#032016" : "#fff", padding: "8px 16px", fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700 }}>
                    {merged ? "Updated 1m ago" : "Updated 2d ago"}
                  </div>
                </div>
                <div style={{ fontSize: 15, color: COLORS.textSecondary }}>
                  Every recruiter visiting your GitHub sees an always-fresh ATS PDF.
                </div>
              </SkeuoWell>

              <SkeuoWell style={{ padding: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.amberLight }}>
                  JOB-DESCRIPTION BRANCHING (/tailor)
                </div>
                <div style={{ fontSize: 15, color: COLORS.textSecondary }}>
                  Tailor projects &amp; score JD keywords without mutating master.
                </div>
              </SkeuoWell>
            </div>
          </SkeuoPanel>
        </div>
      </div>
    </HardwareChassis>
  );
};
