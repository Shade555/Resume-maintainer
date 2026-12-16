import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  auditGeneratedResumeClaims,
  compactDigestForPrompt,
  compactResumeForPrompt,
  deterministicSynthesizeFromGitHub,
  diffAndProposeUpdates,
  tailorForJobDescription,
} from "../lib/ai/agents";
import {
  checkHostedRateLimit,
  decryptSecretAtRest,
  encryptSecretAtRest,
  getLanguageModel,
  parseAIConfigFromHeaders,
  sanitizeErrorMessage,
  validateLocalModelBaseUrl,
} from "../lib/ai/provider";
import { extractDependenciesFromManifest } from "../lib/ingest/github";
import {
  heuristicParseLinkedInPdfText,
  mergeLinkedInSeedIntoResume,
  parseLinkedInExportZip,
} from "../lib/ingest/linkedin";
import { exportResumeToDocxBytes } from "../lib/pdf/export-docx";
import { escapeLatex, exportResumeToLatex } from "../lib/pdf/export-latex";
import { buildCustomTypstTemplate, type ExtractedPdfLayoutSpec } from "../lib/pdf/template-extractor";
import {
  buildNormalizedSkillCategories,
  normalizeProjectStack,
} from "../lib/ingest/normalize-skills";
import { DEFAULT_RESUME } from "../lib/schema/default-resume";
import { SYNTHETIC_PERSONAS } from "../lib/schema/examples";
import { ResumeSchema } from "../lib/schema/resume";
import { computeResumeDiff, computeResumeHash } from "../lib/schema/version-history";
import { getRuntimeStatus, resolveBaseUrl } from "../lib/env/runtime";
import {
  commitAndSyncResume,
  loadDraftResume,
  loadResumeHistory,
  restoreHistoryFromCloud,
} from "../lib/ui/client-store";
import { playTactileClick, setSoundEnabled } from "../lib/ui/sound";

describe("Canonical Resume Schema & Deterministic LaTeX Exporter", () => {
  it("validates DEFAULT_RESUME and preserves locked flags", () => {
    const parsed = ResumeSchema.parse(DEFAULT_RESUME);
    expect(parsed.basics.name).toBe("Ada Lovelace");
    expect(parsed.work[0]?.highlights[0]?.locked).toBe(true);
  });

  it("escapes all LaTeX special characters in a single pass", () => {
    const raw = `100% C++ & Rust_v2 $HOME #1 {fast} ~ ^ \\bin`;
    const escaped = escapeLatex(raw);
    expect(escaped).toContain("\\%");
    expect(escaped).toContain("\\&");
    expect(escaped).toContain("\\_");
    expect(escaped).toContain("\\$");
    expect(escaped).toContain("\\#");
    expect(escaped).toContain("\\{fast\\}");
    expect(escaped).toContain("\\textasciitilde{}");
    expect(escaped).toContain("\\textasciicircum{}");
    expect(escaped).toContain("\\textbackslash{}");
    expect(escaped).not.toContain("\\textbackslash\\{\\}");
  });

  it("produces an Overleaf-ready .tex document for ats-2026 and jake-ats", () => {
    const atsEntryTex = exportResumeToLatex(DEFAULT_RESUME);
    expect(atsEntryTex).toContain("\\usepackage{cmap}");
    expect(atsEntryTex).toContain("\\pdfgentounicode=1");
    expect(atsEntryTex).toContain("\\section{Work Experience}");
    expect(atsEntryTex.indexOf("\\section{Education}")).toBeLessThan(
      atsEntryTex.indexOf("\\section{Work Experience}")
    );

    const atsExpTex = exportResumeToLatex({
      ...DEFAULT_RESUME,
      meta: { ...DEFAULT_RESUME.meta, theme: "ats-2026", careerStage: "experienced" },
    });
    expect(atsExpTex.indexOf("\\section{Work Experience}")).toBeLessThan(
      atsExpTex.indexOf("\\section{Education}")
    );

    const jakeTex = exportResumeToLatex({
      ...DEFAULT_RESUME,
      meta: { ...DEFAULT_RESUME.meta, theme: "jake-ats" },
    });
    expect(jakeTex).toContain("\\documentclass[letterpaper,11pt]{article}");
    expect(jakeTex).toContain("\\section{Experience}");
    expect(jakeTex).toContain("\\section{Projects}");
    expect(jakeTex).toContain("\\section{Leadership \\& Activities}");
    expect(jakeTex).toContain("Ada Lovelace");
  });

  it("builds a valid custom Typst template matching an extracted PDF layout spec", () => {
    const mockSpec: ExtractedPdfLayoutSpec = {
      sourceFileName: "resume-3.pdf",
      headerAlign: "center",
      accentHex: "#1b4b82",
      linkHex: "#1d4ed8",
      headingCase: "title",
      showHeadingRule: true,
      bodyFontSize: 9.8,
      marginV: 0.42,
      marginH: 0.5,
      bulletSeparator: "  •  ",
      skillLayout: "stacked",
      projectLayout: "two-line-italic-stack",
      sectionOrder: ["summary", "education", "work", "projects", "leadership", "skills", "achievements"],
      summaryText: "Centered header · #1b4b82 headings",
    };
    const typ = buildCustomTypstTemplate(mockSpec);
    expect(typ).toContain('#let accent = rgb("#1b4b82")');
    expect(typ).toContain("render_education()");
    expect(typ).toContain("render_leadership()");
  });

  it("generates an editable .docx without floating textboxes or tables, respecting careerStage", async () => {
    const docxBytes = await exportResumeToDocxBytes(DEFAULT_RESUME);
    const zip = await JSZip.loadAsync(docxBytes);
    const docXml = await zip.file("word/document.xml")?.async("string");
    expect(docXml).toBeTruthy();
    expect(docXml).toContain("Ada Lovelace");
    expect(docXml).not.toContain("w:txbxContent");
    expect(docXml).not.toContain("<w:tbl>");
    expect(docXml).toContain('w:val="right"');
    expect(docXml).toContain("w:bottom");
    expect(docXml!.indexOf("EDUCATION")).toBeLessThan(docXml!.indexOf("WORK EXPERIENCE"));

    const expDocxBytes = await exportResumeToDocxBytes({
      ...DEFAULT_RESUME,
      meta: { ...DEFAULT_RESUME.meta, careerStage: "experienced" },
    });
    const expZip = await JSZip.loadAsync(expDocxBytes);
    const expXml = await expZip.file("word/document.xml")?.async("string");
    expect(expXml!.indexOf("WORK EXPERIENCE")).toBeLessThan(expXml!.indexOf("EDUCATION"));
  });
});

describe("3-Mode AI Provider Factory, Rate Limiting & AES-256-GCM", () => {
  it("routes hosted (including Groq), BYOK, and local Ollama cleanly", () => {
    const byokHeaders = new Headers({
      "x-ai-mode": "byok",
      "x-ai-provider": "groq",
      "x-ai-api-key": "gsk_test_123",
    });
    const byokCfg = parseAIConfigFromHeaders(byokHeaders);
    expect(byokCfg.mode).toBe("byok");
    expect(byokCfg.provider).toBe("groq");
    expect(getLanguageModel(byokCfg).model).not.toBeNull();

    const localHeaders = new Headers({
      "x-ai-mode": "local",
      "x-ai-base-url": "http://localhost:11434/v1",
      "x-ai-model": "qwen2.5:7b",
    });
    const localCfg = parseAIConfigFromHeaders(localHeaders);
    expect(localCfg.mode).toBe("local");
    expect(localCfg.baseURL).toBe("http://localhost:11434/v1");
    expect(getLanguageModel(localCfg).model).not.toBeNull();
  });

  it("enforces sliding-window rate limits for hosted default tier", () => {
    const key = `test-ip-${Date.now()}`;
    expect(checkHostedRateLimit(key, 2).allowed).toBe(true);
    expect(checkHostedRateLimit(key, 2).allowed).toBe(true);
    const blocked = checkHostedRateLimit(key, 2);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("round-trips AES-256-GCM encryption for opt-in background sync keys", () => {
    const secret = "sk-live-super-secret-key-123";
    const encrypted = encryptSecretAtRest(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecretAtRest(encrypted)).toBe(secret);

    const leakedErr = new Error(
      "Upstream failed with Bearer gsk_real_secret_token_9876543210 and AIzaSyDummyKeyValue1234567890"
    );
    const cleanedErr = sanitizeErrorMessage(leakedErr);
    expect(cleanedErr).not.toContain("gsk_real_secret_token_9876543210");
    expect(cleanedErr).not.toContain("AIzaSyDummyKeyValue1234567890");
    expect(cleanedErr).toContain("[REDACTED");

    expect(validateLocalModelBaseUrl("http://localhost:11434/v1")).toBe("http://localhost:11434/v1");
    expect(() => validateLocalModelBaseUrl("http://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => validateLocalModelBaseUrl("http://metadata.google.internal")).toThrow();
    expect(() => validateLocalModelBaseUrl("file:///etc/passwd")).toThrow();
  });
});

describe("GitHub Manifest Miner & LinkedIn Archive/PDF Parser", () => {
  it("extracts dependencies from package.json, requirements.txt, and Cargo.toml", () => {
    expect(
      extractDependenciesFromManifest(
        "package.json",
        JSON.stringify({ dependencies: { next: "16.0.0", zod: "4.0.0" } })
      )
    ).toEqual(["next", "zod"]);

    expect(
      extractDependenciesFromManifest("requirements.txt", "fastapi>=0.110\npydantic==2.7\n# comment")
    ).toEqual(["fastapi", "pydantic"]);

    expect(
      extractDependenciesFromManifest(
        "Cargo.toml",
        '[package]\nname="x"\n[dependencies]\ntokio = "1"\nserde = "1"'
      )
    ).toEqual(["tokio", "serde"]);
  });

  it("parses LinkedIn official CSV export ZIP deterministically", async () => {
    const zip = new JSZip();
    zip.file(
      "Profile.csv",
      "First Name,Last Name,Headline,Geo Location\nGrace,Hopper,Compiler Pioneer,New York\n"
    );
    zip.file(
      "Positions.csv",
      "Company Name,Title,Description,Location,Started On,Finished On\nEckert-Mauchly,Senior Mathematician,Built the first linker and COBOL compiler.,Philadelphia,1949,1955\n"
    );
    zip.file("Skills.csv", "Name\nCompilers\nCOBOL\n");

    const buf = await zip.generateAsync({ type: "uint8array" });
    const result = await parseLinkedInExportZip(buf);

    expect(result.stats.source).toBe("linkedin-zip");
    expect(result.seed.basics?.name).toBe("Grace Hopper");
    expect(result.seed.work?.[0]?.company).toBe("Eckert-Mauchly");
    expect(result.seed.skills?.[0]?.keywords).toEqual(["Compilers", "COBOL"]);
  });

  it("parses LinkedIn Save-to-PDF text and preserves locked work bullets when merging", () => {
    const sample = `Jane Doe\nStaff Backend Engineer\nAustin, TX\nContact\njane@dev.io\nlinkedin.com/in/janedoe\nTop Skills\nGo\nPostgreSQL\nExperience\nAcme Corp\nStaff Engineer\nJan 2022 - Present\nBuilt distributed rate limiter handling 40k RPS across 6 clusters.`;
    const parsed = heuristicParseLinkedInPdfText(sample);
    expect(parsed.basics?.name).toBe("Jane Doe");
    expect(parsed.basics?.email).toBe("jane@dev.io");
    expect(parsed.work?.length).toBe(1);
    expect(parsed.skills?.[0]?.keywords).toContain("Go");

    const merged = mergeLinkedInSeedIntoResume(DEFAULT_RESUME, parsed);
    const preservedLocked = merged.work.flatMap((w) => w.highlights).filter((h) => h.locked);
    expect(preservedLocked.length).toBeGreaterThanOrEqual(1);
  });
});

describe("Resume Synthesis, Diff Lock Safety & JD Tailoring", () => {
  it("synthesizes, diffs, and tailors deterministically without touching locked entries", async () => {
    const digest = {
      username: "octocat",
      name: "The Octocat",
      bio: "Systems Builder",
      company: "GitHub",
      location: "San Francisco",
      blog: "https://octocat.dev",
      email: null,
      avatarUrl: null,
      followers: 100,
      publicRepos: 5,
      fetchedAt: new Date().toISOString(),
      organizations: [
        { login: "oss-collective", description: "Maintain developer tooling." },
      ],
      repos: [
        {
          name: "turbo-compiler",
          fullName: "octocat/turbo-compiler",
          description: "Sub-millisecond WASM build pipeline",
          url: "https://github.com/octocat/turbo-compiler",
          stars: 340,
          forks: 22,
          language: "Rust",
          topics: ["wasm", "compiler"],
          updatedAt: new Date().toISOString(),
          pushedAt: new Date().toISOString(),
          dependencies: ["tokio", "wasm-bindgen", "clsx", "@dnd-kit/core"],
          recentMergedPrs: ["Add incremental caching"],
          recentCommits: ["Initial commit"],
        },
      ],
    };

    const synth = deterministicSynthesizeFromGitHub(digest);
    expect(synth.projects[0]?.name).toBe("turbo-compiler");
    expect(synth.basics.summary).toBeTruthy();
    expect(synth.leadership.length).toBeGreaterThanOrEqual(1);
    expect(synth.meta.theme).toBe("ats-2026");
    expect(synth.meta.careerStage).toBe("entry");
    expect(synth.meta.showEmptySections).toBe(true);
    expect(JSON.stringify(synth.projects)).not.toContain("Initial commit");

    const cleanStack = normalizeProjectStack("TypeScript", [
      "next",
      "@supabase/supabase-js",
      "groq-sdk",
      "clsx",
      "lucide-react",
      "@dnd-kit/core",
    ], []);
    expect(cleanStack).toContain("Next.js");
    expect(cleanStack).toContain("Supabase");
    expect(cleanStack).toContain("Groq API");
    expect(cleanStack).not.toContain("clsx");
    expect(cleanStack).not.toContain("@dnd-kit/core");

    const categories = buildNormalizedSkillCategories(digest);
    expect(categories.some((c) => c.category === "Programming Languages")).toBe(true);

    const diff = await diffAndProposeUpdates({
      model: null,
      providerLabel: "Deterministic",
      currentResume: DEFAULT_RESUME,
      githubDigest: digest,
    });
    expect(diff.patch.items.length).toBe(1);
    expect(diff.patch.items[0]?.title).toContain("turbo-compiler");

    const tailored = await tailorForJobDescription({
      model: null,
      providerLabel: "Deterministic",
      resume: DEFAULT_RESUME,
      jobDescription: "Looking for TypeScript, Next.js, Rust, WebAssembly, and Docker experience.",
    });
    expect(tailored.analysis.matchScore).toBeGreaterThan(50);
    expect(tailored.analysis.matchedKeywords.length).toBeGreaterThan(0);

    // Claim guard & provenance checks
    expect(synth.projects[0]?.highlights[0]?.needsReview).toBe(true);
    expect(synth.projects[0]?.highlights[0]?.evidence).toContain("octocat/turbo-compiler");

    const hallucinated = {
      ...synth,
      projects: [
        {
          ...synth.projects[0]!,
          highlights: [
            {
              id: "fake-metric",
              text: "Improved compiler throughput by 47% across 50k users.",
              source: "ai" as const,
              locked: false,
            },
          ],
        },
      ],
    };
    const audited = auditGeneratedResumeClaims(hallucinated, digest);
    expect(audited.projects[0]?.highlights[0]?.claimWarning).toContain("47%");
    expect(audited.projects[0]?.highlights[0]?.needsReview).toBe(true);

    // Validate all 5 before/after synthetic personas
    expect(SYNTHETIC_PERSONAS).toHaveLength(5);
    for (const persona of SYNTHETIC_PERSONAS) {
      const parsed = ResumeSchema.parse(persona.resume);
      const tex = exportResumeToLatex(parsed);
      expect(tex).toContain(parsed.basics.name);
      expect(persona.diffLines.length).toBeGreaterThanOrEqual(2);
    }

    // Initial JD-aware synthesis promotes matching lower-star repo over unrelated popular repo
    const multiRepoDigest = {
      ...digest,
      repos: [
        {
          ...digest.repos[0]!,
          name: "css-button-kit",
          fullName: "octocat/css-button-kit",
          description: "Minimal CSS hover animations",
          stars: 950,
          language: "CSS",
          topics: ["css", "ui"],
          dependencies: ["postcss"],
        },
        {
          ...digest.repos[0]!,
          name: "kube-scheduler-sim",
          fullName: "octocat/kube-scheduler-sim",
          description: "Distributed Kubernetes and Go pod scheduler simulator",
          stars: 4,
          language: "Go",
          topics: ["kubernetes", "golang", "docker"],
          dependencies: ["client-go", "prometheus"],
        },
      ],
    };
    const jdSynth = deterministicSynthesizeFromGitHub(
      multiRepoDigest,
      undefined,
      "Seeking Backend Engineer with Go, Kubernetes, and Docker orchestration experience."
    );
    expect(jdSynth.projects[0]?.name).toBe("kube-scheduler-sim");

    // Version history hash & diff tracking
    const h1 = computeResumeHash(DEFAULT_RESUME);
    expect(h1).toHaveLength(7);
    const modifiedResume = {
      ...DEFAULT_RESUME,
      basics: { ...DEFAULT_RESUME.basics, name: "Updated Candidate" },
      meta: { ...DEFAULT_RESUME.meta, theme: "jake-ats" as const },
    };
    const diffs = computeResumeDiff(DEFAULT_RESUME, modifiedResume);
    expect(diffs.some((d) => d.section === "basics" && d.text.includes("Updated Candidate"))).toBe(true);
    expect(diffs.some((d) => d.section === "template" && d.text.includes("jake-ats"))).toBe(true);
  });

  it("compacts resume and GitHub digest payloads to fit tight Groq TPM budgets", () => {
    const bloatedResume = {
      ...DEFAULT_RESUME,
      meta: {
        ...DEFAULT_RESUME.meta,
        customTemplateTypst: "#set page(paper: \"us-letter\")\n" + "x".repeat(4000),
      },
      projects: DEFAULT_RESUME.projects.map((p) => ({
        ...p,
        highlights: p.highlights.map((h) => ({
          ...h,
          evidence: "some-long-evidence-repo/README.md",
          claimWarning: "Verify metric",
          needsReview: true,
        })),
      })),
    };

    const compactRes = compactResumeForPrompt(bloatedResume);
    const serializedRes = JSON.stringify(compactRes);
    expect(serializedRes).not.toContain("customTemplateTypst");
    expect(serializedRes).not.toContain("Verify metric");
    expect(serializedRes).not.toContain("some-long-evidence-repo");
    expect(serializedRes).toContain(DEFAULT_RESUME.basics.name);

    const largeDigest = {
      username: "octocat",
      name: "The Octocat",
      bio: "Systems Builder",
      company: "GitHub",
      location: "San Francisco",
      blog: "https://octocat.dev",
      email: null,
      avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4",
      followers: 100,
      publicRepos: 10,
      fetchedAt: "2026-12-16T00:00:00.000Z",
      organizations: [{ login: "oss", description: "Maintainer" }],
      repos: Array.from({ length: 8 }, (_, idx) => ({
        name: `repo-${idx}`,
        fullName: `octocat/repo-${idx}`,
        description: `Description ${idx}`,
        url: `https://github.com/octocat/repo-${idx}`,
        stars: 100 - idx,
        forks: 5,
        language: "TypeScript",
        topics: ["ai", "typst", "nextjs", "postgres", "docker", "extra"],
        updatedAt: "2026-12-16T00:00:00.000Z",
        pushedAt: "2026-12-16T00:00:00.000Z",
        readmeExcerpt: "R".repeat(3000),
        dependencies: ["next", "react", "zod", "ai", "drizzle-orm"],
        recentMergedPrs: ["PR 1", "PR 2", "PR 3", "PR 4"],
        recentCommits: ["Commit 1", "Commit 2"],
      })),
    };

    const compactDig = compactDigestForPrompt(largeDigest, { maxRepos: 4, maxReadmeChars: 120 });
    const serializedDig = JSON.stringify(compactDig);
    expect(compactDig.repos).toHaveLength(4);
    expect(serializedDig).not.toContain("avatarUrl");
    expect(serializedDig).not.toContain("fetchedAt");
    expect(serializedDig.length).toBeLessThan(3500);
  });
});

describe("Mechanical Sound Synthesizer", () => {
  it("resumes suspended AudioContext and schedules repeated clicks reliably", async () => {
    const started: number[] = [];
    const filterTypes: string[] = [];
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;

    class MockAudioContext {
      state: AudioContextState = "suspended";
      currentTime = 1.0;
      destination = {};
      resume = async () => {
        this.state = "running";
      };
      createOscillator = () => ({
        type: "triangle",
        onended: null as null | (() => void),
        frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: () => {},
        disconnect: () => {},
        start: (t: number) => started.push(t),
        stop: () => {},
      });
      createGain = () => ({
        gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} },
        connect: () => {},
        disconnect: () => {},
      });
      createBiquadFilter = () => {
        const node = {
          type: "lowpass",
          frequency: { setValueAtTime: () => {} },
          Q: { setValueAtTime: () => {} },
          connect: () => {},
          disconnect: () => {},
        };
        Object.defineProperty(node, "type", {
          get: () => "lowpass",
          set: (v: string) => filterTypes.push(v),
        });
        return node;
      };
    }

    (globalThis as { window: unknown }).window = {
      AudioContext: MockAudioContext,
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      addEventListener: () => {},
    };

    try {
      setSoundEnabled(true);
      playTactileClick("press"); // resumes suspended context asynchronously
      await new Promise((r) => setTimeout(r, 15));
      playTactileClick("press");
      playTactileClick("toggle");
      playTactileClick("latch");
      playTactileClick("success");
      // First press (2 oscs) + second press (2 oscs) + toggle + latch + success = 7 scheduled starts
      expect(started.length).toBeGreaterThanOrEqual(7);
      expect(filterTypes.every((t) => t === "lowpass")).toBe(true);

      const countBeforeMute = started.length;
      setSoundEnabled(false);
      playTactileClick("press");
      expect(started.length).toBe(countBeforeMute);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});

describe("Runtime Deployment & Hosted AI Auto-Detection", () => {
  it("resolves canonical base URL across explicit and Vercel/Render/Railway envs", () => {
    expect(resolveBaseUrl({})).toBe("http://localhost:3000");
    expect(
      resolveBaseUrl({
        VERCEL_URL: "preview-123.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL: "resume-maintainer.vercel.app",
      })
    ).toBe("https://resume-maintainer.vercel.app");
    expect(
      resolveBaseUrl({
        NEXT_PUBLIC_BASE_URL: "https://commitcv.dev/",
        VERCEL_PROJECT_PRODUCTION_URL: "resume-maintainer.vercel.app",
      })
    ).toBe("https://commitcv.dev");
  });

  it("auto-detects deployed vs local and hosted default AI availability without leaking keys", () => {
    const localNoKey = getRuntimeStatus({}, "localhost:3000");
    expect(localNoKey.deployed).toBe(false);
    expect(localNoKey.hostedAvailable).toBe(false);
    expect(localNoKey.hostedModel).toBeNull();

    const deployedNoKey = getRuntimeStatus(
      { VERCEL: "1", VERCEL_PROJECT_PRODUCTION_URL: "resume-maintainer.vercel.app" },
      "resume-maintainer.vercel.app"
    );
    expect(deployedNoKey.deployed).toBe(true);
    expect(deployedNoKey.hostedAvailable).toBe(false);

    const deployedWithKey = getRuntimeStatus(
      {
        VERCEL: "1",
        DEFAULT_AI_PROVIDER: "groq",
        DEFAULT_AI_MODEL: "openai/gpt-oss-120b",
        DEFAULT_AI_API_KEY: "gsk_super_secret_should_never_leak",
      },
      "resume-maintainer.vercel.app"
    );
    expect(deployedWithKey.deployed).toBe(true);
    expect(deployedWithKey.hostedAvailable).toBe(true);
    expect(deployedWithKey.hostedProvider).toBe("groq");
    expect(deployedWithKey.hostedModel).toBe("openai/gpt-oss-120b");
    expect(JSON.stringify(deployedWithKey)).not.toContain("gsk_super_secret");
  });
});

describe("Auto-Commit & Private Cloud History Sync", () => {
  it("commits locally when signed out and syncs private non-published snapshots when signed in", async () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    const prevFetch = globalThis.fetch;
    const fetchCalls: Array<{ url: string; method?: string; body?: string }> = [];

    (globalThis as { window: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      dispatchEvent: () => true,
    };

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      fetchCalls.push({
        url,
        method: init?.method,
        body: typeof init?.body === "string" ? init.body : undefined,
      });
      if (url.startsWith("/api/resumes?username=")) {
        return new Response(
          JSON.stringify({
            variants: [
              {
                slug: "studio-draft",
                title: "Studio Working Backup",
                data: {
                  ...DEFAULT_RESUME,
                  basics: { ...DEFAULT_RESUME.basics, name: "Cloud Restored Dev" },
                },
                updatedAt: "2026-12-17T00:00:00.000Z",
              },
              {
                slug: "snap-1234567",
                title: "auto-fit: Auto-fit 1 page (9.8pt)",
                data: {
                  ...DEFAULT_RESUME,
                  basics: { ...DEFAULT_RESUME.basics, name: "Cloud Restored Dev" },
                },
                updatedAt: "2026-12-17T00:00:00.000Z",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch;

    try {
      // 1. Signed out: commits locally without touching network
      const r1 = {
        ...DEFAULT_RESUME,
        basics: { ...DEFAULT_RESUME.basics, name: "Local Engineer" },
      };
      const offlineResult = commitAndSyncResume(r1, {
        trigger: "auto-fit",
        message: "Auto-fit 1 page",
        authenticated: false,
      });
      const offlineSync = await offlineResult.syncPromise;
      expect(offlineSync.synced).toBe(false);
      expect(fetchCalls).toHaveLength(0);
      expect(loadDraftResume().basics.name).toBe("Local Engineer");
      expect(loadResumeHistory()[0]?.trigger).toBe("auto-fit");

      // 2. Signed in: saves private non-published studio-draft and snap-<hash>
      const r2 = {
        ...DEFAULT_RESUME,
        basics: { ...DEFAULT_RESUME.basics, name: "Signed In Engineer" },
      };
      const onlineResult = commitAndSyncResume(r2, {
        trigger: "manual",
        message: "Saved checkpoint",
        authenticated: true,
      });
      const onlineSync = await onlineResult.syncPromise;
      expect(onlineSync.synced).toBe(true);
      expect(fetchCalls).toHaveLength(2);
      const bodies = fetchCalls.map((c) => JSON.parse(c.body || "{}") as { slug: string; isPublished: boolean });
      expect(bodies.some((b) => b.slug === "studio-draft" && b.isPublished === false)).toBe(true);
      expect(bodies.some((b) => b.slug.startsWith("snap-") && b.isPublished === false)).toBe(true);

      // 3. Cloud restore merges snapshots and hydrates empty browser draft
      const restored = await restoreHistoryFromCloud("octocat", { hydrateDraftIfEmpty: true });
      expect(restored.draft?.basics.name).toBe("Cloud Restored Dev");
      expect(restored.snapshotsRestored).toBe(1);
    } finally {
      globalThis.fetch = prevFetch;
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
