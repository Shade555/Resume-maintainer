import type { Resume } from "./resume";

export const DEFAULT_RESUME: Resume = {
  meta: {
    theme: "ats-2026",
    careerStage: "entry",
    targetPageCount: 1,
    showEmptySections: true,
    lastSyncedAt: new Date().toISOString(),
    lockedFieldIds: [],
  },
  basics: {
    name: "Ada Lovelace",
    label: "Staff Systems & Full-Stack Engineer",
    email: "ada@analytical.dev",
    phone: "+1 (415) 555-0192",
    location: "San Francisco, CA",
    url: "https://analytical.dev",
    github: "ada-lovelace",
    linkedin: "ada-lovelace",
    summary:
      "Systems and full-stack software engineer building distributed build infrastructure, streaming data pipelines, and developer tools in TypeScript, Rust, Go, and PostgreSQL.",
  },
  education: [
    {
      id: "edu-1",
      institution: "University of California, Berkeley",
      area: "Computer Science & Engineering",
      studyType: "B.S.",
      startDate: "Aug 2018",
      endDate: "May 2022",
      gpa: "3.92/4.0",
      courses: ["Operating Systems", "Distributed Systems", "Compilers"],
    },
  ],
  work: [
    {
      id: "work-1",
      company: "CloudForge Systems",
      position: "Senior Software Engineer",
      location: "San Francisco, CA",
      startDate: "Jun 2023",
      endDate: "Present",
      highlights: [
        {
          id: "wh-1",
          text: "Architected an incremental build-cache proxy in Rust and TypeScript, reducing CI pipeline latency by 58% across 140+ internal repositories.",
          source: "linkedin",
          locked: true,
        },
        {
          id: "wh-2",
          text: "Designed multi-region PostgreSQL read-replica routing with sub-15ms p99 failover, supporting 18k requests/sec under peak deployment traffic.",
          source: "manual",
          locked: false,
        },
      ],
    },
    {
      id: "work-2",
      company: "TelemetryLabs",
      position: "Software Engineer",
      location: "Seattle, WA",
      startDate: "Jul 2022",
      endDate: "May 2023",
      highlights: [
        {
          id: "wh-3",
          text: "Built streaming OpenTelemetry log ingestion workers in Go and Kafka, cutting storage footprint by 41% via columnar batch compression.",
          source: "linkedin",
          locked: false,
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-1",
      name: "CommitCV",
      subtitle: "Automated CI/CD Resume Compiler & GitHub Sync Engine",
      repoFullName: "ada-lovelace/commitcv",
      url: "https://github.com/Shade555/Resume-maintainer",
      techStack: ["TypeScript", "Next.js", "Typst WASM", "Zod", "GitHub Actions"],
      metrics: { stars: 420, forks: 38, language: "TypeScript" },
      visible: true,
      highlights: [
        {
          id: "ph-1",
          text: "Engineered deterministic resume compiler using Typst WASM and Zod schemas, achieving <80ms browser PDF renders.",
          source: "github",
          locked: false,
        },
        {
          id: "ph-2",
          text: "Automated weekly GitHub release and PR ingestion via standalone GitHub Action opening Pull Requests with PNG diffs.",
          source: "github",
          locked: false,
        },
      ],
    },
    {
      id: "proj-2",
      name: "EdgeKV",
      subtitle: "Raft-Backed Embedded Key-Value Engine",
      repoFullName: "ada-lovelace/edgekv",
      url: "https://github.com/ada-lovelace/edgekv",
      techStack: ["Rust", "WebAssembly", "Raft", "Docker"],
      metrics: { stars: 195, forks: 14, language: "Rust" },
      visible: true,
      highlights: [
        {
          id: "ph-3",
          text: "Implemented a lightweight Raft-backed key-value store compiled to WASI with deterministic snapshot recovery and zero-allocation wire framing.",
          source: "github",
          locked: false,
        },
      ],
    },
  ],
  leadership: [
    {
      id: "lead-1",
      role: "Open Source Maintainer",
      organization: "Typst & Compiler Tooling Collective",
      startDate: "Jan 2024",
      endDate: "Present",
      description:
        "Maintain automated WASM build recipes and triage community pull requests for compiler tooling.",
    },
  ],
  skills: [
    {
      id: "skill-1",
      category: "Programming Languages",
      keywords: ["TypeScript", "Rust", "Go", "Python", "SQL"],
    },
    {
      id: "skill-2",
      category: "Frameworks & Libraries",
      keywords: ["Next.js", "React", "Node.js", "Typst", "Tailwind CSS"],
    },
    {
      id: "skill-3",
      category: "Databases & Infrastructure",
      keywords: ["PostgreSQL", "Redis", "Docker", "Kubernetes", "GitHub Actions", "Kafka"],
    },
  ],
  achievements: [
    {
      id: "ach-1",
      title: "1st Place, Systems & DevTools Track — HackMIT",
      issuer: "MIT",
      date: "Oct 2021",
    },
    {
      id: "ach-2",
      title: "CNCF Certified Kubernetes Application Developer (CKAD)",
      issuer: "Cloud Native Computing Foundation",
      date: "Aug 2023",
    },
  ],
};
