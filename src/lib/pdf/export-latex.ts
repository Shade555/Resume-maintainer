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

function buildAts2026Latex(resume: Resume): string {
  const b = resume.basics;
  const stage = resume.meta.careerStage ?? "entry";
  const contactItems: string[] = [];

  if (b.location) contactItems.push(escapeLatex(b.location));
  if (b.email) {
    contactItems.push(`\\href{mailto:${escapeLatex(b.email)}}{${escapeLatex(b.email)}}`);
  }
  if (b.phone) contactItems.push(escapeLatex(b.phone));
  if (b.github) {
    const url = normalizeUrl(b.github, "https://github.com/");
    const label = url.replace(/^https?:\/\//, "");
    contactItems.push(`\\href{${url}}{${escapeLatex(label)}}`);
  }
  if (b.linkedin) {
    const url = normalizeUrl(b.linkedin, "https://linkedin.com/in/");
    const label = url.replace(/^https?:\/\//, "");
    contactItems.push(`\\href{${url}}{${escapeLatex(label)}}`);
  }
  if (b.url) {
    const url = normalizeUrl(b.url);
    const label = url.replace(/^https?:\/\//, "");
    contactItems.push(`\\href{${url}}{${escapeLatex(label)}}`);
  }

  const summaryTex = b.summary?.trim()
    ? `\n\\section{Summary}\n\\small{${escapeLatex(b.summary.trim())}}\n`
    : "";

  const educationTex =
    resume.education.length === 0
      ? ""
      : `\n\\section{Education}\n${resume.education
          .map((edu) => {
            const degree = [edu.studyType, edu.area ? `in ${edu.area}` : ""].filter(Boolean).join(" ");
            const dates = [edu.startDate, edu.endDate].filter(Boolean).join(" -- ");
            const gpa = edu.gpa ? `\\hfill \\textit{GPA: ${escapeLatex(edu.gpa)}}` : "";
            const courses =
              edu.courses && edu.courses.length > 0
                ? `\n\\\\ \\textbf{Relevant Coursework:} ${escapeLatex(edu.courses.join(", "))}`
                : "";
            return `\\noindent\\textbf{${escapeLatex(edu.institution)}} \\hfill ${escapeLatex(dates)} \\\\\n\\textit{${escapeLatex(degree)}}${gpa}${courses}`;
          })
          .join("\n\\vspace{4pt}\n")}\n`;

  const skillsTex =
    resume.skills.length === 0
      ? ""
      : `\n\\section{Technical Skills}\n${resume.skills
          .filter((s) => s.keywords.length > 0)
          .map((s) => `\\noindent\\textbf{${escapeLatex(s.category)}:} ${escapeLatex(s.keywords.join(", "))}`)
          .join(" \\\\\n")}\n`;

  const visibleProjects = resume.projects.filter((p) => p.visible);
  const projectsTex =
    visibleProjects.length === 0
      ? ""
      : `\n\\section{Projects}\n${visibleProjects
          .map((proj) => {
            const title = proj.subtitle ? `${proj.name}, ${proj.subtitle}` : proj.name;
            const stack =
              proj.techStack.length > 0 ? ` $|$ \\textit{${escapeLatex(proj.techStack.join(", "))}}` : "";
            const urlLabel = proj.url ? proj.url.replace(/^https?:\/\//, "") : "";
            const right = urlLabel ? `\\hfill \\href{${normalizeUrl(proj.url)}}{${escapeLatex(urlLabel)}}` : "";
            const bullets = proj.highlights
              .filter((h) => h.text.trim().length > 0)
              .map((h) => `  \\item ${escapeLatex(h.text)}`)
              .join("\n");
            return `\\noindent\\textbf{${escapeLatex(title)}}${stack}${right}\n${bullets ? `\\begin{itemize}[leftmargin=1.2em, itemsep=1pt, topsep=2pt, parsep=0pt]\n${bullets}\n\\end{itemize}` : ""}`;
          })
          .join("\n\\vspace{4pt}\n")}\n`;

  const workTex =
    resume.work.length === 0
      ? ""
      : `\n\\section{Work Experience}\n${resume.work
          .map((job) => {
            const dates = [job.startDate, job.endDate].filter(Boolean).join(" -- ");
            const bullets = job.highlights
              .filter((h) => h.text.trim().length > 0)
              .map((h) => `  \\item ${escapeLatex(h.text)}`)
              .join("\n");
            return `\\noindent\\textbf{${escapeLatex(job.position)}} \\hfill ${escapeLatex(dates)} \\\\\n\\textit{${escapeLatex(job.company)}}${job.location ? ` \\hfill \\textit{${escapeLatex(job.location)}}` : ""}\n${bullets ? `\\begin{itemize}[leftmargin=1.2em, itemsep=1pt, topsep=2pt, parsep=0pt]\n${bullets}\n\\end{itemize}` : ""}`;
          })
          .join("\n\\vspace{4pt}\n")}\n`;

  const leadershipTex =
    !resume.leadership || resume.leadership.length === 0
      ? ""
      : `\n\\section{Leadership \\& Activities}\n\\begin{itemize}[leftmargin=1.2em, itemsep=2pt, topsep=2pt, parsep=0pt]\n${resume.leadership
          .map((l) => {
            const org = l.organization ? `, ${l.organization}` : "";
            const dates = l.startDate ? ` \\hfill ${escapeLatex(l.startDate)} -- ${escapeLatex(l.endDate || "Present")}` : "";
            const desc = l.description ? ` \\\\\n  ${escapeLatex(l.description)}` : "";
            return `  \\item \\textbf{${escapeLatex(l.role)}${escapeLatex(org)}}${dates}${desc}`;
          })
          .join("\n")}\n\\end{itemize}\n`;

  const certsTex =
    resume.achievements.length === 0
      ? ""
      : `\n\\section{Certifications \\& Achievements}\n\\begin{itemize}[leftmargin=1.2em, itemsep=1pt, topsep=2pt, parsep=0pt]\n${resume.achievements
          .map((a) => {
            const meta = [a.issuer, a.date].filter(Boolean).join(", ");
            const suffix = meta ? ` (${escapeLatex(meta)})` : "";
            const desc = a.description ? ` -- ${escapeLatex(a.description)}` : "";
            return `  \\item \\textbf{${escapeLatex(a.title)}}${suffix}${desc}`;
          })
          .join("\n")}\n\\end{itemize}\n`;

  const orderedBody =
    stage === "experienced"
      ? `${summaryTex}${workTex}${skillsTex}${projectsTex}${educationTex}${leadershipTex}${certsTex}`
      : `${summaryTex}${educationTex}${skillsTex}${projectsTex}${workTex}${leadershipTex}${certsTex}`;

  return `%-------------------------
% CommitCV Deterministic LaTeX Export (ATS 2026 Single-Column Standard)
% Compile with pdflatex on Overleaf or locally
%------------------------

\\documentclass[letterpaper,10pt]{article}

\\usepackage{cmap}
\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage[top=0.5in, bottom=0.5in, left=0.55in, right=0.55in]{geometry}
\\usepackage{titlesec}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\pagestyle{empty}
\\urlstyle{same}
\\raggedbottom
\\raggedright
\\pdfgentounicode=1

\\titleformat{\\section}{
  \\vspace{-4pt}\\bfseries\\large\\uppercase
}{}{0em}{}[\\titlerule\\vspace{-4pt}]

\\begin{document}

\\begin{center}
  {\\LARGE\\bfseries ${escapeLatex(b.name || "Candidate Name")}} \\\\ \\vspace{3pt}
  {\\small ${contactItems.join(" $|$ ")}}
\\end{center}
${orderedBody}
\\end{document}
`;
}

/**
 * Deterministically maps canonical resume.json to an Overleaf-ready .tex file.
 * Zero LLM involvement — guaranteed valid LaTeX syntax.
 */
export function exportResumeToLatex(resume: Resume): string {
  if (resume.meta.theme === "ats-2026") {
    return buildAts2026Latex(resume);
  }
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
