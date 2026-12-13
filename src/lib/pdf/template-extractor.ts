import { existsSync } from "node:fs";
import path from "node:path";

export type ResumeSectionKey =
  | "summary"
  | "education"
  | "work"
  | "projects"
  | "leadership"
  | "skills"
  | "achievements";

export interface ExtractedPdfLayoutSpec {
  sourceFileName: string;
  headerAlign: "center" | "left";
  accentHex: string;
  linkHex: string;
  headingCase: "title" | "upper";
  showHeadingRule: boolean;
  bodyFontSize: number;
  marginV: number;
  marginH: number;
  bulletSeparator: string;
  skillLayout: "stacked" | "inline";
  projectLayout: "two-line-italic-stack" | "single-line-pipe";
  sectionOrder: ResumeSectionKey[];
  summaryText: string;
}

const DEFAULT_ORDER: ResumeSectionKey[] = [
  "summary",
  "education",
  "work",
  "projects",
  "leadership",
  "skills",
  "achievements",
];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number(val.toFixed(2))));
}

function rgbToHex(r: number, g: number, b: number): string {
  const norm = (v: number) => {
    const byte = v <= 1 && (r <= 1 && g <= 1 && b <= 1) ? Math.round(v * 255) : Math.round(v);
    return Math.min(255, Math.max(0, byte)).toString(16).padStart(2, "0");
  };
  return `#${norm(r)}${norm(g)}${norm(b)}`;
}

function isNoticeableAccentColor(r: number, g: number, b: number): boolean {
  const scale = r <= 1 && g <= 1 && b <= 1 ? 255 : 1;
  const rr = r * scale;
  const gg = g * scale;
  const bb = b * scale;
  // Ignore near-black, pure white, or neutral grays
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const saturationDelta = max - min;
  return saturationDelta >= 22 && max > 35 && min < 230;
}

function detectSectionFromHeading(line: string): ResumeSectionKey | null {
  const clean = line.trim().toLowerCase().replace(/[^a-z&\s]/g, " ").replace(/\s+/g, " ");
  if (clean.length > 42) return null;
  if (/^(professional\s+)?(summary|profile|objective|about)$/.test(clean)) return "summary";
  if (/^education|academic/.test(clean)) return "education";
  if (/^(work\s+)?experience|employment|career history$/.test(clean)) return "work";
  if (/^(selected\s+|open\s+source\s+&?\s*)?projects$/.test(clean)) return "projects";
  if (/^leadership|activities|extracurricular|volunteering|community/.test(clean)) {
    return "leadership";
  }
  if (/^(technical\s+|core\s+)?(skills|stack|technologies|competencies)$/.test(clean)) {
    return "skills";
  }
  if (/^certifications?|achievements?|awards?|honors/.test(clean)) return "achievements";
  return null;
}

/**
 * Inspects a dropped reference resume PDF with PDF.js (coordinates, font sizes, margins,
 * dominant accent RGB fill color, section order, and bullet style) and builds a deterministic
 * Typst template replicating its visual format for any canonical resume.json.
 */
export async function extractPdfLayoutSpec(
  pdfBytes: Uint8Array,
  sourceFileName = "reference.pdf"
): Promise<{ spec: ExtractedPdfLayoutSpec; typstSource: string }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const stdFontsDir = path.join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts");
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(pdfBytes),
    useWorkerFetch: false,
    verbosity: 0,
    ...(existsSync(stdFontsDir)
      ? { standardFontDataUrl: `${stdFontsDir.replaceAll("\\", "/")}/` }
      : {}),
  }).promise;

  let pageWidth = 612;
  let pageHeight = 792;
  let minX = pageWidth;
  let maxX = 0;
  let maxY = 0;

  interface TextRow {
    text: string;
    x: number;
    endX: number;
    y: number;
    fontSize: number;
  }

  const rows: TextRow[] = [];
  const accentCounts = new Map<string, number>();
  let uppercaseHeadingCount = 0;
  let titleHeadingCount = 0;
  let bulletDotCount = 0;
  let inlineColonSkillsCount = 0;

  try {
    const pagesToScan = Math.min(doc.numPages, 2);
    for (let p = 1; p <= pagesToScan; p++) {
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      if (p === 1) {
        pageWidth = vp.width;
        pageHeight = vp.height;
      }

      // Inspect fill colors in operator list (page 1 accent headings/links)
      try {
        const opList = await page.getOperatorList();
        const setRgbOp = pdfjs.OPS.setFillRGBColor;
        for (let i = 0; i < opList.fnArray.length; i++) {
          if (opList.fnArray[i] === setRgbOp) {
            const args = opList.argsArray[i];
            if (Array.isArray(args) && typeof args[0] === "string" && args[0].startsWith("#")) {
              const hex = args[0].toLowerCase();
              const r = parseInt(hex.slice(1, 3), 16);
              const g = parseInt(hex.slice(3, 5), 16);
              const b = parseInt(hex.slice(5, 7), 16);
              if (isNoticeableAccentColor(r, g, b)) {
                accentCounts.set(hex, (accentCounts.get(hex) ?? 0) + 1);
              }
            } else if (Array.isArray(args) && args.length >= 3) {
              const [r, g, b] = args.map(Number);
              if (isNoticeableAccentColor(r!, g!, b!)) {
                const hex = rgbToHex(r!, g!, b!);
                accentCounts.set(hex, (accentCounts.get(hex) ?? 0) + 1);
              }
            }
          }
        }
      } catch {
        // Non-fatal if operator list colors unavailable
      }

      const content = await page.getTextContent();
      let currentY: number | null = null;
      let currentRow: TextRow | null = null;

      for (const rawItem of content.items) {
        if (!("str" in rawItem) || !rawItem.str.trim()) continue;
        const x = Array.isArray(rawItem.transform) ? Number(rawItem.transform[4]) : 36;
        const y = Array.isArray(rawItem.transform) ? Number(rawItem.transform[5]) : 700;
        const fontSize = Array.isArray(rawItem.transform)
          ? Math.abs(Number(rawItem.transform[3]) || Number(rawItem.transform[0]) || 10)
          : 10;
        const width = typeof rawItem.width === "number" ? rawItem.width : 0;

        if (p === 1) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x + width);
          maxY = Math.max(maxY, y);
        }

        if (rawItem.str.includes("•")) bulletDotCount++;

        if (currentY !== null && Math.abs(y - currentY) <= 3.5 && currentRow) {
          currentRow.text += ` ${rawItem.str.trim()}`;
          currentRow.endX = Math.max(currentRow.endX, x + width);
          currentRow.fontSize = Math.max(currentRow.fontSize, fontSize);
        } else {
          if (currentRow) rows.push(currentRow);
          currentRow = {
            text: rawItem.str.trim(),
            x,
            endX: x + width,
            y: p === 1 ? y : y - 1000,
            fontSize,
          };
          currentY = y;
        }
      }
      if (currentRow) rows.push(currentRow);
    }
  } finally {
    await doc.destroy();
  }

  // Detect header alignment from candidate name (largest top row)
  const sortedTop = [...rows].filter((r) => r.y > 0).sort((a, b) => b.y - a.y);
  const nameRow = sortedTop[0];
  let headerAlign: "center" | "left" = "center";
  if (nameRow) {
    const centerPoint = (nameRow.x + nameRow.endX) / 2;
    const isCentered = Math.abs(centerPoint - pageWidth / 2) < 65;
    headerAlign = isCentered || nameRow.x > pageWidth * 0.22 ? "center" : "left";
  }

  // Detect accent & link colors
  const sortedAccents = Array.from(accentCounts.entries()).sort((a, b) => b[1] - a[1]);
  const accentHex = sortedAccents[0]?.[0] ?? "#111111";
  const linkHex = sortedAccents[1]?.[0] ?? (accentHex !== "#111111" ? accentHex : "#1d4ed8");

  // Detect body font size mode
  const sizeCounts = new Map<number, number>();
  for (const r of rows) {
    const rounded = Math.round(r.fontSize * 2) / 2;
    if (rounded >= 8 && rounded <= 12) {
      sizeCounts.set(rounded, (sizeCounts.get(rounded) ?? 0) + 1);
    }
  }
  const bodyFontSize = clamp(
    Array.from(sizeCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 9.8,
    9.0,
    10.5
  );

  // Detect horizontal & top margins in inches
  const leftMarginIn = minX < pageWidth ? minX / 72 : 0.48;
  const topMarginIn = maxY > 0 && pageHeight > maxY ? (pageHeight - maxY) / 72 : 0.42;
  const marginH = clamp(leftMarginIn, 0.36, 0.65);
  const marginV = clamp(topMarginIn, 0.34, 0.6);

  // Detect ordered sections and casing
  const detectedOrder: ResumeSectionKey[] = [];
  for (const r of rows) {
    const sec = detectSectionFromHeading(r.text);
    if (sec) {
      if (r.text === r.text.toUpperCase()) uppercaseHeadingCount++;
      else titleHeadingCount++;
      if (!detectedOrder.includes(sec)) detectedOrder.push(sec);
    }
    if (/^(languages|frameworks|databases|cloud|tools|ai).*:/i.test(r.text)) {
      inlineColonSkillsCount++;
    }
  }

  for (const fallbackSec of DEFAULT_ORDER) {
    if (!detectedOrder.includes(fallbackSec)) detectedOrder.push(fallbackSec);
  }

  const headingCase: "title" | "upper" =
    uppercaseHeadingCount > titleHeadingCount ? "upper" : "title";

  const spec: ExtractedPdfLayoutSpec = {
    sourceFileName,
    headerAlign,
    accentHex,
    linkHex,
    headingCase,
    showHeadingRule: true,
    bodyFontSize,
    marginV,
    marginH,
    bulletSeparator: bulletDotCount > 0 ? "  •  " : "  |  ",
    skillLayout: inlineColonSkillsCount >= 2 ? "inline" : "stacked",
    projectLayout: bulletDotCount > 2 ? "two-line-italic-stack" : "single-line-pipe",
    sectionOrder: detectedOrder,
    summaryText: `${headerAlign === "center" ? "Centered" : "Left-aligned"} header · ${accentHex} headings (${headingCase === "upper" ? "UPPERCASE" : "Title Case"}) · ${bodyFontSize}pt body · ${marginH}in margins · Order: ${detectedOrder.join(" -> ")}`,
  };

  return {
    spec,
    typstSource: buildCustomTypstTemplate(spec),
  };
}

/**
 * Emits a guaranteed-valid Typst template parameterized by ExtractedPdfLayoutSpec.
 */
export function buildCustomTypstTemplate(spec: ExtractedPdfLayoutSpec): string {
  const orderedCalls = spec.sectionOrder.map((sec) => `  render_${sec}()`).join("\n");
  const titleExpr = spec.headingCase === "upper" ? "upper(title)" : "title";
  const headerAlignBlock = spec.headerAlign === "center" ? "center" : "left";

  return `// Custom Cloned PDF Format — Generated by CommitCV from ${spec.sourceFileName}
// Spec: ${spec.summaryText}

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "${spec.bodyFontSize}"))
#let margin_v = float(sys.inputs.at("marginV", default: "${spec.marginV}"))
#let margin_h = float(sys.inputs.at("marginH", default: "${spec.marginH}"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "5.2"))
#let item_gap = float(sys.inputs.at("itemGap", default: "2.8"))
#let show_empty = data.at("meta", default: (:)).at("showEmptySections", default: false)

#let accent = rgb("${spec.accentHex}")
#let link_color = rgb("${spec.linkHex}")
#let muted = rgb("#525866")

#set page(
  paper: "us-letter",
  margin: (top: margin_v * 1in, bottom: margin_v * 1in, left: margin_h * 1in, right: margin_h * 1in),
  header: none,
  footer: none,
)

#set text(
  font: ("Libertinus Serif", "New Computer Modern", "DejaVu Serif"),
  size: font_size * 1pt,
  fill: rgb("#111111"),
  ligatures: false,
)

#set par(leading: 0.48em, justify: false)
#set list(marker: [•], indent: 8pt, body-indent: 5pt, spacing: 2.2pt)

#let section_heading(title) = {
  v(section_gap * 1pt)
  block(width: 100%, below: 3.5pt)[
    #text(size: (font_size + 1.3) * 1pt, weight: "bold", fill: accent, ${titleExpr})
    #v(-8pt)
    #line(length: 100%, stroke: 0.7pt + accent)
  ]
}

#let styled_link(label, url) = {
  if url != none and url != "" {
    let full = if url.starts-with("http") { url } else { "https://" + url }
    link(full)[#text(fill: link_color)[#underline(label)]]
  } else {
    label
  }
}

#let basics = data.at("basics", default: (:))
#align(${headerAlignBlock})[
  #text(size: (font_size + 9.5) * 1pt, weight: "bold", fill: rgb("#111111"))[#basics.at("name", default: "Candidate Name")]
  #v(2.5pt)
  #let row1 = ()
  #if basics.at("location", default: "") != "" { row1.push(basics.at("location")) }
  #if basics.at("phone", default: "") != "" { row1.push(basics.at("phone")) }
  #if basics.at("email", default: "") != "" {
    let em = basics.at("email")
    row1.push(link("mailto:" + em)[#text(fill: link_color)[#em]])
  }
  #if row1.len() > 0 {
    text(size: (font_size - 0.5) * 1pt)[#row1.join("   |   ")]
  }
  #let row2 = ()
  #if basics.at("linkedin", default: "") != "" {
    let li = basics.at("linkedin")
    let li_url = if li.starts-with("http") { li } else { "https://linkedin.com/in/" + li.trim("/") }
    row2.push(styled_link("LinkedIn", li_url))
  }
  #if basics.at("github", default: "") != "" {
    let gh = basics.at("github")
    let gh_url = if gh.starts-with("http") { gh } else { "https://github.com/" + gh.trim("/") }
    row2.push(styled_link("GitHub", gh_url))
  }
  #if basics.at("url", default: "") != "" {
    row2.push(styled_link("Portfolio", basics.at("url")))
  }
  #if row2.len() > 0 {
    linebreak()
    text(size: (font_size - 0.5) * 1pt)[#row2.join("   |   ")]
  }
]

#let render_summary() = {
  let summary = basics.at("summary", default: "")
  if summary != "" or show_empty {
    section_heading("Professional Summary")
    if summary != "" {
      text(size: (font_size - 0.2) * 1pt)[#summary]
      v(1pt)
    }
  }
}

#let render_education() = {
  let education = data.at("education", default: ())
  if education.len() > 0 {
    section_heading("Education")
    for edu in education {
      let degree = edu.at("studyType", default: "") + if edu.at("area", default: "") != "" { " " + edu.at("area") } else { "" }
      let gpa = edu.at("gpa", default: "")
      [*#edu.at("institution", default: "")* #h(1fr) *#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")* #linebreak() #degree #if gpa != "" { [#h(1fr)CGPA / GPA: #gpa] }]
      v(item_gap * 1pt)
    }
  }
}

#let render_work() = {
  let work = data.at("work", default: ())
  if work.len() > 0 {
    section_heading("Experience")
    for job in work {
      [*#job.at("company", default: "")* #h(1fr) *#job.at("startDate", default: "") -- #job.at("endDate", default: "Present")* #linebreak() _#job.at("position", default: "")_#if job.at("location", default: "") != "" { [#h(1fr)_#job.at("location")_] }]
      let highlights = job.at("highlights", default: ())
      if highlights.len() > 0 {
        v(-2pt)
        for h in highlights {
          let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
          if txt != "" { [- #txt] }
        }
      }
      v(item_gap * 1pt)
    }
  }
}

#let render_projects() = {
  let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
  if projects.len() > 0 {
    section_heading("Projects")
    for proj in projects {
      let sub = proj.at("subtitle", default: "")
      let title_str = if sub != none and sub != "" { proj.at("name", default: "") + ", " + sub } else { proj.at("name", default: "") }
      let stack = proj.at("techStack", default: ())
      let right = if proj.at("url", default: "") != "" { styled_link("GitHub", proj.at("url")) } else { [] }
      if "${spec.projectLayout}" == "two-line-italic-stack" {
        [*#title_str* #h(1fr) #right]
        if stack.len() > 0 {
          linebreak()
          text(size: (font_size - 0.5) * 1pt, style: "italic", fill: rgb("#2b313c"))[#stack.join("${spec.bulletSeparator}")]
        }
      } else {
        [*#title_str* #if stack.len() > 0 { text(size: (font_size - 0.5) * 1pt)[_ | #stack.join(", ")_] } #h(1fr) #right]
      }
      let highlights = proj.at("highlights", default: ())
      if highlights.len() > 0 {
        v(-2pt)
        for h in highlights {
          let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
          if txt != "" { [- #txt] }
        }
      }
      v(item_gap * 1pt)
    }
  }
}

#let render_leadership() = {
  let leadership = data.at("leadership", default: ())
  if leadership.len() > 0 {
    section_heading("Leadership & Activities")
    for item in leadership {
      let org = if item.at("organization", default: "") != "" { ", " + item.at("organization") } else { "" }
      let date_span = if item.at("startDate", default: "") != "" { item.at("startDate") + " -- " + item.at("endDate", default: "Present") } else { item.at("endDate", default: "") }
      let desc = item.at("description", default: "")
      [- *#item.at("role", default: "")*#org #if date_span != "" { [#h(1fr)_#date_span _] } #if desc != "" { linebreak() + desc }]
    }
    v(item_gap * 1pt)
  }
}

#let render_skills() = {
  let skills = data.at("skills", default: ())
  if skills.len() > 0 {
    section_heading("Technical Skills")
    for s in skills {
      let kw = s.at("keywords", default: ())
      if kw.len() > 0 {
        if "${spec.skillLayout}" == "stacked" {
          [*#s.at("category", default: "Skills")*]
          linebreak()
          [#kw.join("${spec.bulletSeparator}")]
          v(2pt)
        } else {
          [*#s.at("category", default: "Skills"):* #kw.join(", ") \ ]
        }
      }
    }
    v(1pt)
  }
}

#let render_achievements() = {
  let achievements = data.at("achievements", default: ())
  if achievements.len() > 0 {
    section_heading("Certifications")
    for a in achievements {
      let meta_parts = ()
      if a.at("issuer", default: "") != "" { meta_parts.push(a.at("issuer")) }
      if a.at("date", default: "") != "" { meta_parts.push(a.at("date")) }
      let suffix = if meta_parts.len() > 0 { " (" + meta_parts.join(", ") + ")" } else { "" }
      [#a.at("title", default: "")#text(fill: muted)[#suffix] \ ]
    }
  }
}

#{
${orderedCalls}
}
`;
}
