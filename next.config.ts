import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.DOCKER_BUILD === "true" ? "standalone" : undefined,
  serverExternalPackages: ["postgres", "pdfjs-dist"],
  turbopack: {
    root: process.cwd(),
  },
  async rewrites() {
    return [
      {
        source: "/u/:username.pdf",
        destination: "/u/:username/pdf",
      },
    ];
  },
};

export default nextConfig;
