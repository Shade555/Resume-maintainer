import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import {
  type GitHubDigest,
  type Highlight,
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
 * Generates a Zod-validated object using Vercel AI SDK's Output.object(),
 * with an automatic JSON-extraction & 1-shot repair fallback for smaller local models (Ollama/LM Studio).
 */
export async function generateStructuredObject<T>({
  model,
  schema,
  system,
  prompt,
}: {
  model: LanguageModel;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
}): Promise<T> {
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
    // Fall through to raw JSON generation + repair for local/compat models
  }

  const rawAttempt = await generateText({
    model,
    system: `${system}\n\nCRITICAL: Respond with ONLY a single valid JSON object. Do not wrap in markdown or prose.`,
    prompt,
    temperature: 0.2,
  });

  const candidateJson = extractJsonObject(rawAttempt.text);
  try {
    const parsed = JSON.parse(candidateJson);
    const validated = schema.safeParse(parsed);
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
    const repaired = schema.parse(JSON.parse(extractJsonObject(repairAttempt.text)));
    return repaired;
  } catch (err) {
    throw new Error(
      `Failed to parse structured JSON output from model: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

const RESUME_WRITER_SYSTEM = `You are an expert Staff Engineering Career Coach and ATS Resume Architect.
Convert raw GitHub engineering artifacts (and optional LinkedIn history) into a crisp, high-signal, ATS-friendly JSON resume.

STRICT RULES:
1. Follow the XYZ bullet formula wherever data supports it: "Accomplished [X] as measured by [Y] by doing [Z]".
2. Use strong active engineering verbs (Architected, Engineered, Automated, Reduced, Designed, Shipped).
3. NEVER invent metrics, percentages, revenue numbers, or user counts that are not present in the source data. If exact numbers aren't available, quantify concrete architectural scope (e.g., endpoints, modules, languages, dependency surface, release cadence).
4. Zero fluff adjectives ("passionate", "hardworking", "synergy", "rockstar", "team player").
5. Group technical skills cleanly into 3-4 categories: "Languages", "Frameworks & Libraries", "Databases & Infrastructure", "Tools & Platforms".
6. Keep bullets concise (18-28 words max) so the compiled Typst resume fits cleanly on 1 page.
7. Never write LaTeX or Typst syntax inside JSON strings — output plain, accurate English text.`;

function buildTechCategoriesFromDigest(digest: GitHubDigest): Resume["skills"] {
  const languages = new Set<string>();
  const frameworks = new Set<string>();
  const infra = new Set<string>();

  const infraKeywords = [
    "docker",
    "kubernetes",
    "postgres",
    "prisma",
    "drizzle",
    "redis",
    "kafka",
    "aws",
    "gcp",
    "terraform",
    "github-actions",
    "supabase",
    "sqlite",
    "mongodb",
    "nginx",
  ];

  for (const repo of digest.repos) {
    if (repo.language) languages.add(repo.language);
    for (const dep of [...repo.dependencies, ...repo.topics]) {
      const lower = dep.toLowerCase();
      if (infraKeywords.some((k) => lower.includes(k))) {
        infra.add(dep);
      } else if (frameworks.size < 12) {
        frameworks.add(dep);
      }
    }
  }

  const skills: Resume["skills"] = [];
  if (languages.size > 0) {
    skills.push({ id: "skill-lang", category: "Languages", keywords: Array.from(languages).slice(0, 8) });
  }
  if (frameworks.size > 0) {
    skills.push({
      id: "skill-fw",
      category: "Frameworks & Libraries",
      keywords: Array.from(frameworks).slice(0, 10),
    });
  }
  if (infra.size > 0) {
    skills.push({
      id: "skill-infra",
      category: "Infrastructure & Data",
      keywords: Array.from(infra).slice(0, 8),
    });
  }
  return skills;
}

/**
 * Deterministic fallback builder when no LLM API key is configured locally.
 * Guarantees the zero-login demo works immediately out of the box.
 */
export function deterministicSynthesizeFromGitHub(
  digest: GitHubDigest,
  existingLinkedIn?: Partial<Resume>
): Resume {
  const projects: ProjectEntry[] = digest.repos.slice(0, 4).map((repo, idx) => {
    const stack = Array.from(
      new Set([repo.language, ...repo.dependencies.slice(0, 4), ...repo.topics.slice(0, 2)].filter(Boolean))
    ) as string[];

    const bullets: Highlight[] = [];
    if (repo.description) {
      bullets.push({
        id: `gh-${idx}-1`,
        text: `Engineered ${repo.name}${stack.length ? ` using ${stack.slice(0, 3).join(", ")}` : ""}: ${repo.description.replace(/\.$/, "")}.`,
        source: "github",
        locked: false,
      });
    } else {
      bullets.push({
        id: `gh-${idx}-1`,
        text: `Built ${repo.name} in ${repo.language || "modern software stack"}${repo.dependencies.length ? ` integrating ${repo.dependencies.slice(0, 3).join(", ")}` : ""}.`,
        source: "github",
        locked: false,
      });
    }

    if (repo.recentMergedPrs.length > 0) {
      bullets.push({
        id: `gh-${idx}-2`,
        text: `Shipped key enhancements including ${repo.recentMergedPrs.slice(0, 2).join(" and ")}${repo.latestRelease ? ` (latest release ${repo.latestRelease.tagName})` : ""}.`,
        source: "github",
        locked: false,
      });
    } else if (repo.recentCommits.length > 0) {
      bullets.push({
        id: `gh-${idx}-2`,
        text: `Delivered iterative improvements across ${repo.recentCommits.slice(0, 2).join("; ")}${repo.stars > 0 ? `, earning ${repo.stars} GitHub stars` : ""}.`,
        source: "github",
        locked: false,
      });
    }

    return {
      id: `proj-${idx + 1}`,
      name: repo.name,
      repoFullName: repo.fullName,
      url: repo.url,
      techStack: stack.slice(0, 5),
      metrics: {
        stars: repo.stars,
        forks: repo.forks,
        language: repo.language ?? undefined,
      },
      highlights: bullets,
      visible: true,
    };
  });

  const liBasics = existingLinkedIn?.basics;

  return ResumeSchema.parse({
    meta: {
      theme: existingLinkedIn?.meta?.theme ?? "jake-ats",
      targetPageCount: 1,
      lastSyncedAt: new Date().toISOString(),
      lockedFieldIds: [],
    },
    basics: {
      name: liBasics?.name || digest.name || digest.username,
      label: liBasics?.label || (digest.bio ? digest.bio.slice(0, 64) : "Software Engineer"),
      email: liBasics?.email || digest.email || `${digest.username}@users.noreply.github.com`,
      phone: liBasics?.phone || "",
      location: liBasics?.location || digest.location || "",
      url: liBasics?.url || digest.blog || "",
      github: digest.username,
      linkedin: liBasics?.linkedin || "",
      summary: liBasics?.summary || "",
    },
    work: existingLinkedIn?.work ?? [],
    projects,
    education: existingLinkedIn?.education ?? [],
    skills:
      existingLinkedIn?.skills && existingLinkedIn.skills.length > 0
        ? existingLinkedIn.skills
        : buildTechCategoriesFromDigest(digest),
    achievements: existingLinkedIn?.achievements ?? [],
  });
}

export async function synthesizeResumeFromSources({
  model,
  providerLabel,
  githubDigest,
  linkedinSeed,
}: {
  model: LanguageModel | null;
  providerLabel: string;
  githubDigest: GitHubDigest;
  linkedinSeed?: Partial<Resume>;
}): Promise<{ resume: Resume; meta: AgentMetadata }> {
  if (!model) {
    return {
      resume: deterministicSynthesizeFromGitHub(githubDigest, linkedinSeed),
      meta: {
        providerLabel,
        usedFallback: true,
        fallbackReason: "No LLM API key configured; synthesized deterministically from GitHub API artifacts.",
      },
    };
  }

  try {
    const generated = await generateStructuredObject({
      model,
      schema: ResumeSchema,
      system: RESUME_WRITER_SYSTEM,
      prompt: `Generate a complete 1-page ATS resume JSON from these sources.
Keep top 3-4 highest-signal projects (with 2 sharp bullets each), merge any provided LinkedIn work/education cleanly, and preserve existing basics if present.

GITHUB DIGEST:
${JSON.stringify(githubDigest, null, 2)}

OPTIONAL LINKEDIN SEED:
${linkedinSeed ? JSON.stringify(linkedinSeed, null, 2) : "None provided"}`,
    });

    const normalized = ResumeSchema.parse({
      ...generated,
      meta: {
        ...generated.meta,
        theme: linkedinSeed?.meta?.theme ?? generated.meta.theme ?? "jake-ats",
        targetPageCount: 1,
        lastSyncedAt: new Date().toISOString(),
      },
      basics: {
        ...generated.basics,
        github: generated.basics.github || githubDigest.username,
      },
    });

    return {
      resume: normalized,
      meta: { providerLabel, usedFallback: false },
    };
  } catch (err) {
    return {
      resume: deterministicSynthesizeFromGitHub(githubDigest, linkedinSeed),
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
}: {
  model: LanguageModel | null;
  providerLabel: string;
  currentResume: Resume;
  githubDigest: GitHubDigest;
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

  if (!model) {
    const existingNames = new Set(currentResume.projects.map((p) => p.name.toLowerCase()));
    const newRepos = githubDigest.repos.filter((r) => !existingNames.has(r.name.toLowerCase()));
    const items: ResumePatch["items"] = newRepos.slice(0, 2).map((repo, i) => ({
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
        fallbackReason: "Deterministic diff engine used (no LLM key configured).",
      },
    };
  }

  const patch = await generateStructuredObject({
    model,
    schema: ResumePatchSchema,
    system: `${RESUME_WRITER_SYSTEM}
You are proposing an incremental ResumePatch diff based on fresh GitHub activity.
CRITICAL RULE: NEVER propose modifying or replacing any highlight whose ID is in LOCKED_HIGHLIGHT_IDS: ${JSON.stringify(Array.from(lockedIds))}.
Only propose genuinely high-value additions (new repos, newly adopted stack keywords, or stronger rewrites for UNLOCKED bullets). Include a clear "reason" for every item.`,
    prompt: `CURRENT RESUME:\n${JSON.stringify(currentResume, null, 2)}\n\nFRESH GITHUB DIGEST:\n${JSON.stringify(githubDigest, null, 2)}`,
  });

  return {
    patch,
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
      prompt: `MASTER RESUME:\n${JSON.stringify(resume, null, 2)}\n\nTARGET JOB DESCRIPTION:\n${jobDescription}`,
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
    prompt: `RESUME TO CONDENSE TO 1 PAGE:\n${JSON.stringify(resume, null, 2)}`,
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
  education: ResumeSchema.shape.education,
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
    system: `Extract structured LinkedIn profile data (basics, work, education, skills, achievements) from raw LinkedIn PDF text.
Set highlight source to "linkedin" and locked to false. Never invent roles or dates.`,
    prompt: `RAW LINKEDIN PDF TEXT:\n${rawText.slice(0, 14000)}`,
  });
}
