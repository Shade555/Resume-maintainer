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

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({ frame: frame - 6, fps, config: { damping: 160 } });
  const ctaSpring = spring({ frame: frame - 28, fps, config: { damping: 150 } });

  const pills = [
    "Typst WASM (<100ms)",
    "ATS X-Ray Verified",
    "Hosted · BYOK · Ollama",
    "Weekly Auto-PR Action",
  ];

  return (
    <HardwareChassis>
      <div
        style={{
          height: "100%",
          padding: "80px 120px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SkeuoPanel
          rivets
          borderColor="rgba(245, 158, 11, 0.45)"
          style={{
            width: "100%",
            padding: "68px 72px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 32,
            opacity: interpolate(cardSpring, [0, 1], [0, 1]),
            scale: String(interpolate(cardSpring, [0, 1], [0.94, 1])),
          }}
        >
          <SceneBadge text="Open Source · GPLv3 · Self-Hostable" led="emerald" delay={10} />

          <div style={{ textAlign: "center" }}>
            <h1
              style={{
                margin: 0,
                fontSize: 96,
                fontWeight: 800,
                letterSpacing: "-0.04em",
                lineHeight: 1.02,
              }}
            >
              Commit<span style={{ color: COLORS.amber }}>CV</span>
            </h1>
            <p
              style={{
                margin: "16px 0 0",
                fontSize: 34,
                color: COLORS.textSecondary,
                fontWeight: 500,
              }}
            >
              CI/CD for Your Career. Maintain Your Resume Like Code.
            </p>
          </div>

          {/* 4 Feature Pills */}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
            {pills.map((pill) => (
              <SkeuoWell
                key={pill}
                style={{
                  padding: "10px 20px",
                  borderRadius: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontFamily: FONT_MONO,
                  fontSize: 16,
                  color: "#e4e4e7",
                }}
              >
                <LedJewel color="emerald" size={9} />
                <span>{pill}</span>
              </SkeuoWell>
            ))}
          </div>

          {/* CTA Keycap + Quickstart Command */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 20,
              marginTop: 8,
              opacity: interpolate(ctaSpring, [0, 1], [0, 1]),
              translate: `0px ${interpolate(ctaSpring, [0, 1], [24, 0])}px`,
            }}
          >
            <TactileKeycap
              label="★ Star on GitHub · github.com/Shade555/Resume-maintainer"
              variant="amber"
              pressAtFrame={64}
              style={{ padding: "20px 38px", fontSize: 24, borderRadius: 18 }}
            />

            <SkeuoWell style={{ padding: "12px 26px", fontFamily: FONT_MONO, fontSize: 18, color: COLORS.emeraldLight }}>
              git clone https://github.com/Shade555/Resume-maintainer &amp;&amp; docker compose up
            </SkeuoWell>
          </div>
        </SkeuoPanel>
      </div>
    </HardwareChassis>
  );
};
