import type { Resume } from "@/lib/schema/resume";

const LATEX_ESCAPE_MAP: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "&": "\\&",
  "%": "\\%",
  "$": "\\$",
  "#": "\\#",
  _: "\\_",
  "{": "\\{",
  "}": "\\}",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
  "|": "\\textbar{}",
  "<": "\\textless{}",
  ">": "\\textgreater{}",
};

/**
 * Deterministically escape all special LaTeX characters in a single pass so
 * replacement braces are never double-escaped.
 */
export function escapeLatex(input: string | undefined | null): string {
  if (!input) return "";
  return input.replace(/[\\&%$#_{}~^|<>]/g, (ch) => LATEX_ESCAPE_MAP[ch] ?? ch);
}

function normalizeUrl(raw: string | undefined, prefix?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return prefix ? `${prefix}${trimmed.replace(/^\/+/, "")}` : `https://${trimmed}`;
}

/**
 * Deterministically maps canonical resume.json to an Overleaf-ready Jake's Resume .tex file.
 * Zero LLM involvement — guaranteed valid LaTeX syntax.
 */
export function exportResumeToLatex(resume: Resume): string {
  const b = resume.basics;
  const contactItems: string[] = [];

  if (b.phone) contactItems.push(escapeLatex(b.phone));
  if (b.email) {
    contactItems.push(`\\href{mailto:${escapeLatex(b.email)}}{\\underline{${escapeLatex(b.email)}}}`);
  }
  if (b.linkedin) {
    const url = normalizeUrl(b.linkedin, "https://linkedin.com/in/");
    const label = url.replace(/^https?:\/\//, "");
    contactItems.push(`\\href{${url}}{\\underline{${escapeLatex(label)}}}`);
  }
  if (b.github) {
    const url = normalizeUrl(b.github, "https://github.com/");
    const label = url.replace(/^https?:\/\//, "");
    contactItems.push(`\\href{${url}}{\\underline{${escapeLatex(label)}}}`);
  }
  if (b.url) {
    const url = normalizeUrl(b.url);
    const label = url.replace(/^https?:\/\//, "");
    contactItems.push(`\\href{${url}}{\\underline{${escapeLatex(label)}}}`);
  }
  if (b.location) contactItems.push(escapeLatex(b.location));

  const educationTex =
    resume.education.length === 0
      ? ""
      : `
\\section{Education}
  \\resumeSubHeadingListStart
${resume.education
  .map((edu) => {
    const degree = [edu.studyType, edu.area ? `in ${edu.area}` : ""].filter(Boolean).join(" ");
    const rightSub = edu.gpa ? `GPA: ${escapeLatex(edu.gpa)}` : "";
    return `    \\resumeSubheading
      {${escapeLatex(edu.institution)}}{${escapeLatex(edu.startDate)} -- ${escapeLatex(edu.endDate)}}
      {${escapeLatex(degree)}}{${rightSub}}`;
  })
  .join("\n")}
  \\resumeSubHeadingListEnd
`;

  const workTex =
    resume.work.length === 0
      ? ""
      : `
\\section{Experience}
  \\resumeSubHeadingListStart
${resume.work
  .map((job) => {
    const bullets = job.highlights
      .filter((h) => h.text.trim().length > 0)
      .map((h) => `        \\resumeItem{${escapeLatex(h.text)}}`)
      .join("\n");
    return `    \\resumeSubheading
      {${escapeLatex(job.position)}}{${escapeLatex(job.startDate)} -- ${escapeLatex(job.endDate)}}
      {${escapeLatex(job.company)}}{${escapeLatex(job.location)}}
${bullets ? `      \\resumeItemListStart\n${bullets}\n      \\resumeItemListEnd` : ""}`;
  })
  .join("\n")}
  \\resumeSubHeadingListEnd
`;

  const visibleProjects = resume.projects.filter((p) => p.visible);
  const projectsTex =
    visibleProjects.length === 0
      ? ""
      : `
\\section{Projects}
    \\resumeSubHeadingListStart
${visibleProjects
  .map((proj) => {
    const stack = proj.techStack.length > 0 ? ` $|$ \\emph{${escapeLatex(proj.techStack.join(", "))}}` : "";
    const rightMeta = proj.metrics?.stars
      ? `${proj.metrics.stars} Stars`
      : proj.url
        ? `\\href{${normalizeUrl(proj.url)}}{\\underline{GitHub}}`
        : "";
    const bullets = proj.highlights
      .filter((h) => h.text.trim().length > 0)
      .map((h) => `          \\resumeItem{${escapeLatex(h.text)}}`)
      .join("\n");
    const projTitle = proj.subtitle
      ? `${proj.name}, ${proj.subtitle}`
      : proj.name;
    return `      \\resumeProjectHeading
          {\\textbf{${escapeLatex(projTitle)}}${stack}}{${rightMeta}}
${bullets ? `          \\resumeItemListStart\n${bullets}\n          \\resumeItemListEnd` : ""}`;
  })
  .join("\n")}
    \\resumeSubHeadingListEnd
`;

  const leadershipTex =
    !resume.leadership || resume.leadership.length === 0
      ? ""
      : `
\\section{Leadership \\& Activities}
  \\resumeItemListStart
${resume.leadership
  .map((item) => {
    const org = item.organization ? `, ${item.organization}` : "";
    const dates = item.startDate ? ` (${item.startDate} -- ${item.endDate || "Present"})` : "";
    const desc = item.description ? ` -- ${escapeLatex(item.description)}` : "";
    return `    \\resumeItem{\\textbf{${escapeLatex(item.role)}${escapeLatex(org)}}${escapeLatex(dates)}${desc}}`;
  })
  .join("\n")}
  \\resumeItemListEnd
`;

  const skillsTex =
    resume.skills.length === 0
      ? ""
      : `
\\section{Technical Skills}
 \\begin{itemize}[leftmargin=0.15in, label={}]
    \\small{\\item{
${resume.skills
  .filter((s) => s.keywords.length > 0)
  .map(
    (s, idx, arr) =>
      `     \\textbf{${escapeLatex(s.category)}}{: ${escapeLatex(s.keywords.join(", "))}}${idx < arr.length - 1 ? " \\\\" : ""}`
  )
  .join("\n")}
    }}
 \\end{itemize}
`;

  const achievementsTex =
    resume.achievements.length === 0
      ? ""
      : `
\\section{Achievements \\& Certifications}
  \\resumeItemListStart
${resume.achievements
  .map((a) => {
    const meta = [a.issuer, a.date].filter(Boolean).join(", ");
    const suffix = meta ? ` (${escapeLatex(meta)})` : "";
    const desc = a.description ? ` -- ${escapeLatex(a.description)}` : "";
    return `    \\resumeItem{\\textbf{${escapeLatex(a.title)}}${suffix}${desc}}`;
  })
  .join("\n")}
  \\resumeItemListEnd
`;

  return `%-------------------------
% CommitCV Deterministic LaTeX Export (Jake's Resume ATS Template)
% Compile with pdflatex on Overleaf or locally
%------------------------

\\documentclass[letterpaper,11pt]{article}

\\usepackage{latexsym}
\\usepackage[empty]{fullpage}
\\usepackage{titlesec}
\\usepackage{marvosym}
\\usepackage[usenames,dvipsnames]{color}
\\usepackage{verbatim}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{fancyhdr}
\\usepackage[english]{babel}
\\usepackage{tabularx}
\\input{glyphtounicode}

\\pagestyle{fancy}
\\fancyhf{}
\\fancyfoot{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}

\\addtolength{\\oddsidemargin}{-0.5in}
\\addtolength{\\evensidemargin}{-0.5in}
\\addtolength{\\textwidth}{1in}
\\addtolength{\\topmargin}{-.5in}
\\addtolength{\\textheight}{1.0in}

\\urlstyle{same}
\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

\\titleformat{\\section}{
  \\vspace{-4pt}\\scshape\\raggedright\\large
}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]

\\pdfgentounicode=1

\\newcommand{\\resumeItem}[1]{
  \\item\\small{
    {#1 \\vspace{-2pt}}
  }
}

\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & #2 \\\\
      \\textit{\\small#3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeProjectHeading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & #2 \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}

\\begin{document}

\\begin{center}
    \\textbf{\\Huge \\scshape ${escapeLatex(b.name || "Developer Name")}} \\\\ \\vspace{1pt}
    \\small ${contactItems.join(" $|$ ")}
\\end{center}
${b.summary ? `\n\\vspace{2pt}\\small{${escapeLatex(b.summary)}}\n` : ""}
${educationTex}
${workTex}
${projectsTex}
${leadershipTex}
${skillsTex}
${achievementsTex}
\\end{document}
`;
}
