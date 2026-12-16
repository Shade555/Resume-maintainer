import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import { extractJdKeywords, scoreTextAgainstJd } from "@/lib/ingest/github";
import {
  buildNormalizedSkillCategories,
  normalizeProjectStack,
} from "@/lib/ingest/normalize-skills";
import {
  type GitHubDigest,
  type Highlight,
  type LeadershipEntry,
  type ProjectEntry,
  type Resume,
  type ResumePatch,
  ResumePatchSchema,
  ResumeSchema,
  type TailorAnalysis,
  TailorAnalysisSchema,
} from "@/lib/schema/resume";

export interface AgentMetadata {
  providerLabel: string;
  usedFallback: boolean;
  fallbackReason?: string;
}

function extractJsonObject(raw: string): string {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

/**
 * Coerces common LLM JSON structural drift (missing optional arrays/meta, string highlights, null fields)
 * into the canonical shape before Zod validation so smaller/OpenAI-compatible models succeed reliably.
 */
function coerceResumeLikePayload(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = { ...(raw as Record<string, unknown>) };

  const normalizeHighlights = (items: unknown, prefix: string, defaultSource: "ai" | "linkedin" = "ai") => {
    if (!Array.isArray(items)) return [];
    return items
      .map((item, idx) => {
        if (typeof item === "string") {
          const text = item.replace(/^[•\-*]\s*/, "").trim();
          return text
            ? { id: `${prefix}-${idx + 1}`, text, source: defaultSource, locked: false }
            : null;
        }
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          const text = typeof rec.text === "string" ? rec.text.replace(/^[•\-*]\s*/, "").trim() : "";
          if (!text) return null;
          return {
            id: typeof rec.id === "string" && rec.id ? rec.id : `${prefix}-${idx + 1}`,
            text,
            source:
              rec.source === "github" ||
              rec.source === "linkedin" ||
              rec.source === "manual" ||
              rec.source === "ai"
                ? rec.source
                : defaultSource,
            locked: Boolean(rec.locked),
            ...(typeof rec.evidence === "string" && rec.evidence.trim()
              ? { evidence: rec.evidence.trim() }
              : {}),
            ...(typeof rec.needsReview === "boolean" ? { needsReview: rec.needsReview } : {}),
            ...(typeof rec.claimWarning === "string" && rec.claimWarning.trim()
              ? { claimWarning: rec.claimWarning.trim() }
              : {}),
          };
        }
        return null;
      })
      .filter(Boolean);
  };

  if (obj.meta && typeof obj.meta === "object") {
    const m = obj.meta as Record<string, unknown>;
    obj.meta = {
      theme:
        m.theme === "ats-2026" ||
        m.theme === "classic-academic" ||
        m.theme === "jake-ats" ||
        m.theme === "minimal-mono" ||
        m.theme === "compact-tech" ||
        m.theme === "custom"
          ? m.theme
          : "ats-2026",
      careerStage: m.careerStage === "experienced" ? "experienced" : "entry",
      targetPageCount: m.targetPageCount === 2 ? 2 : 1,
      showEmptySections: typeof m.showEmptySections === "boolean" ? m.showEmptySections : true,
      ...(typeof m.customTemplateTypst === "string"
        ? { customTemplateTypst: m.customTemplateTypst }
        : {}),
      ...(typeof m.customTemplateName === "string"
        ? { customTemplateName: m.customTemplateName }
        : {}),
      lastSyncedAt: typeof m.lastSyncedAt === "string" ? m.lastSyncedAt : new Date().toISOString(),
      lockedFieldIds: Array.isArray(m.lockedFieldIds) ? m.lockedFieldIds : [],
    };
  } else {
    obj.meta = {
      theme: "ats-2026",
      careerStage: "entry",
      targetPageCount: 1,
      showEmptySections: true,
      lastSyncedAt: new Date().toISOString(),
      lockedFieldIds: [],
    };
  }

  if (obj.basics && typeof obj.basics === "object") {
    const b = obj.basics as Record<string, unknown>;
    obj.basics = {
      name: typeof b.name === "string" ? b.name : "",
      label: typeof b.label === "string" ? b.label : "",
      email: typeof b.email === "string" ? b.email : "",
      phone: typeof b.phone === "string" ? b.phone : "",
      location: typeof b.location === "string" ? b.location : "",
      url: typeof b.url === "string" ? b.url : "",
      github: typeof b.github === "string" ? b.github : "",
      linkedin: typeof b.linkedin === "string" ? b.linkedin : "",
      summary: typeof b.summary === "string" ? b.summary : "",
    };
  }

  obj.work = Array.isArray(obj.work)
    ? obj.work.map((w, idx) => {
        const rec = (w ?? {}) as Record<string, unknown>;
        return {
          id: typeof rec.id === "string" && rec.id ? rec.id : `work-${idx + 1}`,
          company: typeof rec.company === "string" ? rec.company : "Organization",
          position: typeof rec.position === "string" ? rec.position : "Software Engineer",
          location: typeof rec.location === "string" ? rec.location : "",
          startDate: typeof rec.startDate === "string" ? rec.startDate : "",
          endDate: typeof rec.endDate === "string" && rec.endDate ? rec.endDate : "Present",
          highlights: normalizeHighlights(rec.highlights, `wh-${idx + 1}`, "linkedin"),
        };
      })
    : [];

  obj.projects = Array.isArray(obj.projects)
    ? obj.projects.map((p, idx) => {
        const rec = (p ?? {}) as Record<string, unknown>;
        return {
          id: typeof rec.id === "string" && rec.id ? rec.id : `proj-${idx + 1}`,
          name: typeof rec.name === "string" ? rec.name : `Project ${idx + 1}`,
          ...(typeof rec.subtitle === "string" && rec.subtitle.trim()
            ? { subtitle: rec.subtitle.trim() }
            : {}),
          ...(typeof rec.repoFullName === "string" && rec.repoFullName
            ? { repoFullName: rec.repoFullName }
            : {}),
          url: typeof rec.url === "string" ? rec.url : "",
          techStack: Array.isArray(rec.techStack)
            ? rec.techStack.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            : [],
          highlights: normalizeHighlights(rec.highlights, `ph-${idx + 1}`, "ai"),
          visible: typeof rec.visible === "boolean" ? rec.visible : true,
        };
      })
    : [];

  obj.education = Array.isArray(obj.education)
    ? obj.education.map((e, idx) => {
        const rec = (e ?? {}) as Record<string, unknown>;
        return {
          id: typeof rec.id === "string" && rec.id ? rec.id : `edu-${idx + 1}`,
          institution: typeof rec.institution === "string" ? rec.institution : "University",
          area: typeof rec.area === "string" ? rec.area : "",
          studyType: typeof rec.studyType === "string" ? rec.studyType : "",
          startDate: typeof rec.startDate === "string" ? rec.startDate : "",
          endDate: typeof rec.endDate === "string" ? rec.endDate : "",
          ...(typeof rec.gpa === "string" && rec.gpa.trim() ? { gpa: rec.gpa.trim() } : {}),
        };
      })
    : [];

  obj.leadership = Array.isArray(obj.leadership)
    ? obj.leadership.map((l, idx) => {
        const rec = (l ?? {}) as Record<string, unknown>;
        return {
          id: typeof rec.id === "string" && rec.id ? rec.id : `lead-${idx + 1}`,
          role: typeof rec.role === "string" ? rec.role : "Contributor",
          organization: typeof rec.organization === "string" ? rec.organization : "Organization",
          startDate: typeof rec.startDate === "string" ? rec.startDate : "",
          endDate: typeof rec.endDate === "string" && rec.endDate ? rec.endDate : "Present",
          description: typeof rec.description === "string" ? rec.description : "",
        };
      })
    : [];

  obj.skills = Array.isArray(obj.skills)
    ? obj.skills.map((s, idx) => {
        const rec = (s ?? {}) as Record<string, unknown>;
        return {
          id: typeof rec.id === "string" && rec.id ? rec.id : `skill-${idx + 1}`,
          category: typeof rec.category === "string" ? rec.category : "Technical Skills",
          keywords: Array.isArray(rec.keywords)
            ? rec.keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
            : [],
        };
      })
    : [];

  obj.achievements = Array.isArray(obj.achievements)
    ? obj.achievements.map((a, idx) => {
        const rec = (a ?? {}) as Record<string, unknown>;
        return {
          id: typeof rec.id === "string" && rec.id ? rec.id : `ach-${idx + 1}`,
          title: typeof rec.title === "string" ? rec.title : "Certification",
          ...(typeof rec.issuer === "string" && rec.issuer.trim() ? { issuer: rec.issuer.trim() } : {}),
          ...(typeof rec.date === "string" && rec.date.trim() ? { date: rec.date.trim() } : {}),
          ...(typeof rec.description === "string" && rec.description.trim()
            ? { description: rec.description.trim() }
            : {}),
        };
      })
    : [];

  return obj;
}

function skipsNativeStructuredOutput(model: LanguageModel): boolean {
  const provider =
    typeof model === "object" && model !== null && "provider" in model
      ? String((model as { provider?: unknown }).provider ?? "")
      : "";
  return provider.startsWith("groq") || provider.startsWith("local-llm");
}

/**
 * Strips heavy layout/provenance fields (like cloned Typst templates, metrics, and evidence strings)
 * before sending a Resume into LLM prompts so token usage stays tiny on Groq / local models.
 */
export function compactResumeForPrompt(resume: Partial<Resume>): Record<string, unknown> {
  return {
    ...(resume.meta ? { meta: { theme: resume.meta.theme, careerStage: resume.meta.careerStage } } : {}),
    ...(resume.basics
      ? {
          basics: {
            name: resume.basics.name,
            label: resume.basics.label,
            github: resume.basics.github,
            location: resume.basics.location,
            summary: resume.basics.summary?.slice(0, 400),
          },
        }
      : {}),
    ...(resume.work
      ? {
          work: resume.work.map((w) => ({
            id: w.id,
            company: w.company,
            position: w.position,
            startDate: w.startDate,
            endDate: w.endDate,
            highlights: w.highlights.map((h) => ({
              id: h.id,
              text: h.text,
              locked: h.locked,
            })),
          })),
        }
      : {}),
    ...(resume.projects
      ? {
          projects: resume.projects.map((p) => ({
            id: p.id,
            name: p.name,
            techStack: p.techStack.slice(0, 8),
            visible: p.visible,
            highlights: p.highlights.map((h) => ({
              id: h.id,
              text: h.text,
              locked: h.locked,
            })),
          })),
        }
      : {}),
    ...(resume.education ? { education: resume.education } : {}),
    ...(resume.leadership ? { leadership: resume.leadership } : {}),
    ...(resume.skills ? { skills: resume.skills } : {}),
    ...(resume.achievements ? { achievements: resume.achievements } : {}),
  };
}

/**
 * Compresses GitHubDigest READMEs & commits to stay comfortably within Groq 8,000 TPM limits.
 */
export function compactDigestForPrompt(
  digest: GitHubDigest,
  options?: { maxRepos?: number; maxReadmeChars?: number }
): Record<string, unknown> {
  const maxRepos = options?.maxRepos ?? 6;
  const maxReadmeChars = options?.maxReadmeChars ?? 420;
  return {
    username: digest.username,
    name: digest.name,
    bio: digest.bio,
    location: digest.location,
    publicRepos: digest.publicRepos,
    organizations: digest.organizations.slice(0, 4),
    repos: digest.repos.slice(0, maxRepos).map((r) => ({
      name: r.name,
      fullName: r.fullName,
      description: r.description?.slice(0, 220) ?? null,
      stars: r.stars,
      language: r.language,
      topics: r.topics.slice(0, 6),
      dependencies: r.dependencies.slice(0, 10),
      ...(r.latestRelease ? { release: r.latestRelease.tagName } : {}),
      ...(r.recentMergedPrs.length > 0 ? { mergedPrs: r.recentMergedPrs.slice(0, 3) } : {}),
      ...(maxReadmeChars > 0 && r.readmeExcerpt
        ? { readmeExcerpt: r.readmeExcerpt.slice(0, maxReadmeChars) }
        : {}),
    })),
  };
}

function isTokenLimitError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("request too large") ||
    msg.includes("tokens per minute") ||
    msg.includes("tpm") ||
    msg.includes("rate_limit_exceeded") ||
    msg.includes("context length") ||
    msg.includes("413")
  );
}

/**
 * Generates a Zod-validated object using Vercel AI SDK's Output.object(),
 * skipping double-call schema failures on Groq/local models and adding 1-shot JSON repair.
 */
export async function generateStructuredObject<T>({
  model,
  schema,
  system,
  prompt,
  coerce,
}: {
  model: LanguageModel;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  coerce?: (raw: unknown) => unknown;
}): Promise<T> {
  if (!skipsNativeStructuredOutput(model)) {
    try {
      const res = await generateText({
        model,
        output: Output.object({ schema }),
        system,
        prompt,
        temperature: 0.25,
      });
      if (res.output) {
        return res.output;
      }
    } catch {
      // Fall through to raw JSON generation + coercion + repair
    }
  }

  const rawAttempt = await generateText({
    model,
    system: `${system}\n\nCRITICAL: Respond with ONLY a single valid JSON object matching the exact requested keys. Do not wrap in markdown fences or prose.`,
    prompt,
    temperature: 0.2,
  });

  const candidateJson = extractJsonObject(rawAttempt.text);
  try {
    const parsed = JSON.parse(candidateJson);
    const coerced = coerce ? coerce(parsed) : parsed;
    const validated = schema.safeParse(coerced);
    if (validated.success) {
      return validated.data;
    }

    // 1-shot schema repair pass
    const repairAttempt = await generateText({
      model,
      system: "Fix the JSON so it strictly satisfies the validation errors. Return ONLY valid JSON.",
      prompt: `Validation errors:\n${JSON.stringify(validated.error.issues, null, 2)}\n\nBroken JSON:\n${candidateJson}`,
      temperature: 0.1,
    });
    const repairedRaw = JSON.parse(extractJsonObject(repairAttempt.text));
    const repaired = schema.parse(coerce ? coerce(repairedRaw) : repairedRaw);
    return repaired;
  } catch (err) {
    throw new Error(
      `Failed to parse structured JSON output from model: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

const RESUME_WRITER_SYSTEM = `You are an expert Staff Engineering Career Coach and Technical Resume Architect.
Convert raw GitHub engineering artifacts (and optional LinkedIn/existing resume data) into an honest, parse-safe JSON resume structured cleanly across all core resume sections.

STRICT RULES:
1. Synthesize a crisp 2-3 sentence basics.summary in standard telegraphic resume voice (NEVER use third-person pronouns like "He builds", "She develops", or repeat the person's full name at the start — write e.g. "Computer Engineering student specializing in Data Science, AI/ML, and full-stack development..."). Ground strictly in the developer's real repos, bio, and stack; zero fluff words ("passionate", "hardworking", "rockstar").
2. Keep top 3-4 highest-signal projects. For each project provide:
   - "name": clean project name
   - "subtitle": crisp 3-6 word descriptor (e.g., "AI-Powered Gamified Mock Interview Platform")
   - "techStack": ONLY clean human-readable technology names (e.g., "Next.js", "TypeScript", "Supabase", "Groq API", "Three.js") — NEVER raw npm helper packages like "clsx", "lucide-react", "@dnd-kit/core", or "postcss".
   - "highlights": 2-3 cohesive bullets focusing on system architecture, capabilities built, and technical scope — NEVER paste raw git commit messages (like "Initial commit" or "Updated home.jsx") or leading markdown bullet symbols.
3. Preserve all work experience, education, leadership, and achievements/certifications provided in the seed, and extract any organization/community leadership from digest.organizations if not already present.
4. NEVER invent degrees, employers, seniority titles ("Senior", "Staff", "Principal", "Lead" unless explicitly present in linkedinSeed), percentages (like "30%"), latency numbers, or user/session counts (like "100 concurrent") that do not explicitly appear in the input JSON.
5. Group skills cleanly under: "Programming Languages", "Artificial Intelligence & Data Science", "Frameworks & Libraries", "Databases & Backend", "Cloud, DevOps & Developer Tools".
6. Output plain English strings only (no LaTeX or Typst syntax inside JSON fields).`;

function extractNumericClaims(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?(?:\s*%|\s*x\b|\s*(?:ms|sec|s\b|rps|qps|k\b|m\b|users?|clients?|requests?|concurrent))/gi);
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

function buildSourceGroundingBlob(
  githubDigest: GitHubDigest,
  extra?: Partial<Resume> | Resume | null
): string {
  const cleanRepos = githubDigest.repos.map((r) => ({
    name: r.name,
    description: r.description,
    stars: r.stars,
    forks: r.forks,
    readmeExcerpt: r.readmeExcerpt,
    dependencies: r.dependencies,
    latestRelease: r.latestRelease?.tagName,
    recentMergedPrs: r.recentMergedPrs,
    recentCommits: r.recentCommits,
  }));
  return JSON.stringify({
    bio: githubDigest.bio,
    publicRepos: githubDigest.publicRepos,
    followers: githubDigest.followers,
    repos: cleanRepos,
    extra: extra ?? null,
  }).toLowerCase();
}

function findUngroundedNumericClaims(text: string, sourceBlob: string): string[] {
  return extractNumericClaims(text).filter((claim) => {
    if (sourceBlob.includes(claim.toLowerCase())) return false;
    const digitsOnly = claim.match(/\d+(?:\.\d+)?/)?.[0];
    if (!digitsOnly) return true;
    const escaped = digitsOnly.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return !new RegExp(`(?:^|[^\\d])${escaped}(?:$|[^\\d])`).test(sourceBlob);
  });
}

/**
 * Grounds AI/GitHub-synthesized bullets with explicit repository evidence citations
 * and flags any quantitative claims not found in the raw GitHub/LinkedIn source text.
 */
export function auditGeneratedResumeClaims(
  resume: Resume,
  githubDigest: GitHubDigest,
  linkedinSeed?: Partial<Resume>
): Resume {
  const sourceBlob = buildSourceGroundingBlob(githubDigest, linkedinSeed);

  const repoLookup = new Map(
    githubDigest.repos.map((r) => [r.name.toLowerCase(), r])
  );

  const auditHighlight = (h: Highlight, fallbackEvidence?: string): Highlight => {
    if (h.locked || h.source === "manual") {
      return {
        ...h,
        evidence: h.evidence || (h.locked ? "Locked by human review" : "Human-edited"),
        needsReview: false,
        claimWarning: undefined,
      };
    }

    const ungrounded = findUngroundedNumericClaims(h.text, sourceBlob);

    const isSeedLinkedIn = h.source === "linkedin";
    return {
      ...h,
      evidence:
        h.evidence ||
        fallbackEvidence ||
        (isSeedLinkedIn ? "Imported from LinkedIn / existing resume" : "Drafted from GitHub signals"),
      needsReview: isSeedLinkedIn ? Boolean(h.needsReview) : true,
      ...(ungrounded.length > 0
        ? {
            claimWarning: `Unverified metric (${ungrounded.join(", ")}) not found in GitHub/LinkedIn source — replace with real numbers before applying.`,
          }
        : {}),
    };
  };

  return {
    ...resume,
    projects: resume.projects.map((proj) => {
      const matchedRepo =
        repoLookup.get(proj.name.toLowerCase()) ||
        githubDigest.repos.find((r) => r.fullName.toLowerCase() === proj.repoFullName?.toLowerCase());
      const evidenceTag = matchedRepo
        ? `repo: ${matchedRepo.fullName}${matchedRepo.stars > 0 ? ` · ${matchedRepo.stars}★` : ""}${matchedRepo.latestRelease ? ` · ${matchedRepo.latestRelease.tagName}` : ""}${matchedRepo.dependencies.length ? ` · ${matchedRepo.dependencies.slice(0, 3).join(", ")}` : ""}`
        : `repo: ${githubDigest.username}/${proj.name}`;

      return {
        ...proj,
        highlights: proj.highlights.map((h) => auditHighlight(h, evidenceTag)),
      };
    }),
    work: resume.work.map((w) => ({
      ...w,
      highlights: w.highlights.map((h) =>
        auditHighlight(h, `${w.company} (${w.startDate}–${w.endDate || "Present"})`)
      ),
    })),
  };
}

function cleanArtifactText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/^[•\-*#>\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function deriveProjectSubtitle(description: string | null): string | undefined {
  if (!description) return undefined;
  const cleaned = cleanArtifactText(description).replace(/\.$/, "");
  if (cleaned.length < 8) return undefined;
  const words = cleaned.split(/\s+/).slice(0, 7);
  return words.join(" ").replace(/[,:;]+$/, "");
}

function extractReadmeFeatureSentences(readmeExcerpt: string | undefined): string[] {
  if (!readmeExcerpt) return [];
  const skipRe =
    /(install|npm install|pip install|yarn |pnpm |clone the repo|license|mit license|contributing|getting started|prerequisites|table of contents|env\.example|localhost:|code snippet)/i;
  return readmeExcerpt
    .split(/\r?\n|(?<=\.)\s+/)
    .map((line) => cleanArtifactText(line))
    .filter(
      (line) =>
        line.length >= 32 &&
        line.length <= 185 &&
        !line.startsWith("http") &&
        !line.startsWith("git ") &&
        !skipRe.test(line)
    )
    .slice(0, 3);
}

/**
 * Deterministic fallback builder when no LLM API key is configured or reachable.
 * Guarantees crisp normalized skill names, zero raw commit spam, a real Professional Summary,
 * and full 7-section preservation cleanly out of the box.
 */
export function deterministicSynthesizeFromGitHub(
  digest: GitHubDigest,
  existingSeed?: Partial<Resume>,
  jobDescription?: string
): Resume {
  const jdKeywords = extractJdKeywords(jobDescription);
  const prioritizedRepos =
    jdKeywords.length > 0
      ? [...digest.repos].sort((a, b) => {
          const aScore = scoreTextAgainstJd(
            `${a.name} ${a.description || ""} ${a.language || ""} ${a.topics.join(" ")} ${a.dependencies.join(" ")} ${a.readmeExcerpt || ""}`,
            jdKeywords
          );
          const bScore = scoreTextAgainstJd(
            `${b.name} ${b.description || ""} ${b.language || ""} ${b.topics.join(" ")} ${b.dependencies.join(" ")} ${b.readmeExcerpt || ""}`,
            jdKeywords
          );
          if (bScore !== aScore) return bScore - aScore;
          return b.stars - a.stars;
        })
      : digest.repos;

  const projects: ProjectEntry[] = prioritizedRepos.slice(0, 4).map((repo, idx) => {
    const stack = normalizeProjectStack(repo.language, repo.dependencies, repo.topics);
    const cleanedDesc = repo.description ? cleanArtifactText(repo.description).replace(/\.$/, "") : "";
    const subtitle = deriveProjectSubtitle(repo.description);
    const readmeHighlights = extractReadmeFeatureSentences(repo.readmeExcerpt);

    const evidenceTag = `repo: ${repo.fullName}${repo.stars > 0 ? ` · ${repo.stars}★` : ""}${repo.latestRelease ? ` · ${repo.latestRelease.tagName}` : ""}${repo.dependencies.length ? ` · ${repo.dependencies.slice(0, 3).join(", ")}` : ""}`;

    const bullets: Highlight[] = [];
    if (cleanedDesc) {
      bullets.push({
        id: `gh-${idx}-1`,
        text: `Designed and engineered ${repo.name}${stack.length ? ` with ${stack.slice(0, 4).join(", ")}` : ""} to deliver ${cleanedDesc.charAt(0).toLowerCase()}${cleanedDesc.slice(1)}.`,
        source: "github",
        locked: false,
        evidence: `${evidenceTag} · repo description`,
        needsReview: true,
      });
    } else {
      bullets.push({
        id: `gh-${idx}-1`,
        text: `Architected ${repo.name} in ${repo.language || "modern software stack"}${stack.length > 1 ? ` integrating ${stack.slice(1, 4).join(", ")}` : ""}.`,
        source: "github",
        locked: false,
        evidence: `${evidenceTag} · manifest`,
        needsReview: true,
      });
    }

    if (readmeHighlights.length > 0) {
      const featureText = readmeHighlights[0]!.replace(/\.$/, "");
      bullets.push({
        id: `gh-${idx}-2`,
        text: `Implemented core architecture featuring ${featureText.charAt(0).toLowerCase()}${featureText.slice(1)}${repo.stars > 0 ? `, earning ${repo.stars} GitHub ${repo.stars === 1 ? "star" : "stars"}` : ""}.`,
        source: "github",
        locked: false,
        evidence: `${evidenceTag} · README.md`,
        needsReview: true,
      });
    } else if (stack.length >= 2) {
      bullets.push({
        id: `gh-${idx}-2`,
        text: `Built modular application components leveraging ${stack.slice(0, 4).join(", ")}${repo.latestRelease ? ` with versioned release ${repo.latestRelease.tagName}` : ""}.`,
        source: "github",
        locked: false,
        evidence: `${evidenceTag} · dependencies`,
        needsReview: true,
      });
    }

    return {
      id: `proj-${idx + 1}`,
      name: repo.name,
      ...(subtitle ? { subtitle } : {}),
      repoFullName: repo.fullName,
      url: repo.url,
      techStack: stack,
      metrics: {
        stars: repo.stars,
        forks: repo.forks,
        language: repo.language ?? undefined,
      },
      highlights: bullets,
      visible: true,
    };
  });

  const skillCategories =
    existingSeed?.skills && existingSeed.skills.length > 0
      ? existingSeed.skills
      : buildNormalizedSkillCategories(digest);

  const topLangs = Array.from(
    new Set(digest.repos.map((r) => r.language).filter((l): l is string => Boolean(l)))
  ).slice(0, 4);
  const topStack = skillCategories
    .flatMap((c) => c.keywords)
    .slice(0, 6);

  const liBasics = existingSeed?.basics;
  const synthesizedSummary =
    liBasics?.summary?.trim() ||
    [
      digest.bio ? cleanArtifactText(digest.bio).replace(/\.$/, "") + "." : null,
      `Software engineer with hands-on experience building full-stack and systems software${topLangs.length ? ` in ${topLangs.join(", ")}` : ""}.`,
      topStack.length >= 2
        ? `Core technical strengths span ${topStack.join(", ")}, backed by ${digest.publicRepos} public repositories and shipped open-source projects.`
        : null,
    ]
      .filter(Boolean)
      .join(" ");

  const orgLeadership: LeadershipEntry[] =
    digest.organizations?.map((org, idx) => ({
      id: `gh-org-${idx + 1}`,
      role: "Organization Member & Contributor",
      organization: org.login,
      startDate: "",
      endDate: "Present",
      description: org.description?.trim() || `Contributed to shared engineering repositories under @${org.login}.`,
    })) ?? [];

  const leadership =
    existingSeed?.leadership && existingSeed.leadership.length > 0
      ? existingSeed.leadership
      : orgLeadership;

  return ResumeSchema.parse({
    meta: {
      theme: existingSeed?.meta?.theme ?? "ats-2026",
      careerStage:
        existingSeed?.meta?.careerStage ??
        ((existingSeed?.work?.length ?? 0) >= 2 ? "experienced" : "entry"),
      targetPageCount: 1,
      showEmptySections: existingSeed?.meta?.showEmptySections ?? true,
      customTemplateTypst: existingSeed?.meta?.customTemplateTypst,
      customTemplateName: existingSeed?.meta?.customTemplateName,
      lastSyncedAt: new Date().toISOString(),
      lockedFieldIds: existingSeed?.meta?.lockedFieldIds ?? [],
    },
    basics: {
      name: liBasics?.name || digest.name || digest.username,
      label: liBasics?.label || (digest.bio ? cleanArtifactText(digest.bio).slice(0, 64) : "Software Engineer"),
      email: liBasics?.email || digest.email || `${digest.username}@users.noreply.github.com`,
      phone: liBasics?.phone || "",
      location: liBasics?.location || digest.location || "",
      url: liBasics?.url || digest.blog || "",
      github: digest.username,
      linkedin: liBasics?.linkedin || "",
      summary: synthesizedSummary,
    },
    work: existingSeed?.work ?? [],
    projects,
    education: existingSeed?.education ?? [],
    leadership,
    skills: skillCategories,
    achievements: existingSeed?.achievements ?? [],
  });
}

export async function synthesizeResumeFromSources({
  model,
  providerLabel,
  githubDigest,
  linkedinSeed,
  jobDescription,
}: {
  model: LanguageModel | null;
  providerLabel: string;
  githubDigest: GitHubDigest;
  linkedinSeed?: Partial<Resume>;
  jobDescription?: string;
}): Promise<{ resume: Resume; meta: AgentMetadata }> {
  if (!model) {
    return {
      resume: deterministicSynthesizeFromGitHub(githubDigest, linkedinSeed, jobDescription),
      meta: {
        providerLabel,
        usedFallback: true,
        fallbackReason: "No LLM API key configured; synthesized deterministically from GitHub API artifacts.",
      },
    };
  }

  const buildSynthesizePrompt = (digestBudget: { maxRepos: number; maxReadmeChars: number }) =>
    `Generate a complete 1-page parse-safe resume JSON from these sources using the exact keys:
{
  "meta": { "theme": "ats-2026", "careerStage": "entry", "targetPageCount": 1, "showEmptySections": true, "lastSyncedAt": "...", "lockedFieldIds": [] },
  "basics": { "name": "", "label": "", "email": "", "phone": "", "location": "", "url": "", "github": "", "linkedin": "", "summary": "" },
  "education": [{ "id": "edu-1", "institution": "", "area": "", "studyType": "", "startDate": "", "endDate": "", "gpa": "" }],
  "work": [{ "id": "work-1", "company": "", "position": "", "location": "", "startDate": "", "endDate": "", "highlights": [{ "id": "wh-1", "text": "", "source": "linkedin", "locked": false }] }],
  "projects": [{ "id": "proj-1", "name": "", "subtitle": "", "url": "", "techStack": ["Next.js", "TypeScript"], "highlights": [{ "id": "ph-1", "text": "", "source": "github", "locked": false }], "visible": true }],
  "leadership": [{ "id": "lead-1", "role": "", "organization": "", "startDate": "", "endDate": "", "description": "" }],
  "skills": [{ "id": "skill-1", "category": "Programming Languages", "keywords": [] }],
  "achievements": [{ "id": "ach-1", "title": "", "issuer": "", "date": "", "description": "" }]
}

Keep top 3-4 highest-signal projects (clean 3-6 word subtitle, normalized stack names, 2-3 cohesive XYZ bullets, NO raw commit strings). Always write a strong 2-3 sentence basics.summary, preserve any linkedinSeed work/education/leadership/achievements, and map GitHub organizations into leadership when relevant.${
      jobDescription
        ? `\n\nINITIAL TARGET JOB DESCRIPTION (prioritize matching repos & genuine stack keywords without inventing metrics):\n${jobDescription.slice(0, 1800)}`
        : ""
    }

GITHUB DIGEST:
${JSON.stringify(compactDigestForPrompt(githubDigest, digestBudget))}

OPTIONAL LINKEDIN / RESUME SEED:
${linkedinSeed ? JSON.stringify(compactResumeForPrompt(linkedinSeed)) : "None provided"}`;

  try {
    let generated: Resume;
    try {
      generated = await generateStructuredObject({
        model,
        schema: ResumeSchema,
        coerce: coerceResumeLikePayload,
        system: RESUME_WRITER_SYSTEM,
        prompt: buildSynthesizePrompt({ maxRepos: 6, maxReadmeChars: 420 }),
      });
    } catch (firstErr) {
      if (!isTokenLimitError(firstErr)) throw firstErr;
      // Retry once with ultra-compact repo summaries when hitting strict TPM caps (e.g. Groq 8k TPM)
      generated = await generateStructuredObject({
        model,
        schema: ResumeSchema,
        coerce: coerceResumeLikePayload,
        system: RESUME_WRITER_SYSTEM,
        prompt: buildSynthesizePrompt({ maxRepos: 4, maxReadmeChars: 0 }),
      });
    }

    const normalized = ResumeSchema.parse({
      ...generated,
      meta: {
        ...generated.meta,
        theme: linkedinSeed?.meta?.theme ?? "ats-2026",
        careerStage:
          linkedinSeed?.meta?.careerStage ??
          (generated.work.length >= 2 || (linkedinSeed?.work?.length ?? 0) >= 2
            ? "experienced"
            : "entry"),
        targetPageCount: 1,
        showEmptySections: linkedinSeed?.meta?.showEmptySections ?? true,
        customTemplateTypst: linkedinSeed?.meta?.customTemplateTypst,
        customTemplateName: linkedinSeed?.meta?.customTemplateName,
        lastSyncedAt: new Date().toISOString(),
        lockedFieldIds: linkedinSeed?.meta?.lockedFieldIds ?? generated.meta.lockedFieldIds ?? [],
      },
      basics: {
        ...generated.basics,
        name: linkedinSeed?.basics?.name || generated.basics.name || githubDigest.name || githubDigest.username,
        email:
          linkedinSeed?.basics?.email ||
          generated.basics.email ||
          githubDigest.email ||
          `${githubDigest.username}@users.noreply.github.com`,
        phone: linkedinSeed?.basics?.phone || generated.basics.phone || "",
        linkedin:
          linkedinSeed?.basics?.linkedin ||
          (linkedinSeed ? generated.basics.linkedin : "") ||
          "",
        github:
          (generated.basics.github || githubDigest.username)
            .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
            .replace(/^@/, "")
            .replace(/\/+$/, "") || githubDigest.username,
      },
      work:
        generated.work.length > 0 ? generated.work : (linkedinSeed?.work ?? []),
      education:
        generated.education.length > 0 ? generated.education : (linkedinSeed?.education ?? []),
      leadership:
        generated.leadership.length > 0
          ? generated.leadership
          : (linkedinSeed?.leadership ?? []),
      achievements:
        generated.achievements.length > 0
          ? generated.achievements
          : (linkedinSeed?.achievements ?? []),
    });

    return {
      resume: auditGeneratedResumeClaims(normalized, githubDigest, linkedinSeed),
      meta: { providerLabel, usedFallback: false },
    };
  } catch (err) {
    return {
      resume: deterministicSynthesizeFromGitHub(githubDigest, linkedinSeed, jobDescription),
      meta: {
        providerLabel,
        usedFallback: true,
        fallbackReason: err instanceof Error ? err.message : "Model call failed; used deterministic fallback.",
      },
    };
  }
}

export async function diffAndProposeUpdates({
  model,
  providerLabel,
  currentResume,
  githubDigest,
  jobDescription,
}: {
  model: LanguageModel | null;
  providerLabel: string;
  currentResume: Resume;
  githubDigest: GitHubDigest;
  jobDescription?: string;
}): Promise<{ patch: ResumePatch; meta: AgentMetadata }> {
  const lockedIds = new Set<string>(currentResume.meta.lockedFieldIds ?? []);
  for (const w of currentResume.work) {
    for (const h of w.highlights) {
      if (h.locked) lockedIds.add(h.id);
    }
  }
  for (const p of currentResume.projects) {
    for (const h of p.highlights) {
      if (h.locked) lockedIds.add(h.id);
    }
  }

  const buildDeterministicDiff = (fallbackReason: string): { patch: ResumePatch; meta: AgentMetadata } => {
    const existingNames = new Set(currentResume.projects.map((p) => p.name.toLowerCase()));
    const jdKeywords = extractJdKeywords(jobDescription);
    const candidateRepos = githubDigest.repos.filter((r) => !existingNames.has(r.name.toLowerCase()));
    const newRepos =
      jdKeywords.length > 0
        ? [...candidateRepos].sort((a, b) => {
            const aScore = scoreTextAgainstJd(
              `${a.name} ${a.description || ""} ${a.language || ""} ${a.topics.join(" ")} ${a.dependencies.join(" ")}`,
              jdKeywords
            );
            const bScore = scoreTextAgainstJd(
              `${b.name} ${b.description || ""} ${b.language || ""} ${b.topics.join(" ")} ${b.dependencies.join(" ")}`,
              jdKeywords
            );
            return bScore - aScore || b.stars - a.stars;
          })
        : candidateRepos;
    const items: ResumePatch["items"] = newRepos.slice(0, jdKeywords.length > 0 ? 3 : 2).map((repo, i) => ({
      id: `patch-proj-${Date.now()}-${i}`,
      section: "projects",
      action: "add",
      title: `Add project: ${repo.name}`,
      reason: `Detected active repository ${repo.fullName} (${repo.stars} stars) not yet in resume.json.`,
      newProject: {
        id: `proj-${Date.now()}-${i}`,
        name: repo.name,
        repoFullName: repo.fullName,
        url: repo.url,
        techStack: [repo.language, ...repo.dependencies.slice(0, 4)].filter(Boolean) as string[],
        metrics: { stars: repo.stars, forks: repo.forks, language: repo.language ?? undefined },
        visible: true,
        highlights: [
          {
            id: `ph-${Date.now()}-${i}`,
            text: repo.description
              ? `Built ${repo.name} (${repo.language || "Software"}): ${repo.description.replace(/\.$/, "")}.`
              : `Engineered ${repo.name} utilizing ${repo.dependencies.slice(0, 3).join(", ") || repo.language || "modern tooling"}.`,
            source: "github",
            locked: false,
            evidence: `repo: ${repo.fullName}${repo.stars > 0 ? ` · ${repo.stars}★` : ""}`,
            needsReview: true,
          },
        ],
      },
    }));

    return {
      patch: {
        summary:
          items.length > 0
            ? `Found ${items.length} new repository candidate(s) while preserving ${lockedIds.size} locked bullet(s).`
            : "Your resume is already up to date with your top GitHub repositories.",
        items,
      },
      meta: {
        providerLabel,
        usedFallback: true,
        fallbackReason,
      },
    };
  };

  if (!model) {
    return buildDeterministicDiff("Deterministic diff engine used (no LLM key configured).");
  }

  const diffSystem = `${RESUME_WRITER_SYSTEM}
You are proposing an incremental ResumePatch diff based on fresh GitHub activity.
CRITICAL RULE: NEVER propose modifying or replacing any highlight whose ID is in LOCKED_HIGHLIGHT_IDS: ${JSON.stringify(Array.from(lockedIds))}.
Return JSON with keys: {"summary": string, "items": [{"id": string, "section": "projects"|"work"|"skills"|"basics"|"achievements", "action": "add"|"update", "targetId"?: string, "title": string, "reason": string, "newProject"?: {...}, "newHighlights"?: [...], "newSkillKeywords"?: {"category": string, "keywords": string[]}, "updatedSummary"?: string}]}.
Only propose genuinely high-value additions or stronger rewrites for UNLOCKED bullets.${
    jobDescription
      ? `\nTARGET JOB DESCRIPTION (prioritize matching repos & keywords):\n${jobDescription.slice(0, 1500)}`
      : ""
  }`;

  const compactResume = compactResumeForPrompt(currentResume);
  const buildDiffPrompt = (digestBudget: { maxRepos: number; maxReadmeChars: number }) =>
    `CURRENT RESUME:\n${JSON.stringify(compactResume)}\n\nFRESH GITHUB DIGEST:\n${JSON.stringify(
      compactDigestForPrompt(githubDigest, digestBudget)
    )}`;

  let patch: ResumePatch;
  try {
    try {
      patch = await generateStructuredObject({
        model,
        schema: ResumePatchSchema,
        system: diffSystem,
        prompt: buildDiffPrompt({ maxRepos: 6, maxReadmeChars: 360 }),
      });
    } catch (firstErr) {
      if (!isTokenLimitError(firstErr)) throw firstErr;
      // Retry once without README excerpts for strict TPM caps (e.g. Groq 8k TPM)
      patch = await generateStructuredObject({
        model,
        schema: ResumePatchSchema,
        system: diffSystem,
        prompt: buildDiffPrompt({ maxRepos: 4, maxReadmeChars: 0 }),
      });
    }
  } catch (err) {
    return buildDeterministicDiff(
      `Fell back to deterministic GitHub diff: ${err instanceof Error ? err.message : "Model request failed"}`
    );
  }

  const sourceBlob = buildSourceGroundingBlob(githubDigest, currentResume);
  const auditedPatch: ResumePatch = {
    ...patch,
    items: patch.items.map((item) => {
      const checkHighlight = (h: Highlight): Highlight => {
        const claims = findUngroundedNumericClaims(h.text, sourceBlob);
        return {
          ...h,
          needsReview: true,
          evidence: h.evidence || item.reason,
          ...(claims.length > 0
            ? {
                claimWarning: `Unverified metric (${claims.join(", ")}) not found in GitHub signals — confirm before merging.`,
              }
            : {}),
        };
      };
      return {
        ...item,
        ...(item.newHighlights ? { newHighlights: item.newHighlights.map(checkHighlight) } : {}),
        ...(item.newProject
          ? {
              newProject: {
                ...item.newProject,
                highlights: item.newProject.highlights.map(checkHighlight),
              },
            }
          : {}),
      };
    }),
  };

  return {
    patch: auditedPatch,
    meta: { providerLabel, usedFallback: false },
  };
}

function deterministicTailor(resume: Resume, jobDescription: string): TailorAnalysis {
  const jdLower = jobDescription.toLowerCase();
  const resumeTokens = new Set<string>();
  for (const s of resume.skills) {
    s.keywords.forEach((k) => resumeTokens.add(k));
  }
  for (const p of resume.projects) {
    p.techStack.forEach((t) => resumeTokens.add(t));
  }

  const commonTechTerms = [
    "TypeScript", "JavaScript", "Python", "Go", "Rust", "Java", "C++", "SQL",
    "React", "Next.js", "Node.js", "PostgreSQL", "Redis", "Docker", "Kubernetes",
    "AWS", "GCP", "GraphQL", "REST", "Kafka", "CI/CD", "GitHub Actions", "Terraform",
    "Tailwind", "Prisma", "Drizzle", "Linux", "Microservices", "Distributed Systems",
    "LLM", "AI", "PyTorch", "TensorFlow", "WebAssembly", "Typst",
  ];

  const jdTerms = commonTechTerms.filter((t) => jdLower.includes(t.toLowerCase()));
  const allCandidateTerms = Array.from(new Set([...jdTerms, ...Array.from(resumeTokens)]));

  const matchedKeywords = allCandidateTerms.filter((t) => {
    const inJd = jdLower.includes(t.toLowerCase());
    const inResume = JSON.stringify(resume).toLowerCase().includes(t.toLowerCase());
    return inJd && inResume;
  });

  const missingKeywords = jdTerms.filter(
    (t) => !JSON.stringify(resume).toLowerCase().includes(t.toLowerCase())
  );

  const scoredProjects = [...resume.projects].sort((a, b) => {
    const score = (p: ProjectEntry) => {
      const blob = `${p.name} ${p.techStack.join(" ")} ${p.highlights.map((h) => h.text).join(" ")}`.toLowerCase();
      return jdTerms.reduce((acc, term) => acc + (blob.includes(term.toLowerCase()) ? 1 : 0), 0);
    };
    return score(b) - score(a);
  });

  const denominator = Math.max(jdTerms.length, 1);
  const matchScore = Math.min(98, Math.round((matchedKeywords.length / denominator) * 100));

  return {
    matchScore,
    matchedKeywords,
    missingKeywords,
    reorderedProjectIds: scoredProjects.map((p) => p.id),
    suggestedBulletUpdates: [],
  };
}

export async function tailorForJobDescription({
  model,
  providerLabel,
  resume,
  jobDescription,
}: {
  model: LanguageModel | null;
  providerLabel: string;
  resume: Resume;
  jobDescription: string;
}): Promise<{ analysis: TailorAnalysis; meta: AgentMetadata }> {
  if (!model) {
    return {
      analysis: deterministicTailor(resume, jobDescription),
      meta: {
        providerLabel,
        usedFallback: true,
        fallbackReason: "Keyword & project relevance scored deterministically (no LLM key configured).",
      },
    };
  }

  try {
    const analysis = await generateStructuredObject({
      model,
      schema: TailorAnalysisSchema,
      system: `${RESUME_WRITER_SYSTEM}
You are tailoring a developer's master resume for a specific Job Description without inventing experience.
Analyze keyword alignment, re-order project IDs by relevance to the JD, and suggest targeted bullet refinements ONLY for unlocked highlights.`,
      prompt: `MASTER RESUME:\n${JSON.stringify(compactResumeForPrompt(resume))}\n\nTARGET JOB DESCRIPTION:\n${jobDescription.slice(0, 2200)}`,
    });

    return {
      analysis,
      meta: { providerLabel, usedFallback: false },
    };
  } catch (err) {
    return {
      analysis: deterministicTailor(resume, jobDescription),
      meta: {
        providerLabel,
        usedFallback: true,
        fallbackReason: err instanceof Error ? err.message : "Model call failed; used deterministic JD scorer.",
      },
    };
  }
}

const TrimOutputSchema = z.object({
  trimmedResume: ResumeSchema,
  notes: z.string(),
});

export async function trimBulletsForOnePage({
  model,
  providerLabel,
  resume,
}: {
  model: LanguageModel | null;
  providerLabel: string;
  resume: Resume;
}): Promise<{ resume: Resume; notes: string; meta: AgentMetadata }> {
  if (!model) {
    // Deterministic trim: keep at most 2 bullets per unlocked project & trim summary if overflowing
    const trimmed: Resume = {
      ...resume,
      basics: { ...resume.basics, summary: "" },
      projects: resume.projects.map((p) => ({
        ...p,
        highlights: p.highlights.slice(0, 2),
      })),
    };
    return {
      resume: trimmed,
      notes: "Condensed summary and capped unlocked project highlights to 2 bullets for 1-page fit.",
      meta: { providerLabel, usedFallback: true },
    };
  }

  const result = await generateStructuredObject({
    model,
    schema: TrimOutputSchema,
    system: `${RESUME_WRITER_SYSTEM}
Condense the lowest-signal UNLOCKED bullets by ~20% so the resume fits on 1 page while preserving all metrics and never modifying highlights where locked === true.`,
    prompt: `RESUME TO CONDENSE TO 1 PAGE:\n${JSON.stringify(compactResumeForPrompt(resume))}`,
  });

  return {
    resume: result.trimmedResume,
    notes: result.notes,
    meta: { providerLabel, usedFallback: false },
  };
}

const LinkedInParsedSchema = z.object({
  basics: ResumeSchema.shape.basics,
  work: ResumeSchema.shape.work,
  projects: ResumeSchema.shape.projects.default([]),
  education: ResumeSchema.shape.education,
  leadership: ResumeSchema.shape.leadership.default([]),
  skills: ResumeSchema.shape.skills,
  achievements: ResumeSchema.shape.achievements,
});

export async function parseLinkedInPdfTextWithAi({
  model,
  rawText,
}: {
  model: LanguageModel;
  rawText: string;
}) {
  return generateStructuredObject({
    model,
    schema: LinkedInParsedSchema,
    coerce: coerceResumeLikePayload,
    system: `Extract structured profile data (basics, work, projects, education, leadership, skills, achievements/certifications) from raw LinkedIn Save-to-PDF OR existing Resume PDF text.
Set highlight source to "linkedin" and locked to false. Put Leadership & Activities / Volunteering / Clubs into leadership, and Certifications / Honors into achievements. Never invent roles or dates.`,
    prompt: `RAW PROFILE / RESUME PDF TEXT:\n${rawText.slice(0, 14000)}`,
  });
}
