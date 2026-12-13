import {
  AlignmentType,
  BorderStyle,
  convertInchesToTwip,
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import type { Resume } from "@/lib/schema/resume";

const PAGE_WIDTH_TWIP = convertInchesToTwip(8.5);
const PAGE_HEIGHT_TWIP = convertInchesToTwip(11);

const MONTH_MAP: Record<string, string> = {
  january: "Jan",
  jan: "Jan",
  "01": "Jan",
  "1": "Jan",
  february: "Feb",
  feb: "Feb",
  "02": "Feb",
  "2": "Feb",
  march: "Mar",
  mar: "Mar",
  "03": "Mar",
  "3": "Mar",
  april: "Apr",
  apr: "Apr",
  "04": "Apr",
  "4": "Apr",
  may: "May",
  "05": "May",
  "5": "May",
  june: "Jun",
  jun: "Jun",
  "06": "Jun",
  "6": "Jun",
  july: "Jul",
  jul: "Jul",
  "07": "Jul",
  "7": "Jul",
  august: "Aug",
  aug: "Aug",
  "08": "Aug",
  "8": "Aug",
  september: "Sep",
  sept: "Sep",
  sep: "Sep",
  "09": "Sep",
  "9": "Sep",
  october: "Oct",
  oct: "Oct",
  "10": "Oct",
  november: "Nov",
  nov: "Nov",
  "11": "Nov",
  december: "Dec",
  dec: "Dec",
  "12": "Dec",
};

function normalizeMonthDate(raw?: string): string {
  const d = (raw ?? "").trim();
  if (!d) return "";
  if (/^(present|current)$/i.test(d)) return "Present";
  if (/^\d{4}-\d{1,2}/.test(d)) {
    const [y, m] = d.split("-");
    const normM = MONTH_MAP[(m ?? "").toLowerCase()] ?? m;
    return `${normM} ${y}`;
  }
  if (/^\d{1,2}\/\d{4}$/.test(d)) {
    const [m, y] = d.split("/");
    const normM = MONTH_MAP[(m ?? "").toLowerCase()] ?? m;
    return `${normM} ${y}`;
  }
  if (d.includes(" ")) {
    const [m, y] = d.split(/\s+/);
    const normM = MONTH_MAP[(m ?? "").toLowerCase()] ?? m;
    return y ? `${normM} ${y}` : normM;
  }
  return d;
}

function formatDateRange(start?: string, end?: string, normalize = false): string {
  const s = normalize ? normalizeMonthDate(start) : (start ?? "").trim();
  const e = normalize ? normalizeMonthDate(end) : (end ?? "").trim();
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

function normalizeUrl(raw?: string, prefix?: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return prefix ? `${prefix}${trimmed.replace(/^\/+/, "")}` : `https://${trimmed}`;
}

function cleanUrlLabel(raw: string, prefix?: string): string {
  const full = normalizeUrl(raw, prefix);
  return full.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
}

function extractCustomAccent(typst?: string): { accent: string; link: string } {
  const accentMatch = typst?.match(/#let\s+accent\s*=\s*rgb\(["']#([0-9a-fA-F]{6})["']\)/);
  const linkMatch = typst?.match(/#let\s+link_color\s*=\s*rgb\(["']#([0-9a-fA-F]{6})["']\)/);
  return {
    accent: accentMatch?.[1]?.toUpperCase() || "1B4B82",
    link: linkMatch?.[1]?.toUpperCase() || "1D4ED8",
  };
}

interface DocxStyleSpec {
  accentHex: string;
  linkHex: string;
  textHex: string;
  fontFamily: string;
  bodyHalfPt: number;
  nameHalfPt: number;
  headingHalfPt: number;
  marginVTwip: number;
  marginHTwip: number;
  uppercaseHeadings: boolean;
  normalizeDates: boolean;
  stackedSkills: boolean;
}

function resolveDocxStyle(resume: Resume): DocxStyleSpec {
  const theme = resume.meta.theme ?? "ats-2026";
  const ov = resume.meta.layoutOverrides;

  if (theme === "ats-2026") {
    return {
      accentHex: "000000",
      linkHex: "000000",
      textHex: "000000",
      fontFamily: "Georgia",
      bodyHalfPt: Math.round((ov?.fontSize ?? 10) * 2),
      nameHalfPt: 36,
      headingHalfPt: 22,
      marginVTwip: convertInchesToTwip(ov?.marginV ?? 0.5),
      marginHTwip: convertInchesToTwip(ov?.marginH ?? 0.55),
      uppercaseHeadings: true,
      normalizeDates: true,
      stackedSkills: false,
    };
  }

  if (theme === "classic-academic") {
    return {
      accentHex: "1B4B82",
      linkHex: "1D4ED8",
      textHex: "111111",
      fontFamily: "Georgia",
      bodyHalfPt: Math.round((ov?.fontSize ?? 9.5) * 2),
      nameHalfPt: 38,
      headingHalfPt: 22,
      marginVTwip: convertInchesToTwip(ov?.marginV ?? 0.44),
      marginHTwip: convertInchesToTwip(ov?.marginH ?? 0.5),
      uppercaseHeadings: false,
      normalizeDates: false,
      stackedSkills: true,
    };
  }

  if (theme === "custom") {
    const customColors = extractCustomAccent(resume.meta.customTemplateTypst);
    return {
      accentHex: customColors.accent,
      linkHex: customColors.link,
      textHex: "111111",
      fontFamily: "Georgia",
      bodyHalfPt: Math.round((ov?.fontSize ?? 9.8) * 2),
      nameHalfPt: 38,
      headingHalfPt: 22,
      marginVTwip: convertInchesToTwip(ov?.marginV ?? 0.45),
      marginHTwip: convertInchesToTwip(ov?.marginH ?? 0.52),
      uppercaseHeadings: false,
      normalizeDates: false,
      stackedSkills: true,
    };
  }

  return {
    accentHex: "111111",
    linkHex: "111111",
    textHex: "111111",
    fontFamily: theme === "minimal-mono" ? "Calibri" : "Georgia",
    bodyHalfPt: Math.round((ov?.fontSize ?? 10) * 2),
    nameHalfPt: 38,
    headingHalfPt: 22,
    marginVTwip: convertInchesToTwip(ov?.marginV ?? 0.45),
    marginHTwip: convertInchesToTwip(ov?.marginH ?? 0.5),
    uppercaseHeadings: theme === "jake-ats" || theme === "minimal-mono",
    normalizeDates: false,
    stackedSkills: false,
  };
}

/**
 * Builds a clean, natively editable OpenXML Document (.docx) directly from canonical resume.json.
 * Uses normal linear paragraphs, native right-tab stops (no text boxes or tables),
 * native paragraph bottom borders, and native Word bullet lists so formatting stays intact
 * in both Microsoft Word and Google Docs.
 */
export function buildResumeDocxDocument(resume: Resume): Document {
  const s = resolveDocxStyle(resume);
  const printableWidthTwip = PAGE_WIDTH_TWIP - s.marginHTwip * 2;
  const rightTabStop = [{ type: TabStopType.RIGHT, position: printableWidthTwip }];
  const b = resume.basics;
  const children: Paragraph[] = [];

  const textRun = (
    text: string,
    opts?: { bold?: boolean; italics?: boolean; size?: number; color?: string }
  ) =>
    new TextRun({
      text,
      font: s.fontFamily,
      size: opts?.size ?? s.bodyHalfPt,
      color: opts?.color ?? s.textHex,
      bold: opts?.bold,
      italics: opts?.italics,
    });

  const linkRun = (label: string, url: string, underline = true) =>
    new ExternalHyperlink({
      link: url,
      children: [
        new TextRun({
          text: label,
          font: s.fontFamily,
          size: s.bodyHalfPt - 1,
          color: s.linkHex,
          underline: underline ? {} : undefined,
        }),
      ],
    });

  const sectionHeading = (title: string) =>
    new Paragraph({
      keepNext: true,
      spacing: { before: 140, after: 70 },
      border: {
        bottom: {
          color: s.accentHex,
          size: 6,
          style: BorderStyle.SINGLE,
          space: 2,
        },
      },
      children: [
        textRun(s.uppercaseHeadings ? title.toUpperCase() : title, {
          bold: true,
          size: s.headingHalfPt,
          color: s.accentHex,
        }),
      ],
    });

  const bulletParagraph = (txt: string) =>
    new Paragraph({
      bullet: { level: 0 },
      spacing: { before: 0, after: 35, line: 260 },
      children: [textRun(txt)],
    });

  // --- HEADER (In body flow) ---
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 40 },
      children: [
        textRun(b.name || "Candidate Name", {
          bold: true,
          size: s.nameHalfPt,
          color: s.textHex,
        }),
      ],
    })
  );

  const contactRuns: Array<TextRun | ExternalHyperlink> = [];
  const pushSep = () => {
    if (contactRuns.length > 0) {
      contactRuns.push(textRun("  |  ", { size: s.bodyHalfPt - 1 }));
    }
  };
  if (b.location) {
    pushSep();
    contactRuns.push(textRun(b.location, { size: s.bodyHalfPt - 1 }));
  }
  if (b.email) {
    pushSep();
    contactRuns.push(linkRun(b.email, `mailto:${b.email}`, s.linkHex !== "000000"));
  }
  if (b.phone) {
    pushSep();
    contactRuns.push(textRun(b.phone, { size: s.bodyHalfPt - 1 }));
  }
  if (b.github) {
    pushSep();
    contactRuns.push(
      linkRun(cleanUrlLabel(b.github, "https://github.com/"), normalizeUrl(b.github, "https://github.com/"), s.linkHex !== "000000")
    );
  }
  if (b.linkedin) {
    pushSep();
    contactRuns.push(
      linkRun(
        cleanUrlLabel(b.linkedin, "https://linkedin.com/in/"),
        normalizeUrl(b.linkedin, "https://linkedin.com/in/"),
        s.linkHex !== "000000"
      )
    );
  }
  if (b.url) {
    pushSep();
    contactRuns.push(linkRun(cleanUrlLabel(b.url), normalizeUrl(b.url), s.linkHex !== "000000"));
  }

  if (contactRuns.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 80 },
        children: contactRuns,
      })
    );
  }

  // --- SECTION RENDERERS ---
  const addSummary = () => {
    if (!b.summary?.trim()) return;
    children.push(
      sectionHeading(resume.meta.theme === "ats-2026" ? "Summary" : "Professional Summary")
    );
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 60, line: 264 },
        children: [textRun(b.summary.trim())],
      })
    );
  };

  const addEducation = () => {
    if (resume.education.length === 0) return;
    children.push(sectionHeading("Education"));
    for (const edu of resume.education) {
      const dates = formatDateRange(edu.startDate, edu.endDate, s.normalizeDates);
      const degree = [edu.studyType, edu.area ? `in ${edu.area}` : ""].filter(Boolean).join(" ");
      children.push(
        new Paragraph({
          keepNext: true,
          tabStops: rightTabStop,
          spacing: { before: 20, after: 15 },
          children: [
            textRun(edu.institution, { bold: true }),
            textRun(`\t${dates}`),
          ],
        })
      );
      if (degree || edu.gpa) {
        children.push(
          new Paragraph({
            tabStops: rightTabStop,
            spacing: { before: 0, after: edu.courses?.length ? 20 : 60 },
            children: [
              textRun(degree, { italics: true }),
              ...(edu.gpa ? [textRun(`\tGPA: ${edu.gpa}`, { italics: true })] : []),
            ],
          })
        );
      }
      if (edu.courses && edu.courses.length > 0) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 60 },
            children: [
              textRun("Relevant Coursework: ", { bold: true, size: s.bodyHalfPt - 1 }),
              textRun(edu.courses.join(", "), { size: s.bodyHalfPt - 1 }),
            ],
          })
        );
      }
    }
  };

  const addWork = () => {
    if (resume.work.length === 0) return;
    children.push(
      sectionHeading(resume.meta.theme === "ats-2026" ? "Work Experience" : "Experience")
    );
    for (const job of resume.work) {
      const dates = formatDateRange(job.startDate, job.endDate, s.normalizeDates);
      children.push(
        new Paragraph({
          keepNext: true,
          tabStops: rightTabStop,
          spacing: { before: 25, after: 15 },
          children: [
            textRun(job.position, { bold: true }),
            textRun(`\t${dates}`),
          ],
        })
      );
      children.push(
        new Paragraph({
          keepNext: job.highlights.length > 0,
          tabStops: rightTabStop,
          spacing: { before: 0, after: 35 },
          children: [
            textRun(job.company, { italics: true }),
            ...(job.location ? [textRun(`\t${job.location}`, { italics: true })] : []),
          ],
        })
      );
      for (const h of job.highlights) {
        if (h.text.trim()) children.push(bulletParagraph(h.text.trim()));
      }
    }
  };

  const addProjects = () => {
    const visibleProjects = resume.projects.filter((p) => p.visible);
    if (visibleProjects.length === 0) return;
    children.push(sectionHeading("Projects"));
    for (const proj of visibleProjects) {
      const title = proj.subtitle ? `${proj.name}, ${proj.subtitle}` : proj.name;
      const rightUrl = proj.url ? cleanUrlLabel(proj.url) : "";
      const titleRuns: Array<TextRun | ExternalHyperlink> = [textRun(title, { bold: true })];
      if (!s.stackedSkills && proj.techStack.length > 0) {
        titleRuns.push(textRun(` | ${proj.techStack.join(", ")}`, { italics: true, size: s.bodyHalfPt - 1 }));
      }
      if (rightUrl) {
        titleRuns.push(textRun("\t"));
        titleRuns.push(linkRun(rightUrl, normalizeUrl(proj.url), s.linkHex !== "000000"));
      }
      children.push(
        new Paragraph({
          keepNext: true,
          tabStops: rightTabStop,
          spacing: { before: 30, after: s.stackedSkills && proj.techStack.length > 0 ? 15 : 30 },
          children: titleRuns,
        })
      );
      if (s.stackedSkills && proj.techStack.length > 0) {
        children.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: 0, after: 25 },
            children: [
              textRun(proj.techStack.join("  •  "), {
                italics: true,
                size: s.bodyHalfPt - 1,
                color: "2B313C",
              }),
            ],
          })
        );
      }
      for (const h of proj.highlights) {
        if (h.text.trim()) children.push(bulletParagraph(h.text.trim()));
      }
    }
  };

  const addSkills = () => {
    if (resume.skills.length === 0) return;
    children.push(sectionHeading("Technical Skills"));
    for (const cat of resume.skills) {
      if (cat.keywords.length === 0) continue;
      if (s.stackedSkills) {
        children.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: 20, after: 10 },
            children: [textRun(cat.category, { bold: true })],
          })
        );
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 45 },
            children: [textRun(cat.keywords.join("  •  "))],
          })
        );
      } else {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 30, line: 255 },
            children: [
              textRun(`${cat.category}: `, { bold: true }),
              textRun(cat.keywords.join(", ")),
            ],
          })
        );
      }
    }
  };

  const addLeadership = () => {
    if (!resume.leadership || resume.leadership.length === 0) return;
    children.push(sectionHeading("Leadership & Activities"));
    for (const item of resume.leadership) {
      const dates = formatDateRange(item.startDate, item.endDate, s.normalizeDates);
      const org = item.organization ? `, ${item.organization}` : "";
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          tabStops: rightTabStop,
          spacing: { before: 10, after: item.description ? 15 : 35 },
          children: [
            textRun(item.role, { bold: true }),
            ...(org ? [textRun(org)] : []),
            ...(dates ? [textRun(`\t${dates}`, { italics: true })] : []),
          ],
        })
      );
      if (item.description.trim()) {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { before: 0, after: 35 },
            children: [textRun(item.description.trim(), { size: s.bodyHalfPt - 1 })],
          })
        );
      }
    }
  };

  const addAchievements = () => {
    if (resume.achievements.length === 0) return;
    children.push(
      sectionHeading(
        resume.meta.theme === "ats-2026"
          ? "Certifications & Achievements"
          : "Certifications"
      )
    );
    for (const a of resume.achievements) {
      const meta = [a.issuer, s.normalizeDates ? normalizeMonthDate(a.date) : a.date]
        .filter(Boolean)
        .join(", ");
      const suffix = meta ? ` (${meta})` : "";
      const desc = a.description ? ` — ${a.description}` : "";
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 0, after: 30 },
          children: [
            textRun(a.title, { bold: true }),
            ...(suffix ? [textRun(suffix)] : []),
            ...(desc ? [textRun(desc)] : []),
          ],
        })
      );
    }
  };

  addSummary();
  if ((resume.meta.careerStage ?? "entry") === "experienced") {
    addWork();
    addSkills();
    addProjects();
    addEducation();
  } else {
    addEducation();
    addSkills();
    addProjects();
    addWork();
  }
  addLeadership();
  addAchievements();

  return new Document({
    creator: "CommitCV",
    title: `${b.name || "Developer"} Resume`,
    description: "ATS-friendly resume generated cleanly from canonical resume.json",
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_TWIP, height: PAGE_HEIGHT_TWIP },
            margin: {
              top: s.marginVTwip,
              bottom: s.marginVTwip,
              left: s.marginHTwip,
              right: s.marginHTwip,
            },
          },
        },
        children,
      },
    ],
  });
}

export async function exportResumeToDocxBlob(resume: Resume): Promise<Blob> {
  const doc = buildResumeDocxDocument(resume);
  return Packer.toBlob(doc);
}

export async function exportResumeToDocxBytes(resume: Resume): Promise<Uint8Array> {
  const doc = buildResumeDocxDocument(resume);
  return Packer.toBuffer(doc);
}
