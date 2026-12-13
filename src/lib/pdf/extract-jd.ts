"use client";

import { extractPdfTextAndPageCount } from "./ats-xray";

/**
 * Extracts clean plain text from an uploaded Job Description (.pdf, .txt, or .md)
 * entirely in-browser so it can pre-populate Target JD inputs immediately.
 */
export async function extractJobDescriptionFromFile(file: File): Promise<{
  text: string;
  pageCount?: number;
}> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Job Description file is too large (max 10 MB).");
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".pdf")) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { rawText, pageCount } = await extractPdfTextAndPageCount(bytes);
    const cleaned = rawText
      .replace(/\n*--- PAGE BREAK ---\n*/g, "\n\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, 8000);

    if (!cleaned) {
      throw new Error("Could not extract readable text from that PDF (it may be scanned images).");
    }
    return { text: cleaned, pageCount };
  }

  if (lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
    const text = (await file.text()).trim().slice(0, 8000);
    if (!text) {
      throw new Error("Uploaded file is empty.");
    }
    return { text };
  }

  throw new Error("Please upload a .pdf, .txt, or .md Job Description file.");
}
