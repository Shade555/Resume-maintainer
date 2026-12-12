import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  HardwareChassis,
  LedJewel,
  SceneBadge,
  SkeuoPanel,
  SkeuoWell,
} from "../components/HardwarePrimitives";
import { COLORS, FONT_MONO } from "../lib/theme";

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleSpring = spring({ frame: frame - 8, fps, config: { damping: 180 } });
  const subSpring = spring({ frame: frame - 18, fps, config: { damping: 200 } });
  const leftCardSpring = spring({ frame: frame - 32, fps, config: { damping: 160 } });
  const rightCardSpring = spring({ frame: frame - 46, fps, config: { damping: 160 } });

  const oldPainItems = [
    "! Undefined control sequence \\resumeSubheading",
    "Unescaped &, %, _, $ breaks TeX compilation",
    "Multi-GB TeX Live server container (2–10s build)",
    "Silent 3-line overflow onto Page 2",
  ];

  const newWayItems = [
    "Strict Zod resume.json — AI never touches layout",
    "< 100ms in-browser Typst WASM compilation",
    "0 server TeX bloat (or < 50MB Typst CLI)",
    "Auto-1-Page Fit + 1-click Overleaf .tex export",
  ];

  return (
    <HardwareChassis>
      <div
        style={{
          height: "100%",
          padding: "88px 110px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* Top Header */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <SceneBadge text="CommitCV · CI/CD for Your Career" led="amber" delay={0} />

          <h1
            style={{
              margin: 0,
              fontSize: 88,
              fontWeight: 800,
              letterSpacing: "-0.035em",
              lineHeight: 1.04,
              textAlign: "center",
              color: COLORS.textPrimary,
              opacity: interpolate(titleSpring, [0, 1], [0, 1]),
              translate: `0px ${interpolate(titleSpring, [0, 1], [36, 0])}px`,
            }}
          >
            Stop Letting LLMs Write{" "}
            <span style={{ color: COLORS.amber }}>Raw LaTeX.</span>
          </h1>

          <p
            style={{
              margin: 0,
              fontSize: 30,
              color: COLORS.textSecondary,
              textAlign: "center",
              maxWidth: 1120,
              lineHeight: 1.4,
              opacity: interpolate(subSpring, [0, 1], [0, 1]),
              translate: `0px ${interpolate(subSpring, [0, 1], [24, 0])}px`,
            }}
          >
            Separate <strong style={{ color: COLORS.textPrimary }}>Content (AI + GitHub)</strong>{" "}
            from <strong style={{ color: COLORS.emeraldLight }}>Layout (Deterministic Typst WASM)</strong>.
          </p>
        </div>

        {/* Comparison Hardware Modules */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 38 }}>
          {/* Left: Old Fragile LaTeX */}
          <SkeuoPanel
            rivets
            borderColor="rgba(239, 68, 68, 0.4)"
            style={{
              padding: "36px 40px",
              opacity: interpolate(leftCardSpring, [0, 1], [0, 1]),
              translate: `${interpolate(leftCardSpring, [0, 1], [-40, 0])}px 0px`,
              scale: String(interpolate(leftCardSpring, [0, 1], [0.96, 1])),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <LedJewel color="red" size={14} />
                <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: COLORS.redLight }}>
                  CHATGPT + RAW .TEX
                </span>
              </div>
              <SkeuoWell style={{ padding: "5px 12px", borderRadius: 8, fontFamily: FONT_MONO, fontSize: 14, color: COLORS.redLight }}>
                FRAGILE
              </SkeuoWell>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {oldPainItems.map((item, idx) => {
                const itemProgress = interpolate(frame, [52 + idx * 10, 68 + idx * 10], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.bezier(0.16, 1, 0.3, 1),
                });
                return (
                  <SkeuoWell
                    key={item}
                    style={{
                      padding: "14px 18px",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      opacity: itemProgress,
                      translate: `0px ${interpolate(itemProgress, [0, 1], [12, 0])}px`,
                    }}
                  >
                    <span style={{ fontFamily: FONT_MONO, fontSize: 18, color: COLORS.red, fontWeight: 700 }}>
                      ✕
                    </span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 18, color: "#d4d4d8" }}>{item}</span>
                  </SkeuoWell>
                );
              })}
            </div>
          </SkeuoPanel>

          {/* Right: CommitCV Typst WASM */}
          <SkeuoPanel
            rivets
            borderColor="rgba(16, 185, 129, 0.5)"
            style={{
              padding: "36px 40px",
              opacity: interpolate(rightCardSpring, [0, 1], [0, 1]),
              translate: `${interpolate(rightCardSpring, [0, 1], [40, 0])}px 0px`,
              scale: String(interpolate(rightCardSpring, [0, 1], [0.96, 1])),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <LedJewel color="emerald" size={14} />
                <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: COLORS.emeraldLight }}>
                  COMMITCV · TYPST WASM
                </span>
              </div>
              <SkeuoWell style={{ padding: "5px 12px", borderRadius: 8, fontFamily: FONT_MONO, fontSize: 14, color: COLORS.emeraldLight }}>
                DETERMINISTIC
              </SkeuoWell>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {newWayItems.map((item, idx) => {
                const itemProgress = interpolate(frame, [66 + idx * 10, 82 + idx * 10], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.bezier(0.16, 1, 0.3, 1),
                });
                return (
                  <SkeuoWell
                    key={item}
                    style={{
                      padding: "14px 18px",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      opacity: itemProgress,
                      translate: `0px ${interpolate(itemProgress, [0, 1], [12, 0])}px`,
                    }}
                  >
                    <span style={{ fontFamily: FONT_MONO, fontSize: 18, color: COLORS.emerald, fontWeight: 700 }}>
                      ✓
                    </span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 18, color: "#f4f4f5" }}>{item}</span>
                  </SkeuoWell>
                );
              })}
            </div>
          </SkeuoPanel>
        </div>
      </div>
    </HardwareChassis>
  );
};
