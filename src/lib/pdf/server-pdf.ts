import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { Resume } from "@/lib/schema/resume";

const execFileAsync = promisify(execFile);

/**
 * Extracts raw text from PDF bytes in Node.js (used by /api/ingest/linkedin).
 */
export async function extractTextFromPdfServer(pdfBytes: Uint8Array): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const stdFontsDir = path.join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts");
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(pdfBytes),
    useWorkerFetch: false,
    ...(existsSync(stdFontsDir)
      ? { standardFontDataUrl: `${stdFontsDir.replaceAll("\\", "/")}/` }
      : {}),
  });
  const doc = await loadingTask.promise;
  const parts: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    let line = "";
    const lines: string[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (line.trim()) lines.push(line.trim());
        line = item.str;
      } else {
        line += (line && item.str ? " " : "") + item.str;
      }
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    parts.push(lines.join("\n"));
  }
  await doc.destroy();
  return parts.join("\n\n");
}

/**
 * Compiles a Resume via the native `typst` CLI if installed on the server/Docker container.
 * Returns null cleanly if `typst` CLI is unavailable on the host.
 */
export async function compileWithTypstCli(resume: Resume): Promise<Uint8Array | null> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "commitcv-"));
  try {
    const theme = resume.meta.theme || "ats-2026";
    const templateContent =
      theme === "custom" && resume.meta.customTemplateTypst?.trim()
        ? resume.meta.customTemplateTypst
        : await fs.readFile(path.join(process.cwd(), "templates", `${theme}.typ`), "utf8");

    await fs.writeFile(path.join(tmpDir, "resume.json"), JSON.stringify(resume, null, 2), "utf8");
    await fs.writeFile(path.join(tmpDir, "main.typ"), templateContent, "utf8");

    const outPdf = path.join(tmpDir, "resume.pdf");
    await execFileAsync("typst", ["compile", "main.typ", "resume.pdf"], { cwd: tmpDir });
    const bytes = await fs.readFile(outPdf);
    return new Uint8Array(bytes);
  } catch {
    return null;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
