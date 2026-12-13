"use client";

import type { Resume } from "@/lib/schema/resume";

export interface AtsXrayCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface AtsXrayReport {
  pageCount: number;
  rawText: string;
  wordCount: number;
  characterCount: number;
  checks: AtsXrayCheck[];
  jdMatch?: {
    matched: string[];
    missing: string[];
    score: number;
  };
}

let pdfjsConfigured = false;

async function getPdfJs() {
  if (typeof window === "undefined") {
    return import("pdfjs-dist/legacy/build/pdf.mjs");
  }
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjsConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    pdfjsConfigured = true;
  }
  return pdfjs;
}

/**
 * Extracts raw text per page from any PDF Uint8Array in the browser.
 * Used both for LinkedIn "Save to PDF" drag-and-drop and ATS X-Ray verification.
 */
export async function extractPdfTextAndPageCount(pdfBytes: Uint8Array): Promise<{
  pageCount: number;
  rawText: string;
  pages: string[];
}> {
  const pdfjs = await getPdfJs();
  const dataCopy = new Uint8Array(pdfBytes);
  const loadingTask = pdfjs.getDocument({
    data: dataCopy,
    ...(typeof window === "undefined" ? { useWorkerFetch: false, verbosity: 0 } : {}),
  });
  const doc = await loadingTask.promise;

  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = "";

    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += (currentLine && item.str ? " " : "") + item.str;
      }
      lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
    pages.push(lines.join("\n"));
  }

  const rawText = pages.join("\n\n--- PAGE BREAK ---\n\n");
  await doc.destroy();

  return {
    pageCount: doc.numPages,
    rawText,
    pages,
  };
}

const activeCanvasTasks = new WeakMap<
  HTMLCanvasElement,
  { cancel: () => void; promise: Promise<unknown> }
>();
const canvasRenderSeq = new WeakMap<HTMLCanvasElement, number>();

/**
 * Renders PDF pages onto HTML5 canvas elements inside a container with crisp HiDPI scaling.
 * Cancels & awaits any overlapping render on the same canvas so React StrictMode / rapid edits
 * never trigger PDF.js "Cannot use the same canvas during multiple render() operations".
 */
export async function renderPdfBytesToCanvases(
  pdfBytes: Uint8Array,
  canvases: HTMLCanvasElement[],
  scale = 1.65,
  isCancelled?: () => boolean
): Promise<number> {
  const tokens = canvases.map((canvas) => {
    const seq = (canvasRenderSeq.get(canvas) ?? 0) + 1;
    canvasRenderSeq.set(canvas, seq);
    return seq;
  });

  if (isCancelled?.()) return 0;

  const pdfjs = await getPdfJs();
  if (isCancelled?.()) return 0;

  const dataCopy = new Uint8Array(pdfBytes);
  const doc = await pdfjs.getDocument({ data: dataCopy }).promise;
  const numPages = doc.numPages;

  try {
    if (isCancelled?.()) return numPages;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const renderCount = Math.min(numPages, canvases.length);

    for (let i = 0; i < renderCount; i++) {
      if (isCancelled?.()) break;
      const canvas = canvases[i]!;
      const expectedSeq = tokens[i]!;
      if (canvasRenderSeq.get(canvas) !== expectedSeq) continue;

      const prevTask = activeCanvasTasks.get(canvas);
      if (prevTask) {
        try {
          prevTask.cancel();
        } catch {
          // Ignore if already finished
        }
        await prevTask.promise.catch(() => {});
      }

      if (isCancelled?.() || canvasRenderSeq.get(canvas) !== expectedSeq) continue;

      const page = await doc.getPage(i + 1);
      if (isCancelled?.() || canvasRenderSeq.get(canvas) !== expectedSeq) continue;

      const viewport = page.getViewport({ scale });
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const task = page.render({ canvasContext: ctx, viewport, canvas });
      activeCanvasTasks.set(canvas, task);
      try {
        await task.promise;
      } catch (err) {
        if (!(err instanceof Error && err.name === "RenderingCancelledException")) {
          // Ignore normal cancellation errors cleanly
          const msg = err instanceof Error ? err.message : String(err);
          if (!msg.toLowerCase().includes("cancel")) {
            throw err;
          }
        }
      } finally {
        if (activeCanvasTasks.get(canvas) === task) {
          activeCanvasTasks.delete(canvas);
        }
      }
    }
  } finally {
    await doc.destroy().catch(() => {});
  }

  return numPages;
}

/**
 * Inspects the actual compiled PDF bytes with PDF.js to verify text-layer
 * compatibility (reading order, contact extraction, standard headers, Unicode glyphs,
 * consistent dates, and 1-page limit) alongside optional JD keyword overlap.
 */
export async function runAtsXrayAnalysis(
  pdfBytes: Uint8Array,
  resume: Resume,
  jobDescription?: string
): Promise<AtsXrayReport> {
  const { pageCount, rawText } = await extractPdfTextAndPageCount(pdfBytes);
  const lower = rawText.toLowerCase();
  const nonEmptyLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const words = rawText.trim().split(/\s+/).filter(Boolean);

  // 1. Page Count Check
  const targetPages = resume.meta.targetPageCount ?? 1;
  const pageFitOk = pageCount <= targetPages;

  // 2. Contact Extraction Check (Name, Email, GitHub/LinkedIn URLs, Phone digits)
  const nameTokens = resume.basics.name
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const nameFound =
    nameTokens.length > 0 ? nameTokens.every((t) => lower.includes(t)) : nonEmptyLines.length > 0;
  const emailFound = resume.basics.email
    ? lower.includes(resume.basics.email.toLowerCase())
    : /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(rawText);

  const normalizeHandle = (raw: string) =>
    raw
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?/, "")
      .replace(/\/+$/, "");

  const ghHandle = resume.basics.github
    ? normalizeHandle(resume.basics.github).replace(/^github\.com\//, "")
    : "";
  const ghFound = ghHandle ? lower.includes(ghHandle) : true;

  const liHandle = resume.basics.linkedin
    ? normalizeHandle(resume.basics.linkedin).replace(/^linkedin\.com\/in\//, "")
    : "";
  const liFound = liHandle ? lower.includes(liHandle) : true;

  const phoneDigits = (resume.basics.phone || "").replace(/\D/g, "");
  const rawDigits = rawText.replace(/\D/g, "");
  const phoneFound = phoneDigits.length >= 7 ? rawDigits.includes(phoneDigits.slice(-7)) : true;

  const contactMissing: string[] = [];
  if (!nameFound) contactMissing.push("name");
  if (!emailFound) contactMissing.push("email");
  if (!ghFound) contactMissing.push("GitHub");
  if (!liFound) contactMissing.push("LinkedIn");
  if (!phoneFound) contactMissing.push("phone");
  const contactOk = contactMissing.length === 0;

  // 3. Linear Reading Order Check (Name + contact within first 10 lines & before body sections)
  const headerWindow = nonEmptyLines.slice(0, 10).join("\n").toLowerCase();
  const headerHasName =
    nameTokens.length > 0 ? nameTokens.every((t) => headerWindow.includes(t)) : false;
  const headerHasContact =
    /@|github\.com|linkedin\.com|\+?\d{3}[\s.-]?\d{3}/i.test(headerWindow);
  const nameIdx = resume.basics.name ? lower.indexOf(resume.basics.name.toLowerCase()) : 0;
  const bodyIndices = [
    lower.search(/\b(work\s+)?experience\b/),
    lower.search(/\beducation\b/),
    lower.search(/\bprojects\b/),
    lower.search(/\b(technical\s+)?skills\b/),
  ].filter((n) => n >= 0);
  const firstBodyIdx = bodyIndices.length > 0 ? Math.min(...bodyIndices) : 999999;
  const readingOrderOk =
    headerHasName && headerHasContact && nameIdx >= 0 && nameIdx < firstBodyIdx;

  // 4. Standard Section Headings Check
  const expectedSections: Array<{ label: string; re: RegExp }> = [];
  if (resume.education.length > 0) {
    expectedSections.push({ label: "Education", re: /\beducation\b/i });
  }
  if (resume.work.length > 0) {
    expectedSections.push({ label: "Work Experience", re: /\b(work\s+)?experience\b/i });
  }
  if (resume.projects.some((p) => p.visible)) {
    expectedSections.push({ label: "Projects", re: /\bprojects\b/i });
  }
  if (resume.skills.length > 0) {
    expectedSections.push({
      label: "Technical Skills",
      re: /\b(technical\s+)?skills|core\s+stack\b/i,
    });
  }
  const sectionsFound = expectedSections.filter((sec) => sec.re.test(rawText));

  // 5. Unicode & Ligature Integrity Check
  const hasReplacementChar = rawText.includes("\uFFFD");
  const puaMatches = rawText.match(/[\uE000-\uF8FF]/g) ?? [];
  const ligatureMatches = rawText.match(/[\uFB00-\uFB06]/g) ?? [];
  const encodingClean =
    !hasReplacementChar &&
    puaMatches.length === 0 &&
    ligatureMatches.length === 0 &&
    rawText.trim().length > 80;

  // 6. Date Consistency Check across extracted PDF text
  const detectedDateStyles = new Set<string>();
  if (/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b/i.test(rawText)) {
    detectedDateStyles.add("MMM YYYY");
  }
  if (/\b\d{1,2}\/\d{4}\b/.test(rawText)) {
    detectedDateStyles.add("MM/YYYY");
  }
  if (/\b\d{4}-\d{2}\b/.test(rawText)) {
    detectedDateStyles.add("YYYY-MM");
  }
  if (/(?:^|\s)'\d{2}\b/.test(rawText)) {
    detectedDateStyles.add("'YY");
  }
  const datesConsistent =
    !detectedDateStyles.has("'YY") && detectedDateStyles.size <= 1;

  const checks: AtsXrayCheck[] = [
    {
      id: "page-fit",
      label: "Page Count Limit",
      passed: pageFitOk,
      detail: pageFitOk
        ? `Compiled cleanly onto ${pageCount}/${targetPages} US-Letter page.`
        : `Spilled to ${pageCount} pages (target ${targetPages}) — run Auto-Fit.`,
    },
    {
      id: "contact-layer",
      label: "Contact Extraction",
      passed: contactOk,
      detail: contactOk
        ? "Name, email, and profile links/phone survived in raw PDF text stream."
        : `Missing from extracted PDF text: ${contactMissing.join(", ")}.`,
    },
    {
      id: "reading-order",
      label: "Linear Reading Order",
      passed: readingOrderOk,
      detail: readingOrderOk
        ? "Name and contact appear in top 10 lines before all body sections."
        : "Header info missing from top 10 lines or obscured by page header/columns.",
    },
    {
      id: "section-headers",
      label: "Standard Section Headings",
      passed: sectionsFound.length === expectedSections.length,
      detail: `${sectionsFound.length}/${expectedSections.length} standard section headings detected in PDF text stream.`,
    },
    {
      id: "font-encoding",
      label: "Unicode & Ligature Integrity",
      passed: encodingClean,
      detail: encodingClean
        ? "Pure UTF-8 ASCII text with 0 broken ligatures or PUA icon glyphs."
        : `Detected glyph issues (${hasReplacementChar ? "FFFD " : ""}${puaMatches.length} PUA icons, ${ligatureMatches.length} fused ligatures).`,
    },
    {
      id: "date-consistency",
      label: "Date Format Consistency",
      passed: datesConsistent,
      detail: datesConsistent
        ? `Consistent date formatting (${Array.from(detectedDateStyles).join(", ") || "clean"}).`
        : `Mixed/abbreviated date formats detected (${Array.from(detectedDateStyles).join(", ")}). Normalize to MMM YYYY.`,
    },
  ];

  let jdMatch: AtsXrayReport["jdMatch"];
  if (jobDescription && jobDescription.trim().length > 15) {
    const tokens = Array.from(
      new Set(
        jobDescription
          .match(/\b[A-Za-z][A-Za-z0-9.+#/-]{1,24}\b/g)
          ?.filter(
            (w) =>
              w.length >= 2 &&
              !/^(and|the|for|with|that|this|from|have|will|your|you|our|are|was|were|into|over|such|more|than|able|work|team|role|experience|years|using|build|building)$/i.test(
                w
              )
          ) ?? []
      )
    ).slice(0, 35);

    const matched = tokens.filter((t) => lower.includes(t.toLowerCase()));
    const missing = tokens.filter((t) => !lower.includes(t.toLowerCase())).slice(0, 15);
    jdMatch = {
      matched,
      missing,
      score: tokens.length > 0 ? Math.round((matched.length / tokens.length) * 100) : 0,
    };
  }

  return {
    pageCount,
    rawText,
    wordCount: words.length,
    characterCount: rawText.length,
    checks,
    jdMatch,
  };
}
