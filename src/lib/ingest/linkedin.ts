import JSZip from "jszip";
import Papa from "papaparse";
import type { LanguageModel } from "ai";
import { parseLinkedInPdfTextWithAi } from "@/lib/ai/agents";
import type {
  AchievementEntry,
  EducationEntry,
  Resume,
  SkillCategory,
  WorkEntry,
} from "@/lib/schema/resume";

export interface LinkedInSeedResult {
  seed: Partial<Resume>;
  stats: {
    source: "linkedin-pdf" | "linkedin-zip" | "linkedin-json";
    workCount: number;
    educationCount: number;
    skillCount: number;
    achievementCount: number;
  };
}

function normalizeDateRange(startedOn?: string, finishedOn?: string): {
  startDate: string;
  endDate: string;
} {
  return {
    startDate: (startedOn || "").trim(),
    endDate: (finishedOn || "").trim() || "Present",
  };
}

function splitBullets(description?: string): string[] {
  if (!description) return [];
  return description
    .split(/\r?\n|•|▪/)
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line.length >= 8)
    .slice(0, 5);
}

/**
 * Path 2: Deterministic parser for LinkedIn's official Data Archive .zip
 * Parses Profile.csv, Positions.csv, Education.csv, Skills.csv, Certifications.csv with zero AI tokens.
 */
export async function parseLinkedInExportZip(zipBuffer: ArrayBuffer | Uint8Array): Promise<LinkedInSeedResult> {
  const zip = await JSZip.loadAsync(zipBuffer);

  const readCsv = async (targetName: string): Promise<Array<Record<string, string>>> => {
    const fileKey = Object.keys(zip.files).find(
      (name) => name.toLowerCase().endsWith(`/${targetName.toLowerCase()}`) || name.toLowerCase() === targetName.toLowerCase()
    );
    if (!fileKey) return [];
    const text = await zip.files[fileKey]!.async("string");
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    return parsed.data ?? [];
  };

  const [profiles, positions, educations, skillsRows, certs] = await Promise.all([
    readCsv("Profile.csv"),
    readCsv("Positions.csv"),
    readCsv("Education.csv"),
    readCsv("Skills.csv"),
    readCsv("Certifications.csv"),
  ]);

  const p = profiles[0] ?? {};
  const fullName = [p["First Name"], p["Last Name"]].filter(Boolean).join(" ").trim();

  const work: WorkEntry[] = positions.map((pos, idx) => {
    const { startDate, endDate } = normalizeDateRange(pos["Started On"], pos["Finished On"]);
    const bullets = splitBullets(pos["Description"]);
    return {
      id: `li-work-${idx + 1}`,
      company: (pos["Company Name"] || "Company").trim(),
      position: (pos["Title"] || "Role").trim(),
      location: (pos["Location"] || "").trim(),
      startDate,
      endDate,
      highlights: bullets.map((text, bIdx) => ({
        id: `li-wh-${idx + 1}-${bIdx + 1}`,
        text,
        source: "linkedin" as const,
        locked: false,
      })),
    };
  });

  const education: EducationEntry[] = educations.map((edu, idx) => ({
    id: `li-edu-${idx + 1}`,
    institution: (edu["School Name"] || "University").trim(),
    studyType: (edu["Degree Name"] || "").trim(),
    area: (edu["Notes"] || "").trim(),
    startDate: (edu["Start Date"] || "").trim(),
    endDate: (edu["End Date"] || "").trim(),
  }));

  const skillKeywords = skillsRows
    .map((row) => (row["Name"] || Object.values(row)[0] || "").trim())
    .filter(Boolean);

  const skills: SkillCategory[] =
    skillKeywords.length > 0
      ? [
          {
            id: "li-skills",
            category: "LinkedIn Skills",
            keywords: Array.from(new Set(skillKeywords)).slice(0, 24),
          },
        ]
      : [];

  const achievements: AchievementEntry[] = certs.map((c, idx) => ({
    id: `li-cert-${idx + 1}`,
    title: (c["Name"] || "Certification").trim(),
    issuer: (c["Authority"] || "").trim() || undefined,
    date: (c["Started On"] || "").trim() || undefined,
  }));

  const seed: Partial<Resume> = {
    basics: {
      name: fullName,
      label: (p["Headline"] || "").trim(),
      email: (p["Email Address"] || "").trim(),
      phone: "",
      location: (p["Geo Location"] || p["Address"] || "").trim(),
      url: (p["Websites"] || "").trim(),
      github: "",
      linkedin: "",
      summary: (p["Summary"] || "").trim() || undefined,
    },
    work,
    education,
    skills,
    achievements,
  };

  return {
    seed,
    stats: {
      source: "linkedin-zip",
      workCount: work.length,
      educationCount: education.length,
      skillCount: skillKeywords.length,
      achievementCount: achievements.length,
    },
  };
}

/**
 * Heuristic fallback parser for LinkedIn "Save to PDF" raw extracted text
 * when no LLM API key is configured.
 */
export function heuristicParseLinkedInPdfText(rawText: string): Partial<Resume> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}|\d{10})/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i);

  const sectionHeaders = new Map<string, string>([
    ["contact", "Contact"],
    ["professional summary", "Summary"],
    ["summary", "Summary"],
    ["top skills", "Top Skills"],
    ["technical skills", "Top Skills"],
    ["skills", "Top Skills"],
    ["languages", "Languages"],
    ["certifications", "Certifications"],
    ["honors-awards", "Certifications"],
    ["achievements", "Certifications"],
    ["experience", "Experience"],
    ["education", "Education"],
    ["leadership", "Leadership"],
    ["leadership & activities", "Leadership"],
    ["activities", "Leadership"],
  ]);

  const sections = new Map<string, string[]>();
  let currentSection = "Header";
  sections.set(currentSection, []);

  for (const line of lines) {
    const normalizedHeader = sectionHeaders.get(line.toLowerCase());
    if (normalizedHeader) {
      currentSection = normalizedHeader;
      if (!sections.has(currentSection)) sections.set(currentSection, []);
    } else {
      sections.get(currentSection)!.push(line);
    }
  }

  const headerLines = sections.get("Header") ?? [];
  const expLines = sections.get("Experience") ?? [];
  const eduLines = sections.get("Education") ?? [];
  const skillLines = sections.get("Top Skills") ?? [];
  const leadershipLines = sections.get("Leadership") ?? [];
  const certLines = sections.get("Certifications") ?? [];

  // Parse simple date-anchored Experience blocks
  const work: WorkEntry[] = [];
  const dateRangeRe = /([A-Z][a-z]+\s+\d{4}|\d{4})\s*[-–]\s*([A-Z][a-z]+\s+\d{4}|Present|\d{4})/;
  for (let i = 0; i < expLines.length; i++) {
    const match = expLines[i]!.match(dateRangeRe);
    if (match) {
      const position = expLines[i - 1] || "Software Engineer";
      const company = expLines[i - 2] || "Company";
      const nextBullets: string[] = [];
      let j = i + 1;
      while (j < expLines.length && !expLines[j]!.match(dateRangeRe) && nextBullets.length < 4) {
        const candidate = expLines[j]!;
        if (candidate.length > 24 && !/^\d+\s+(year|month)/i.test(candidate)) {
          nextBullets.push(candidate.replace(/^[•\-*]\s*/, ""));
        }
        j++;
      }
      work.push({
        id: `li-pdf-work-${work.length + 1}`,
        company,
        position,
        location: "",
        startDate: match[1] ?? "",
        endDate: match[2] ?? "Present",
        highlights: nextBullets.map((text, bIdx) => ({
          id: `li-pdf-wh-${work.length + 1}-${bIdx + 1}`,
          text,
          source: "linkedin" as const,
          locked: false,
        })),
      });
    }
  }

  const education: EducationEntry[] = [];
  for (let i = 0; i < eduLines.length; i++) {
    const match = eduLines[i]!.match(/(\d{4})\s*[-–]\s*(\d{4}|Present)/);
    if (match) {
      education.push({
        id: `li-pdf-edu-${education.length + 1}`,
        institution: eduLines[Math.max(0, i - 2)] || "University",
        studyType: eduLines[Math.max(0, i - 1)] || "",
        area: "",
        startDate: match[1] ?? "",
        endDate: match[2] ?? "",
      });
    }
  }

  const skills: SkillCategory[] =
    skillLines.length > 0
      ? [
          {
            id: "li-pdf-skills",
            category: "Top Skills (LinkedIn)",
            keywords: skillLines.slice(0, 15),
          },
        ]
      : [];

  const leadership = leadershipLines
    .filter((l) => l.length > 4)
    .slice(0, 6)
    .map((line, idx) => {
      const cleaned = line.replace(/^[•\-*]\s*/, "");
      const [rolePart, orgPart] = cleaned.split(",").map((s) => s.trim());
      return {
        id: `li-lead-${idx + 1}`,
        role: rolePart || cleaned,
        organization: orgPart || "",
        startDate: "",
        endDate: "",
        description: "",
      };
    });

  const achievements: AchievementEntry[] = certLines
    .filter((l) => l.length > 4)
    .slice(0, 8)
    .map((title, idx) => ({
      id: `li-cert-${idx + 1}`,
      title: title.replace(/^[•\-*]\s*/, ""),
    }));

  return {
    basics: {
      name: headerLines[0] || "",
      label: headerLines[1] || "",
      email: emailMatch?.[0] || "",
      phone: phoneMatch?.[0] || "",
      location: headerLines[2] || "",
      url: "",
      github: githubMatch?.[0] || "",
      linkedin: linkedinMatch?.[0] || "",
      summary: (sections.get("Summary") ?? []).join(" ").slice(0, 450) || undefined,
    },
    work,
    education,
    leadership,
    skills,
    achievements,
  };
}

/**
 * Path 1: Parse extracted LinkedIn "Save to PDF" text via AI (with deterministic heuristic fallback).
 */
export async function parseLinkedInPdfText(
  rawText: string,
  model: LanguageModel | null
): Promise<LinkedInSeedResult> {
  let seed: Partial<Resume>;
  if (model) {
    try {
      seed = await parseLinkedInPdfTextWithAi({ model, rawText });
    } catch {
      seed = heuristicParseLinkedInPdfText(rawText);
    }
  } else {
    seed = heuristicParseLinkedInPdfText(rawText);
  }

  return {
    seed,
    stats: {
      source: "linkedin-pdf",
      workCount: seed.work?.length ?? 0,
      educationCount: seed.education?.length ?? 0,
      skillCount: seed.skills?.reduce((acc, s) => acc + s.keywords.length, 0) ?? 0,
      achievementCount: seed.achievements?.length ?? 0,
    },
  };
}

/**
 * Merges a LinkedIn seed cleanly into an existing Resume without clobbering locked bullets
 * or overwriting existing GitHub projects.
 */
export function mergeLinkedInSeedIntoResume(current: Resume, seed: Partial<Resume>): Resume {
  const b = seed.basics;
  const lockedWorkEntries = current.work.filter((w) => w.highlights.some((h) => h.locked));
  let mergedWork = current.work;
  if (seed.work && seed.work.length > 0) {
    const incomingCompanies = new Set(seed.work.map((w) => w.company.toLowerCase()));
    const preserved = lockedWorkEntries.filter((w) => !incomingCompanies.has(w.company.toLowerCase()));
    const incomingWithLockedPreserved = seed.work.map((incoming) => {
      const prev = current.work.find(
        (w) => w.company.toLowerCase() === incoming.company.toLowerCase()
      );
      if (!prev) return incoming;
      const lockedHighlights = prev.highlights.filter((h) => h.locked);
      if (lockedHighlights.length === 0) return incoming;
      return {
        ...incoming,
        highlights: [
          ...lockedHighlights,
          ...incoming.highlights.filter(
            (h) => !lockedHighlights.some((lh) => lh.text === h.text)
          ),
        ],
      };
    });
    mergedWork = [...preserved, ...incomingWithLockedPreserved];
  }

  return {
    ...current,
    meta: {
      ...current.meta,
      lastSyncedAt: new Date().toISOString(),
    },
    basics: {
      ...current.basics,
      name: b?.name || current.basics.name,
      label: b?.label || current.basics.label,
      email: b?.email || current.basics.email,
      phone: b?.phone || current.basics.phone,
      location: b?.location || current.basics.location,
      linkedin: b?.linkedin || current.basics.linkedin,
      github: b?.github || current.basics.github,
      summary: b?.summary ?? current.basics.summary,
    },
    work: mergedWork,
    projects:
      seed.projects && seed.projects.length > 0 && current.projects.length === 0
        ? seed.projects
        : current.projects,
    education: seed.education && seed.education.length > 0 ? seed.education : current.education,
    leadership:
      seed.leadership && seed.leadership.length > 0 ? seed.leadership : current.leadership,
    skills:
      seed.skills && seed.skills.length > 0
        ? mergeSkillCategories(current.skills, seed.skills)
        : current.skills,
    achievements:
      seed.achievements && seed.achievements.length > 0
        ? seed.achievements
        : current.achievements,
  };
}

function mergeSkillCategories(existing: SkillCategory[], incoming: SkillCategory[]): SkillCategory[] {
  const byCategory = new Map<string, SkillCategory>();
  for (const cat of existing) {
    byCategory.set(cat.category.toLowerCase(), { ...cat, keywords: [...cat.keywords] });
  }
  for (const cat of incoming) {
    const key = cat.category.toLowerCase();
    const prev = byCategory.get(key);
    if (prev) {
      prev.keywords = Array.from(new Set([...prev.keywords, ...cat.keywords]));
    } else {
      byCategory.set(key, cat);
    }
  }
  return Array.from(byCategory.values());
}
