import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ConsoleNavbar } from "@/components/ConsoleNavbar";
import { GuidedTutorial } from "@/components/GuidedTutorial";
import { resolveBaseUrl } from "@/lib/env/runtime";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const appName = process.env.NEXT_PUBLIC_APP_NAME || "CommitCV";
const baseUrl = resolveBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: `${appName} — CI/CD for Your Career`,
  description:
    "Auto-sync GitHub activity & LinkedIn exports into a parse-safe 1-page PDF via Typst WASM, reviewable diffs & X-Ray compatibility checks.",
  openGraph: {
    title: `${appName} — CI/CD for Your Career`,
    description:
      "Turn GitHub repos, manifests & merged PRs into reviewable resume diffs and a parse-safe 1-page PDF in <100ms via Typst WASM.",
    type: "website",
    siteName: appName,
  },
  twitter: {
    card: "summary_large_image",
    title: `${appName} — CI/CD for Your Career`,
    description:
      "Turn GitHub repos, manifests & merged PRs into reviewable resume diffs and a parse-safe 1-page PDF in <100ms via Typst WASM.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="chassis-backdrop font-sans antialiased selection:bg-amber-500/30 selection:text-amber-100">
        <ConsoleNavbar />
        <main className="min-h-[calc(100vh-64px)]">{children}</main>
        <GuidedTutorial />
      </body>
    </html>
  );
}
