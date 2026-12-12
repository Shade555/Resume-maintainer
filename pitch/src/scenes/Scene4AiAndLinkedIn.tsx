import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  HardwareChassis,
  LedJewel,
  SceneBadge,
  SkeuoPanel,
  SkeuoWell,
} from "../components/HardwarePrimitives";
import { COLORS, FONT_MONO } from "../lib/theme";

export const Scene4AiAndLinkedIn: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Switch active AI mode sequentially: 0 (Hosted) -> 1 (BYOK) -> 2 (Local Ollama)
  const activeMode = frame < 55 ? 0 : frame < 110 ? 1 : 2;
  const thumbX = interpolate(
    frame,
    [0, 48, 56, 103, 111],
    [0, 0, 1, 1, 2],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const modes = [
    {
      title: "1. Hosted Default",
      sub: "Zero-setup free tier · Rate-limited Gemini Flash",
      detail: "Visitors test any GitHub handle in 10s with zero signup wall.",
    },
    {
      title: "2. Bring Your Own Key",
      sub: "OpenAI · Anthropic · Gemini · Groq · OpenRouter",
      detail: "Ephemeral localStorage + header routing, or opt-in AES-256-GCM.",
    },
    {
      title: "3. Self-Hosted / Local",
      sub: "Ollama · LM Studio · vLLM (localhost:11434/v1)",
      detail: "100% private local inference with automatic JSON-repair fallback.",
    },
  ];

  const linkedinPaths = [
    {
      title: "Save-to-PDF Drag & Drop",
      tag: "ZERO SCRAPING",
      desc: "Drop LinkedIn's native More → Save to PDF to seed roles & education.",
      delay: 75,
    },
    {
      title: "Official Export .zip",
      tag: "0 AI TOKENS",
      desc: "Deterministic CSV parser for Positions.csv, Education.csv & Skills.csv.",
      delay: 92,
    },
    {
      title: "Local Chrome Extension",
      tag: "MANIFEST V3",
      desc: "Reads your own open LinkedIn tab locally & pushes JSON via Bearer token.",
      delay: 109,
    },
  ];

  return (
    <HardwareChassis>
      <div
        style={{
          height: "100%",
          padding: "70px 100px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 32,
        }}
      >
        {/* Top Title */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <SceneBadge text="Privacy-First Architecture" led="emerald" delay={0} />
            <h2 style={{ margin: 0, fontSize: 64, fontWeight: 800, letterSpacing: "-0.03em" }}>
              Your AI. Your Keys. <span style={{ color: COLORS.emeraldLight }}>Zero Scraping.</span>
            </h2>
          </div>
          <SkeuoWell style={{ padding: "12px 20px", fontFamily: FONT_MONO, fontSize: 16, color: COLORS.amberLight }}>
            $ docker compose --profile ollama up
          </SkeuoWell>
        </div>

        {/* 3-Position AI Provider Selector */}
        <SkeuoPanel rivets style={{ padding: "30px 36px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <LedJewel color={activeMode === 2 ? "emerald" : "amber"} size={13} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, letterSpacing: "0.06em" }}>
                3-TIER AI PROVIDER SELECTOR
              </span>
            </div>
            <span style={{ fontFamily: FONT_MONO, fontSize: 15, color: COLORS.textSecondary }}>
              VERCEL AI SDK + ZOD STRUCTURED OUTPUT
            </span>
          </div>

          <SkeuoWell style={{ position: "relative", padding: 10, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            {/* Sliding hardware puck behind active option */}
            <div
              style={{
                position: "absolute",
                top: 10,
                bottom: 10,
                left: 10,
                width: "calc((100% - 44px) / 3)",
                translate: `${thumbX * 100}% 0px`,
                marginLeft: `${thumbX * 12}px`,
                borderRadius: 12,
                background: "linear-gradient(180deg, #343946 0%, #232731 100%)",
                border: `1px solid ${activeMode === 2 ? "rgba(16,185,129,0.65)" : "rgba(245,158,11,0.65)"}`,
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 6px 16px rgba(0,0,0,0.6)",
              }}
            />

            {modes.map((m, i) => {
              const selected = i === activeMode;
              return (
                <div
                  key={m.title}
                  style={{
                    position: "relative",
                    zIndex: 2,
                    padding: "20px 24px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span
                      style={{
                        fontSize: 22,
                        fontWeight: 800,
                        color: selected ? (i === 2 ? COLORS.emeraldLight : COLORS.amberLight) : "#a1a1aa",
                      }}
                    >
                      {m.title}
                    </span>
                    <LedJewel color={selected ? (i === 2 ? "emerald" : "amber") : "off"} size={11} />
                  </div>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 14, color: selected ? "#f4f4f5" : "#71717a" }}>
                    {m.sub}
                  </div>
                  <div style={{ fontSize: 15, color: selected ? "#d4d4d8" : "#52525b", lineHeight: 1.35 }}>
                    {m.detail}
                  </div>
                </div>
              );
            })}
          </SkeuoWell>
        </SkeuoPanel>

        {/* Compliant LinkedIn Ingestion */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 24 }}>
          {linkedinPaths.map((p) => {
            const sp = spring({ frame: frame - p.delay, fps, config: { damping: 170 } });
            return (
              <SkeuoPanel
                key={p.title}
                style={{
                  padding: "24px 28px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  opacity: interpolate(sp, [0, 1], [0, 1]),
                  translate: `0px ${interpolate(sp, [0, 1], [28, 0])}px`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 13, fontWeight: 700, color: COLORS.amberLight }}>
                    {p.tag}
                  </span>
                  <LedJewel color="emerald" size={10} />
                </div>
                <div style={{ fontSize: 23, fontWeight: 800 }}>{p.title}</div>
                <div style={{ fontSize: 16, color: COLORS.textSecondary, lineHeight: 1.4 }}>{p.desc}</div>
              </SkeuoPanel>
            );
          })}
        </div>
      </div>
    </HardwareChassis>
  );
};
