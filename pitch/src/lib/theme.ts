import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";

const inter = loadInter("normal", {
  weights: ["400", "600", "700", "800"],
  subsets: ["latin"],
});

const mono = loadJetBrainsMono("normal", {
  weights: ["400", "600", "700"],
  subsets: ["latin"],
});

export const FONT_SANS = inter.fontFamily;
export const FONT_MONO = mono.fontFamily;

export const COLORS = {
  chassisBg: "#14161b",
  panelTop: "#252932",
  panelBottom: "#1b1e25",
  panelBorder: "#343946",
  wellTop: "#0b0d11",
  wellBottom: "#12151b",
  wellBorder: "#08090c",
  amber: "#f59e0b",
  amberLight: "#fcd34d",
  amberText: "#1a1103",
  emerald: "#10b981",
  emeraldLight: "#6ee7b7",
  red: "#ef4444",
  redLight: "#fca5a5",
  textPrimary: "#f4f4f5",
  textSecondary: "#a1a1aa",
  textMuted: "#71717a",
  paper: "#fcfbf8",
};
