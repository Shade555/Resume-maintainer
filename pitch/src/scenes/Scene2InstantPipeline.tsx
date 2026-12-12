import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  ConsoleTopBar,
  HardwareChassis,
  LedJewel,
  SkeuoPanel,
  SkeuoWell,
  TactileKeycap,
} from "../components/HardwarePrimitives";
import { COLORS, FONT_MONO } from "../lib/theme";

const TYPED_USERNAME = "karpathy";

export const Scene2InstantPipeline: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Typewriter input from frame 10 -> 34
  const charsShown = Math.floor(
    interpolate(frame, [10, 34], [0, TYPED_USERNAME.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const typedText = TYPED_USERNAME.slice(0, charsShown);
  const cursorVisible = frame < 42 && Math.floor(frame / 8) % 2 === 0;

  // Button press at frame 40 -> triggers 4-stage pipeline
  const stages = [
    { label: "1. Mine GitHub", start: 48 },
    { label: "2. Draft Bullets", start: 72 },
    { label: "3. Typst WASM", start: 96 },
    { label: "4. ATS Ready · 68ms", start: 118 },
  ];

  const repos = [
    {
      name: "nanoGPT",
      stars: "38.4k ★",
      lang: "Python",
      desc: "Simplest, fastest repository for training/finetuning medium-sized GPTs.",
      deps: ["torch", "numpy", "tiktoken"],
      delay: 64,
    },
    {
      name: "minbpe",
      stars: "11.2k ★",
      lang: "Python",
      desc: "Minimal, clean code for byte-level Byte Pair Encoding tokenizer used in LLMs.",
      deps: ["regex", "tiktoken"],
      delay: 78,
    },
    {
      name: "llm.c",
      stars: "24.9k ★",
      lang: "C / CUDA",
      desc: "LLM training in simple, pure C/CUDA without PyTorch runtime overhead.",
      deps: ["cuda", "cudnn", "openmp"],
      delay: 92,
    },
  ];

  const paperReveal = spring({ frame: frame - 102, fps, config: { damping: 160 } });

  return (
    <HardwareChassis>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <ConsoleTopBar activeTab="Instant Demo" aiMode="HOSTED" />

        <div style={{ padding: "32px 64px", display: "flex", flexDirection: "column", gap: 24, flex: 1 }}>
          {/* Hero Command Console */}
          <SkeuoPanel rivets style={{ padding: "24px 36px", display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
              <div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.amberLight, letterSpacing: "0.1em" }}>
                  ZERO-LOGIN INSTANT DEMO
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em" }}>
                  Enter any GitHub handle → Compile an ATS PDF in seconds.
                </div>
              </div>

              {/* Input Deck */}
              <SkeuoWell
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "10px 12px 10px 22px",
                  minWidth: 660,
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 20, color: COLORS.amber }}>$</span>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 22, color: "#f4f4f5" }}>
                    @{typedText}
                    {cursorVisible ? "|" : ""}
                  </span>
                </div>
                <TactileKeycap
                  label="Compile ATS Resume"
                  variant="amber"
                  pressAtFrame={40}
                  style={{ padding: "12px 22px", fontSize: 17 }}
                />
              </SkeuoWell>
            </div>

            {/* 4-Stage Hardware Pipeline Strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
              {stages.map((st) => {
                const isDone = frame >= st.start + 18;
                const isActive = frame >= st.start && !isDone;
                return (
                  <SkeuoWell
                    key={st.label}
                    style={{
                      padding: "12px 16px",
                      borderRadius: 12,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      borderColor: isDone
                        ? "rgba(16, 185, 129, 0.5)"
                        : isActive
                          ? "rgba(245, 158, 11, 0.55)"
                          : COLORS.wellBorder,
                    }}
                  >
                    <LedJewel
                      color={isDone ? "emerald" : isActive ? "amber" : "off"}
                      size={11}
                    />
                    <span
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 15,
                        fontWeight: 600,
                        color: isDone
                          ? COLORS.emeraldLight
                          : isActive
                            ? COLORS.amberLight
                            : COLORS.textMuted,
                      }}
                    >
                      {st.label}
                    </span>
                  </SkeuoWell>
                );
              })}
            </div>
          </SkeuoPanel>

          {/* Split-Screen: Mined Artifacts (Left) + Live Typst Paper (Right) */}
          <div style={{ display: "grid", gridTemplateColumns: "5fr 7fr", gap: 28, flex: 1 }}>
            {/* Left: Mined GitHub Artifacts */}
            <SkeuoPanel style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontFamily: FONT_MONO, fontSize: 14, fontWeight: 700, color: COLORS.textSecondary }}>
                  MINED ARTIFACTS · @KARPATHY
                </span>
                <span style={{ fontFamily: FONT_MONO, fontSize: 13, color: COLORS.emeraldLight }}>
                  MANIFESTS + PRS
                </span>
              </div>

              {repos.map((r) => {
                const p = spring({ frame: frame - r.delay, fps, config: { damping: 170 } });
                return (
                  <SkeuoWell
                    key={r.name}
                    style={{
                      padding: "16px 18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      opacity: interpolate(p, [0, 1], [0, 1]),
                      translate: `0px ${interpolate(p, [0, 1], [22, 0])}px`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: COLORS.amberLight }}>
                        {r.name}
                      </span>
                      <span style={{ fontFamily: FONT_MONO, fontSize: 14, color: COLORS.textSecondary }}>
                        {r.stars} · {r.lang}
                      </span>
                    </div>
                    <div style={{ fontSize: 15, color: "#d4d4d8", lineHeight: 1.35 }}>{r.desc}</div>
                    <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
                      {r.deps.map((d) => (
                        <span
                          key={d}
                          style={{
                            fontFamily: FONT_MONO,
                            fontSize: 12,
                            padding: "3px 9px",
                            borderRadius: 6,
                            backgroundColor: "#222630",
                            border: "1px solid #383e4d",
                            color: "#e4e4e7",
                          }}
                        >
                          {d}
                        </span>
                      ))}
                    </div>
                  </SkeuoWell>
                );
              })}
            </SkeuoPanel>

            {/* Right: Typst Preview Deck with Drafting Paper */}
            <SkeuoPanel style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", gap: 10 }}>
                  <SkeuoWell style={{ padding: "6px 14px", borderRadius: 10, display: "flex", alignItems: "center", gap: 8, fontFamily: FONT_MONO, fontSize: 13 }}>
                    <LedJewel color={frame >= 118 ? "emerald" : "amber"} size={9} />
                    <span>{frame >= 118 ? "68ms WASM" : "COMPILING..."}</span>
                  </SkeuoWell>
                  <SkeuoWell style={{ padding: "6px 14px", borderRadius: 10, display: "flex", alignItems: "center", gap: 8, fontFamily: FONT_MONO, fontSize: 13, color: COLORS.emeraldLight }}>
                    <LedJewel color="emerald" size={9} />
                    <span>1/1 PAGE FIT</span>
                  </SkeuoWell>
                </div>

                <SkeuoWell style={{ padding: 4, borderRadius: 10, display: "flex", gap: 4, fontSize: 13, fontWeight: 600 }}>
                  <div style={{ padding: "5px 12px", borderRadius: 7, background: "#323743", color: "#fff" }}>
                    Visual PDF
                  </div>
                  <div style={{ padding: "5px 12px", color: "#a1a1aa" }}>ATS X-Ray</div>
                </SkeuoWell>
              </div>

              <SkeuoWell style={{ flex: 1, padding: "20px 36px", display: "flex", justifyContent: "center", overflow: "hidden" }}>
                <div
                  style={{
                    width: "100%",
                    maxWidth: 740,
                    backgroundColor: COLORS.paper,
                    color: "#111111",
                    padding: "26px 34px",
                    borderRadius: 4,
                    boxShadow: "0 22px 46px rgba(0,0,0,0.85)",
                    opacity: interpolate(paperReveal, [0, 1], [0, 1]),
                    translate: `0px ${interpolate(paperReveal, [0, 1], [34, 0])}px`,
                    scale: String(interpolate(paperReveal, [0, 1], [0.96, 1])),
                    fontFamily: "Georgia, serif",
                  }}
                >
                  <div style={{ textAlign: "center", borderBottom: "1px solid #d4d4d8", paddingBottom: 8 }}>
                    <div style={{ fontSize: 26, fontWeight: 700 }}>Andrej Karpathy</div>
                    <div style={{ fontSize: 12, color: "#3f3f46", marginTop: 3 }}>
                      github.com/karpathy · San Francisco, CA · AI Systems &amp; Neural Architectures
                    </div>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.06em", borderBottom: "1px solid #18181b", paddingBottom: 2 }}>
                      SELECTED ENGINEERING PROJECTS
                    </div>
                    <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.45 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
                        <span>nanoGPT · Python, PyTorch, CUDA</span>
                        <span>38,400★</span>
                      </div>
                      <div>• Engineered a clean, minimal GPT training stack achieving fast single-node multi-GPU throughput.</div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, marginTop: 8 }}>
                        <span>llm.c · C99, CUDA, cuDNN</span>
                        <span>24,900★</span>
                      </div>
                      <div>• Implemented end-to-end LLM pretraining in pure C and CUDA with zero Python runtime overhead.</div>
                    </div>
                  </div>

                  <div style={{ marginTop: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.06em", borderBottom: "1px solid #18181b", paddingBottom: 2 }}>
                      TECHNICAL SKILLS
                    </div>
                    <div style={{ marginTop: 6, fontSize: 13 }}>
                      <strong>Languages &amp; Infra:</strong> Python, C99, CUDA, PyTorch, Distributed Training, Triton
                    </div>
                  </div>
                </div>
              </SkeuoWell>
            </SkeuoPanel>
          </div>
        </div>
      </div>
    </HardwareChassis>
  );
};
