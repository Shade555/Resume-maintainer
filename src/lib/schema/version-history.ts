import type { Resume } from "./resume";

export type SnapshotTrigger =
  | "manual"
  | "github-sync"
  | "linkedin-import"
  | "tailor-jd"
  | "auto-fit"
  | "persona"
  | "restore";

export interface ResumeSnapshot {
  id: string;
  hash: string;
  createdAt: string;
  trigger: SnapshotTrigger;
  message: string;
  summaryStats: string;
  resume: Resume;
}

export interface ResumeDiffEntry {
  kind: "added" | "removed" | "changed";
  section: string;
  text: string;
}

/**
 * Produces a deterministic short 7-char hex hash of a Resume payload for Git-style commit IDs.
 */
export function computeResumeHash(resume: Resume): string {
  const canonical = JSON.stringify({
    basics: resume.basics,
    work: resume.work,
    projects: resume.projects,
    education: resume.education,
    leadership: resume.leadership,
    skills: resume.skills,
    achievements: resume.achievements,
    theme: resume.meta.theme,
    careerStage: resume.meta.careerStage,
  });
  let h = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(7, "0").slice(0, 7);
}

export function summarizeResumeStats(resume: Resume): string {
  const visibleProjects = resume.projects.filter((p) => p.visible).length;
  const lockedCount =
    resume.work.flatMap((w) => w.highlights).filter((h) => h.locked).length +
    resume.projects.flatMap((p) => p.highlights).filter((h) => h.locked).length;
  return `${resume.work.length} work · ${visibleProjects} proj · ${lockedCount} locked · ${resume.meta.theme}`;
}

/**
 * Computes a readable Git-style diff between two Resume states.
 */
export function computeResumeDiff(older: Resume, newer: Resume): ResumeDiffEntry[] {
  const entries: ResumeDiffEntry[] = [];

  if (older.basics.name !== newer.basics.name) {
    entries.push({
      kind: "changed",
      section: "basics",
      text: `Name: "${older.basics.name || "(empty)"}" -> "${newer.basics.name || "(empty)"}"`,
    });
  }
  if (older.basics.label !== newer.basics.label) {
    entries.push({
      kind: "changed",
      section: "basics",
      text: `Role title: "${older.basics.label || "(empty)"}" -> "${newer.basics.label || "(empty)"}"`,
    });
  }
  if ((older.basics.summary || "") !== (newer.basics.summary || "")) {
    entries.push({
      kind: "changed",
      section: "basics",
      text: "Updated Professional Summary",
    });
  }
  if (older.meta.theme !== newer.meta.theme) {
    entries.push({
      kind: "changed",
      section: "template",
      text: `Template: ${older.meta.theme} -> ${newer.meta.theme}`,
    });
  }
  if ((older.meta.careerStage ?? "entry") !== (newer.meta.careerStage ?? "entry")) {
    entries.push({
      kind: "changed",
      section: "order",
      text: `Career stage: ${older.meta.careerStage ?? "entry"} -> ${newer.meta.careerStage ?? "entry"}`,
    });
  }

  // Projects diff
  const oldProjMap = new Map(older.projects.map((p) => [p.name.toLowerCase(), p]));
  const newProjMap = new Map(newer.projects.map((p) => [p.name.toLowerCase(), p]));

  for (const p of newer.projects) {
    const prev = oldProjMap.get(p.name.toLowerCase());
    if (!prev) {
      entries.push({
        kind: "added",
        section: "projects",
        text: `Project "${p.name}" (${p.techStack.slice(0, 4).join(", ")})`,
      });
    } else {
      if (prev.visible !== p.visible) {
        entries.push({
          kind: "changed",
          section: "projects",
          text: `${p.name}: ${p.visible ? "shown on PDF" : "hidden from PDF"}`,
        });
      }
      const oldTexts = new Set(prev.highlights.map((h) => h.text));
      for (const h of p.highlights) {
        if (!oldTexts.has(h.text)) {
          entries.push({
            kind: "added",
            section: p.name,
            text: h.text,
          });
        }
      }
    }
  }
  for (const p of older.projects) {
    if (!newProjMap.has(p.name.toLowerCase())) {
      entries.push({
        kind: "removed",
        section: "projects",
        text: `Project "${p.name}"`,
      });
    }
  }

  // Work diff
  const oldWorkMap = new Map(
    older.work.map((w) => [`${w.company.toLowerCase()}::${w.position.toLowerCase()}`, w])
  );
  const newWorkMap = new Map(
    newer.work.map((w) => [`${w.company.toLowerCase()}::${w.position.toLowerCase()}`, w])
  );

  for (const w of newer.work) {
    const key = `${w.company.toLowerCase()}::${w.position.toLowerCase()}`;
    const prev = oldWorkMap.get(key);
    if (!prev) {
      entries.push({
        kind: "added",
        section: "work",
        text: `${w.position} @ ${w.company}`,
      });
    } else {
      const oldTexts = new Set(prev.highlights.map((h) => h.text));
      for (const h of w.highlights) {
        if (!oldTexts.has(h.text)) {
          entries.push({
            kind: "added",
            section: w.company,
            text: h.text,
          });
        }
      }
    }
  }
  for (const w of older.work) {
    const key = `${w.company.toLowerCase()}::${w.position.toLowerCase()}`;
    if (!newWorkMap.has(key)) {
      entries.push({
        kind: "removed",
        section: "work",
        text: `${w.position} @ ${w.company}`,
      });
    }
  }

  // Education & Skills quick diff
  if (older.education.length !== newer.education.length) {
    entries.push({
      kind: newer.education.length > older.education.length ? "added" : "removed",
      section: "education",
      text: `Education entries: ${older.education.length} -> ${newer.education.length}`,
    });
  }

  const oldSkills = new Set(older.skills.flatMap((s) => s.keywords));
  const newSkills = new Set(newer.skills.flatMap((s) => s.keywords));
  const addedSkills = Array.from(newSkills).filter((k) => !oldSkills.has(k));
  if (addedSkills.length > 0) {
    entries.push({
      kind: "added",
      section: "skills",
      text: `Skills: ${addedSkills.slice(0, 8).join(", ")}${addedSkills.length > 8 ? ` (+${addedSkills.length - 8})` : ""}`,
    });
  }

  return entries;
}
