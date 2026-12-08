import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ConsoleNavbar } from "@/components/ConsoleNavbar";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: `${process.env.NEXT_PUBLIC_APP_NAME || "CommitCV"} — CI/CD for Your Career`,
  description:
    "Auto-sync GitHub activity & LinkedIn exports into an ATS-proof 1-page PDF via Typst WASM & automated Pull Requests.",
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
      </body>
    </html>
  );
}
