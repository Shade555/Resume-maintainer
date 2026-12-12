import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT_MONO, FONT_SANS } from "../lib/theme";

export const HardwareChassis: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.chassisBg,
        backgroundImage: [
          "radial-gradient(circle at 18% 8%, rgba(245, 158, 11, 0.10), transparent 38%)",
          "radial-gradient(circle at 84% 16%, rgba(16, 185, 129, 0.08), transparent 34%)",
          "radial-gradient(circle at 50% 96%, rgba(245, 158, 11, 0.05), transparent 42%)",
          "repeating-linear-gradient(90deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 1px, transparent 4px)",
        ].join(", "),
        fontFamily: FONT_SANS,
        color: COLORS.textPrimary,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const RivetScrew: React.FC<{
  style?: React.CSSProperties;
}> = ({ style }) => (
  <div
    style={{
      width: 14,
      height: 14,
      borderRadius: 9999,
      background: "radial-gradient(circle at 30% 30%, #525866, #1f232b 75%)",
      border: "1px solid #0e1014",
      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.28), 0 1px 1px rgba(255,255,255,0.08)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      ...style,
    }}
  >
    <div
      style={{
        width: 9,
        height: 1.8,
        backgroundColor: "#0a0c0f",
        rotate: "-28deg",
      }}
    />
  </div>
);

export const LedJewel: React.FC<{
  color: "emerald" | "amber" | "red" | "off";
  size?: number;
}> = ({ color, size = 12 }) => {
  const styles: Record<string, { bg: string; glow: string }> = {
    emerald: {
      bg: "radial-gradient(circle at 35% 30%, #a7f3d0, #10b981 60%, #047857 100%)",
      glow: "0 0 12px rgba(16, 185, 129, 0.9)",
    },
    amber: {
      bg: "radial-gradient(circle at 35% 30%, #fde68a, #f59e0b 60%, #b45309 100%)",
      glow: "0 0 12px rgba(245, 158, 11, 0.9)",
    },
    red: {
      bg: "radial-gradient(circle at 35% 30%, #fecaca, #ef4444 60%, #b91c1c 100%)",
      glow: "0 0 12px rgba(239, 68, 68, 0.9)",
    },
    off: {
      bg: "radial-gradient(circle at 35% 30%, #52525b, #27272a 70%, #18181b 100%)",
      glow: "none",
    },
  };

  const s = styles[color];
  return (
    <span
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: 9999,
        border: "1px solid rgba(0,0,0,0.8)",
        background: s.bg,
        boxShadow: `inset 0 1px 1px rgba(255,255,255,0.75), 0 0 0 2px rgba(0,0,0,0.5), ${s.glow}`,
        flexShrink: 0,
      }}
    />
  );
};

export const SkeuoPanel: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  rivets?: boolean;
  borderColor?: string;
}> = ({ children, style, rivets = false, borderColor = COLORS.panelBorder }) => (
  <div
    style={{
      position: "relative",
      background: `linear-gradient(180deg, ${COLORS.panelTop} 0%, ${COLORS.panelBottom} 100%)`,
      border: `1px solid ${borderColor}`,
      borderRadius: 24,
      boxShadow:
        "inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.6), 0 22px 46px -12px rgba(0,0,0,0.75), 0 4px 10px rgba(0,0,0,0.5)",
      ...style,
    }}
  >
    {rivets && (
      <>
        <RivetScrew style={{ position: "absolute", top: 18, left: 18 }} />
        <RivetScrew style={{ position: "absolute", top: 18, right: 18 }} />
        <RivetScrew style={{ position: "absolute", bottom: 18, left: 18 }} />
        <RivetScrew style={{ position: "absolute", bottom: 18, right: 18 }} />
      </>
    )}
    {children}
  </div>
);

export const SkeuoWell: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => (
  <div
    style={{
      background: `linear-gradient(180deg, ${COLORS.wellTop} 0%, ${COLORS.wellBottom} 100%)`,
      border: `1px solid ${COLORS.wellBorder}`,
      borderRadius: 16,
      boxShadow:
        "inset 0 4px 10px rgba(0,0,0,0.88), inset 0 1px 2px rgba(0,0,0,0.95), 0 1px 0 rgba(255,255,255,0.07)",
      ...style,
    }}
  >
    {children}
  </div>
);

export const TactileKeycap: React.FC<{
  label: string;
  variant?: "default" | "amber" | "emerald";
  pressAtFrame?: number;
  led?: "emerald" | "amber" | "red" | "off";
  style?: React.CSSProperties;
  icon?: React.ReactNode;
}> = ({ label, variant = "default", pressAtFrame, led, style, icon }) => {
  const frame = useCurrentFrame();

  // Compute physical key travel: depresses cleanly over 5 frames, holds 4 frames, springs back
  let pressAmount = 0;
  if (pressAtFrame !== undefined) {
    if (frame >= pressAtFrame && frame <= pressAtFrame + 12) {
      pressAmount =
        frame <= pressAtFrame + 4
          ? interpolate(frame, [pressAtFrame, pressAtFrame + 4], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          : interpolate(frame, [pressAtFrame + 4, pressAtFrame + 12], [1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
    }
  }

  const travelY = pressAmount * 5;
  const skirtPx = Math.max(1.5, 6 - pressAmount * 4.5);

  const palettes = {
    default: {
      bg: "linear-gradient(180deg, #353b48 0%, #252934 55%, #1d2029 100%)",
      border: "#444b5c",
      skirt: "#0c0e12",
      color: "#f4f4f5",
      glow: "rgba(0,0,0,0.55)",
    },
    amber: {
      bg: "linear-gradient(180deg, #fcd34d 0%, #f59e0b 55%, #d97706 100%)",
      border: "#fde68a",
      skirt: "#78350f",
      color: "#1a1103",
      glow: "rgba(245, 158, 11, 0.35)",
    },
    emerald: {
      bg: "linear-gradient(180deg, #34d399 0%, #10b981 55%, #059669 100%)",
      border: "#6ee7b7",
      skirt: "#064e3b",
      color: "#032016",
      glow: "rgba(16, 185, 129, 0.30)",
    },
  };

  const p = palettes[variant];

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        padding: "14px 24px",
        borderRadius: 14,
        background: p.bg,
        border: `1px solid ${p.border}`,
        color: p.color,
        fontWeight: 700,
        fontSize: 20,
        letterSpacing: "-0.01em",
        translate: `0px ${travelY}px`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.42), 0 ${skirtPx}px 0 ${p.skirt}, 0 ${
          skirtPx + 8
        }px 20px ${p.glow}`,
        ...style,
      }}
    >
      {led && <LedJewel color={led} size={10} />}
      {icon}
      <span>{label}</span>
    </div>
  );
};

export const ConsoleTopBar: React.FC<{
  activeTab: "Instant Demo" | "Studio" | "Tailor JD" | "Settings";
  aiMode?: "HOSTED" | "BYOK" | "LOCAL";
}> = ({ activeTab, aiMode = "HOSTED" }) => {
  const tabs: Array<"Instant Demo" | "Studio" | "Tailor JD" | "Settings"> = [
    "Instant Demo",
    "Studio",
    "Tailor JD",
    "Settings",
  ];
  return (
    <div
      style={{
        height: 76,
        padding: "0 48px",
        borderBottom: "1px solid rgba(63, 63, 70, 0.7)",
        backgroundColor: "rgba(23, 26, 32, 0.94)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        boxShadow: "0 10px 28px rgba(0,0,0,0.55)",
      }}
    >
      {/* Brand */}
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <SkeuoPanel
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderColor: "rgba(245, 158, 11, 0.4)",
          }}
        >
          <div style={{ display: "flex", gap: 4 }}>
            <div style={{ width: 3, height: 18, backgroundColor: COLORS.amber, borderRadius: 2 }} />
            <div style={{ width: 3, height: 12, backgroundColor: COLORS.amberLight, borderRadius: 2, marginTop: 6 }} />
            <div style={{ width: 3, height: 16, backgroundColor: COLORS.amber, borderRadius: 2, marginTop: 2 }} />
          </div>
        </SkeuoPanel>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 20, fontWeight: 700, color: "#f4f4f5" }}>
              CommitCV
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "3px 10px",
                borderRadius: 7,
                backgroundColor: "#111318",
                border: "1px solid #2e333f",
                fontFamily: FONT_MONO,
                fontSize: 12,
                color: COLORS.amberLight,
              }}
            >
              <LedJewel color="emerald" size={8} />
              TYPST WASM
            </span>
          </div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.14em", color: COLORS.textMuted }}>
            CI/CD FOR YOUR CAREER
          </div>
        </div>
      </div>

      {/* Recessed Channel Switcher */}
      <SkeuoWell style={{ display: "flex", alignItems: "center", gap: 6, padding: 6, borderRadius: 14 }}>
        {tabs.map((tab) => {
          const isActive = tab === activeTab;
          return (
            <div
              key={tab}
              style={{
                padding: "8px 18px",
                borderRadius: 10,
                fontSize: 15,
                fontWeight: 600,
                color: isActive ? "#fcd34d" : "#a1a1aa",
                background: isActive
                  ? "linear-gradient(180deg, #343946 0%, #232731 100%)"
                  : "transparent",
                border: isActive ? "1px solid rgba(113,113,122,0.55)" : "1px solid transparent",
                boxShadow: isActive ? "inset 0 1px 0 rgba(255,255,255,0.16), 0 3px 8px rgba(0,0,0,0.55)" : "none",
              }}
            >
              {tab}
            </div>
          );
        })}
      </SkeuoWell>

      {/* Telemetry + Star */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <SkeuoWell
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 14px",
            borderRadius: 10,
            fontFamily: FONT_MONO,
            fontSize: 13,
            color: "#d4d4d8",
          }}
        >
          <LedJewel color="emerald" size={9} />
          <span>{aiMode}</span>
        </SkeuoWell>
        <TactileKeycap
          label="★ Star Repo"
          variant="amber"
          style={{ padding: "8px 16px", fontSize: 14, borderRadius: 10 }}
        />
      </div>
    </div>
  );
};

export const SceneBadge: React.FC<{
  text: string;
  led?: "emerald" | "amber" | "red";
  delay?: number;
}> = ({ text, led = "amber", delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const progress = spring({ frame: frame - delay, fps, config: { damping: 200 } });

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 18px",
        borderRadius: 9999,
        border: "1px solid rgba(245, 158, 11, 0.38)",
        backgroundColor: "rgba(245, 158, 11, 0.12)",
        fontFamily: FONT_MONO,
        fontSize: 16,
        fontWeight: 600,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: "#fcd34d",
        opacity: interpolate(progress, [0, 1], [0, 1]),
        translate: `0px ${interpolate(progress, [0, 1], [16, 0])}px`,
      }}
    >
      <LedJewel color={led} size={10} />
      <span>{text}</span>
    </div>
  );
};
