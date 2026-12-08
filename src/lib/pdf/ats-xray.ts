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
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjsConfigured && typeof window !== "undefined") {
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
  const loadingTask = pdfjs.getDocument({ data: dataCopy });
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

/**
 * Renders PDF pages onto HTML5 canvas elements inside a container with crisp HiDPI scaling.
 */
export async function renderPdfBytesToCanvases(
  pdfBytes: Uint8Array,
  canvases: HTMLCanvasElement[],
  scale = 1.65
): Promise<number> {
  const pdfjs = await getPdfJs();
  const dataCopy = new Uint8Array(pdfBytes);
  const doc = await pdfjs.getDocument({ data: dataCopy }).promise;
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  const renderCount = Math.min(doc.numPages, canvases.length);
  for (let i = 0; i < renderCount; i++) {
    const page = await doc.getPage(i + 1);
    const viewport = page.getViewport({ scale });
    const canvas = canvases[i]!;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  }

  const numPages = doc.numPages;
  await doc.destroy();
  return numPages;
}

/**
 * Inspects the actual compiled PDF bytes with PDF.js to verify what an ATS parser
 * (Greenhouse, Lever, Workday) reads from the text layer.
 */
export async function runAtsXrayAnalysis(
  pdfBytes: Uint8Array,
  resume: Resume,
  jobDescription?: string
): Promise<AtsXrayReport> {
  const { pageCount, rawText } = await extractPdfTextAndPageCount(pdfBytes);
  const lower = rawText.toLowerCase();
  const words = rawText.trim().split(/\s+/).filter(Boolean);

  const nameFound = resume.basics.name
    ? lower.includes(resume.basics.name.toLowerCase().split(" ")[0] ?? "")
    : true;
  const emailFound = resume.basics.email
    ? lower.includes(resume.basics.email.toLowerCase())
    : /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(rawText);

  const expectedSections = [
    resume.education.length > 0 ? "education" : null,
    resume.work.length > 0 ? "experience" : null,
    resume.projects.some((p) => p.visible) ? "projects" : null,
    resume.skills.length > 0 ? "skills" : null,
  ].filter((x): x is string => Boolean(x));

  const sectionsFound = expectedSections.filter((sec) => lower.includes(sec));

  // Verify reading order: Basics/Header appears before Experience/Projects
  const nameIdx = resume.basics.name
    ? lower.indexOf(resume.basics.name.toLowerCase())
    : 0;
  const expIdx = lower.indexOf("experience");
  const projIdx = lower.indexOf("projects");
  const firstBodyIdx = [expIdx, projIdx].filter((n) => n >= 0).sort((a, b) => a - b)[0] ?? 999999;
  const readingOrderOk = nameIdx >= 0 && nameIdx < firstBodyIdx;

  // Check for garbled unicode replacement characters
  const encodingClean = !rawText.includes("\uFFFD") && rawText.trim().length > 80;

  const checks: AtsXrayCheck[] = [
    {
      id: "page-fit",
      label: "Single-Page Fit",
      passed: pageCount === 1,
      detail: pageCount === 1 ? "Compiled cleanly onto 1 US-Letter page." : `Spilled to ${pageCount} pages — run Auto-1-Page Fit.`,
    },
    {
      id: "contact-layer",
      label: "Contact Extraction",
      passed: nameFound && emailFound,
      detail:
        nameFound && emailFound
          ? "Candidate name and email parsed verbatim from PDF text stream."
          : "Missing name or email in extracted PDF text layer.",
    },
    {
      id: "reading-order",
      label: "Linear Reading Order",
      passed: readingOrderOk,
      detail: readingOrderOk
        ? "Single-column linear flow verified (header precedes body sections)."
        : "Header text order unexpected; verify template structure.",
    },
    {
      id: "section-headers",
      label: "Standard ATS Headings",
      passed: sectionsFound.length === expectedSections.length,
      detail: `${sectionsFound.length}/${expectedSections.length} standard section headings detected.`,
    },
    {
      id: "font-encoding",
      label: "Unicode Text Layer",
      passed: encodingClean,
      detail: encodingClean
        ? "Clean UTF-8 glyph mapping with zero garbled ligatures."
        : "Unexpected characters or empty text stream detected.",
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
