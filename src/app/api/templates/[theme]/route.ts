import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const ALLOWED_THEMES = new Set([
  "ats-2026",
  "classic-academic",
  "jake-ats",
  "minimal-mono",
  "compact-tech",
]);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ theme: string }> }
) {
  const { theme } = await params;
  if (!ALLOWED_THEMES.has(theme)) {
    return NextResponse.json({ error: "Unknown template theme" }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), "templates", `${theme}.typ`);
  try {
    const content = await fs.readFile(filePath, "utf8");
    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Template file not found" }, { status: 404 });
  }
}
