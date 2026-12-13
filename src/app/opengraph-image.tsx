import { ImageResponse } from "next/og";

export const alt = "CommitCV — CI/CD for Your Career";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          backgroundColor: "#14161b",
          backgroundImage:
            "radial-gradient(circle at 18% 12%, rgba(245, 158, 11, 0.16), transparent 44%), radial-gradient(circle at 86% 18%, rgba(16, 185, 129, 0.14), transparent 40%)",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Console Status Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "10px 20px",
              borderRadius: "14px",
              background: "linear-gradient(180deg, #252932 0%, #1b1e25 100%)",
              border: "1px solid #343946",
            }}
          >
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "9999px",
                backgroundColor: "#10b981",
                boxShadow: "0 0 12px #10b981",
              }}
            />
            <span style={{ fontSize: "24px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              CommitCV
            </span>
            <span
              style={{
                fontSize: "14px",
                color: "#fcd34d",
                backgroundColor: "#0e1015",
                padding: "4px 10px",
                borderRadius: "6px",
                border: "1px solid #2e333f",
              }}
            >
              TYPST WASM
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "10px 18px",
              borderRadius: "9999px",
              backgroundColor: "rgba(245, 158, 11, 0.14)",
              border: "1px solid rgba(245, 158, 11, 0.45)",
              color: "#fcd34d",
              fontSize: "16px",
              fontWeight: 600,
            }}
          >
            OPEN-SOURCE · GPLv3
          </div>
        </div>

        {/* Center Hero Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "66px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.035em",
            }}
          >
            CI/CD for Your Resume.
          </div>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.035em",
              color: "#f59e0b",
            }}
          >
            Zero LaTeX Headaches.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#a1a1aa",
              maxWidth: "960px",
              lineHeight: 1.38,
              marginTop: "6px",
            }}
          >
            Auto-sync GitHub activity &amp; LinkedIn exports into a parse-safe 1-page PDF via reviewable PRs &amp; X-Ray compatibility checks.
          </div>
        </div>

        {/* Bottom Hardware Feature Pills */}
        <div style={{ display: "flex", gap: "16px" }}>
          {[
            "Sub-100ms Typst WASM",
            "6-Check X-Ray Compatibility",
            "Hosted · BYOK · Local Ollama",
            "Auto-PR GitHub Action",
          ].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "12px 18px",
                borderRadius: "12px",
                backgroundColor: "#0e1015",
                border: "1px solid #2b303c",
                fontSize: "17px",
                color: "#e4e4e7",
                fontWeight: 600,
              }}
            >
              <div
                style={{
                  width: "9px",
                  height: "9px",
                  borderRadius: "9999px",
                  backgroundColor: "#10b981",
                }}
              />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
