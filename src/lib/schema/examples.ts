import type { Resume } from "./resume";

export interface PersonaDiffLine {
  kind: "removed" | "added" | "kept-locked" | "guardrail";
  text: string;
  evidence: string;
}

export interface PersonaBeforeAfterExample {
  id: string;
  personaName: string;
  handle: string;
  archetype: string;
  careerStage: "entry" | "experienced";
  scenarioTitle: string;
  beforeInputTitle: string;
  beforeRawLines: string[];
  diffLines: PersonaDiffLine[];
  trustTakeaway: string;
  resume: Resume;
}

export const SYNTHETIC_PERSONAS: PersonaBeforeAfterExample[] = [
  {
    id: "new-grad-fullstack",
    personaName: "Maya Chen (Synthetic Persona)",
    handle: "maya-chen-dev",
    archetype: "CS New Grad · Full-Stack",
    careerStage: "entry",
    scenarioTitle: "Commit noise + manifests -> structured 1-page draft with untouched GPA",
    beforeInputTitle: "Raw GitHub commits + package.json + LinkedIn PDF",
    beforeRawLines: [
      'commits: "fix auth cookie bug", "wip stripe webhook", "update dashboard css"',
      'package.json: next@15, prisma, stripe, clsx, lucide-react, @tanstack/react-table',
      'LinkedIn PDF: B.S. Computer Science, UC Davis (GPA 3.84) · SWE Intern (Summer 2025)',
    ],
    diffLines: [
      {
        kind: "removed",
        text: "Stripped helper/UI deps (clsx, lucide-react) & raw WIP commit strings",
        evidence: "normalizeProjectStack filter",
      },
      {
        kind: "kept-locked",
        text: "Locked LinkedIn internship metrics & 3.84 GPA preserved verbatim",
        evidence: "locked: true · LinkedIn PDF",
      },
      {
        kind: "added",
        text: "Architected multi-tenant billing portal using Next.js, Prisma, and Stripe webhooks with idempotent event handling.",
        evidence: "repo: maya-chen-dev/invoiceflow · 28★ · package.json · NEEDS REVIEW",
      },
    ],
    trustTakeaway:
      "CommitCV drafts scope & architecture from real dependencies while prompting the student to fill in any real traffic numbers themselves.",
    resume: {
      meta: {
        theme: "ats-2026",
        careerStage: "entry",
        targetPageCount: 1,
        showEmptySections: true,
        lastSyncedAt: "2026-12-10T18:00:00.000Z",
        lockedFieldIds: ["maya-wh-1"],
      },
      basics: {
        name: "Maya Chen",
        label: "Full-Stack Software Engineer",
        email: "maya.chen@example.dev",
        phone: "(530) 555-0148",
        location: "Davis, CA",
        url: "https://mayachen.dev",
        github: "maya-chen-dev",
        linkedin: "maya-chen-dev",
        summary:
          "Computer Science graduate building full-stack TypeScript web applications and transactional Postgres systems with Next.js, Prisma, and Stripe.",
      },
      education: [
        {
          id: "maya-edu-1",
          institution: "University of California, Davis",
          area: "Computer Science",
          studyType: "B.S.",
          startDate: "Sep 2022",
          endDate: "Jun 2026",
          gpa: "3.84",
        },
      ],
      work: [
        {
          id: "maya-work-1",
          company: "Northstar Logistics",
          position: "Software Engineering Intern",
          location: "Sacramento, CA",
          startDate: "Jun 2025",
          endDate: "Sep 2025",
          highlights: [
            {
              id: "maya-wh-1",
              text: "Built React shipment-tracking dashboard and PostgreSQL query indexes, cutting dispatcher lookup time by 42% across 14 regional hubs.",
              source: "linkedin",
              locked: true,
              evidence: "LinkedIn Save-to-PDF · Human locked",
              needsReview: false,
            },
          ],
        },
      ],
      projects: [
        {
          id: "maya-proj-1",
          name: "InvoiceFlow",
          subtitle: "Multi-Tenant Stripe Billing Starter",
          repoFullName: "maya-chen-dev/invoiceflow",
          url: "https://github.com/maya-chen-dev/invoiceflow",
          techStack: ["Next.js", "TypeScript", "Prisma", "PostgreSQL", "Stripe"],
          metrics: { stars: 28, forks: 4, language: "TypeScript" },
          visible: true,
          highlights: [
            {
              id: "maya-ph-1",
              text: "Architected multi-tenant billing portal using Next.js, Prisma, and Stripe webhooks with idempotent event handling and role-based tenant isolation.",
              source: "github",
              locked: false,
              evidence: "repo: maya-chen-dev/invoiceflow · 28★ · package.json",
              needsReview: true,
            },
          ],
        },
        {
          id: "maya-proj-2",
          name: "CampusTransit API",
          subtitle: "GTFS-RT Bus Arrival Tracker",
          repoFullName: "maya-chen-dev/campus-transit",
          url: "https://github.com/maya-chen-dev/campus-transit",
          techStack: ["Python", "FastAPI", "Redis", "Docker"],
          metrics: { stars: 19, forks: 3, language: "Python" },
          visible: true,
          highlights: [
            {
              id: "maya-ph-2",
              text: "Implemented asynchronous FastAPI poller with Redis TTL caching to serve live GTFS-RT transit vehicle positions over REST endpoints.",
              source: "github",
              locked: false,
              evidence: "repo: maya-chen-dev/campus-transit · 19★ · requirements.txt",
              needsReview: true,
            },
          ],
        },
      ],
      leadership: [],
      skills: [
        {
          id: "maya-sk-1",
          category: "Programming Languages",
          keywords: ["TypeScript", "JavaScript", "Python", "SQL"],
        },
        {
          id: "maya-sk-2",
          category: "Frameworks & Databases",
          keywords: ["Next.js", "React", "FastAPI", "Prisma", "PostgreSQL", "Redis", "Docker"],
        },
      ],
      achievements: [],
    },
  },
  {
    id: "backend-release-sync",
    personaName: "Arjun Kulkarni (Synthetic Persona)",
    handle: "arjun-k-sys",
    archetype: "Backend / Distributed Systems · Weekly Auto-PR",
    careerStage: "experienced",
    scenarioTitle: "Weekly Action adds new v2.4.0 release while preserving locked SLOs",
    beforeInputTitle: "Old resume.json (2025) + GitHub release v2.4.0 webhook",
    beforeRawLines: [
      "Existing locked work bullet: Reduced checkout API p99 latency from 410ms to 95ms",
      "New GitHub signal: arjun-k-sys/raft-kv release v2.4.0 + merged PR 'Add gRPC snapshot streaming'",
      "go.mod dependencies: google.golang.org/grpc, prometheus/client_golang",
    ],
    diffLines: [
      {
        kind: "kept-locked",
        text: "Preserved 2 locked production work highlights verbatim (0 overwrites)",
        evidence: "locked: true guard in diffAndProposeUpdates",
      },
      {
        kind: "added",
        text: "Added snapshot streaming and Prometheus telemetry instrumentation in Raft-KV v2.4.0 using Go and gRPC.",
        evidence: "repo: arjun-k-sys/raft-kv · v2.4.0 · go.mod",
      },
      {
        kind: "added",
        text: "Added gRPC and Prometheus to Cloud & Infrastructure skills category.",
        evidence: "go.mod manifest diff",
      },
    ],
    trustTakeaway:
      "Demonstrates human-in-the-loop CI/CD: new releases propose reviewable PR diffs without touching carefully verified job-search metrics.",
    resume: {
      meta: {
        theme: "ats-2026",
        careerStage: "experienced",
        targetPageCount: 1,
        showEmptySections: false,
        lastSyncedAt: "2026-12-12T06:00:00.000Z",
        lockedFieldIds: ["arj-wh-1", "arj-wh-2"],
      },
      basics: {
        name: "Arjun Kulkarni",
        label: "Senior Backend Engineer",
        email: "arjun.k@example.dev",
        phone: "+91 98200 11223",
        location: "Bengaluru, India",
        url: "https://arjunkulkarni.dev",
        github: "arjun-k-sys",
        linkedin: "arjun-kulkarni-sys",
        summary:
          "Backend systems engineer with 4+ years building fault-tolerant Go microservices, event pipelines, and low-latency storage engines.",
      },
      work: [
        {
          id: "arj-work-1",
          company: "FinScale Payments",
          position: "Software Engineer II",
          location: "Bengaluru, India",
          startDate: "Jul 2023",
          endDate: "Present",
          highlights: [
            {
              id: "arj-wh-1",
              text: "Re-architected idempotent ledger settlement workers in Go and Kafka, processing 18M daily transactions with zero double-charges.",
              source: "manual",
              locked: true,
              evidence: "Human locked · verified metric",
              needsReview: false,
            },
            {
              id: "arj-wh-2",
              text: "Reduced checkout authorization p99 latency from 410ms to 95ms via Redis pipelining and PostgreSQL partial indexes.",
              source: "manual",
              locked: true,
              evidence: "Human locked · verified metric",
              needsReview: false,
            },
          ],
        },
        {
          id: "arj-work-2",
          company: "CloudRoute Systems",
          position: "Backend Engineer",
          location: "Pune, India",
          startDate: "Aug 2021",
          endDate: "Jun 2023",
          highlights: [
            {
              id: "arj-wh-3",
              text: "Maintained high-availability webhook ingestion services in Go and Docker behind Envoy rate limiters.",
              source: "linkedin",
              locked: false,
              evidence: "LinkedIn archive",
              needsReview: false,
            },
          ],
        },
      ],
      projects: [
        {
          id: "arj-proj-1",
          name: "Raft-KV",
          subtitle: "Consensus Key-Value Store (v2.4.0)",
          repoFullName: "arjun-k-sys/raft-kv",
          url: "https://github.com/arjun-k-sys/raft-kv",
          techStack: ["Go", "gRPC", "Prometheus", "Docker"],
          metrics: { stars: 164, forks: 19, language: "Go" },
          visible: true,
          highlights: [
            {
              id: "arj-ph-1",
              text: "Engineered distributed key-value store implementing Raft leader election, WAL persistence, and gRPC snapshot streaming in v2.4.0.",
              source: "github",
              locked: false,
              evidence: "repo: arjun-k-sys/raft-kv · 164★ · v2.4.0",
              needsReview: true,
            },
          ],
        },
      ],
      education: [
        {
          id: "arj-edu-1",
          institution: "NIT Surathkal",
          area: "Information Technology",
          studyType: "B.Tech",
          startDate: "Jul 2017",
          endDate: "May 2021",
        },
      ],
      leadership: [],
      skills: [
        {
          id: "arj-sk-1",
          category: "Languages & Systems",
          keywords: ["Go", "Rust", "SQL", "gRPC", "Kafka", "Redis", "PostgreSQL", "Prometheus", "Docker"],
        },
      ],
      achievements: [],
    },
  },
  {
    id: "ml-claim-guard",
    personaName: "Elena Novak (Synthetic Persona)",
    handle: "elena-ml-oss",
    archetype: "ML Systems · Hallucinated Metric Guardrail",
    careerStage: "entry",
    scenarioTitle: "Claim Guard catches LLM-invented percentage & flags ungrounded bullets",
    beforeInputTitle: "Raw README.md + pyproject.toml (no benchmark % published in repo)",
    beforeRawLines: [
      "pyproject.toml: torch, fastapi, sentence-transformers, qdrant-client",
      "README.md excerpt: Hybrid BM25 + dense vector reranker for local codebases (340 stars)",
      "Generic LLM guess before guard: 'Improved retrieval accuracy by 35% for 10k users'",
    ],
    diffLines: [
      {
        kind: "guardrail",
        text: "Rejected/flagged hallucinated '35%' and '10k users' — absent from README & GitHub digest",
        evidence: "auditGeneratedResumeClaims check",
      },
      {
        kind: "added",
        text: "Built hybrid BM25 + dense vector code-retrieval pipeline using PyTorch, Sentence-Transformers, and Qdrant across FastAPI endpoints (340★).",
        evidence: "repo: elena-ml-oss/hybrid-rag · 340★ · pyproject.toml · NEEDS REVIEW",
      },
    ],
    trustTakeaway:
      "GitHub repos rarely contain production user counts. CommitCV prevents silent metric fabrication and marks drafted impact claims for human verification.",
    resume: {
      meta: {
        theme: "ats-2026",
        careerStage: "entry",
        targetPageCount: 1,
        showEmptySections: true,
        lastSyncedAt: "2026-12-11T12:00:00.000Z",
        lockedFieldIds: [],
      },
      basics: {
        name: "Elena Novak",
        label: "Applied Machine Learning Engineer",
        email: "elena.novak@example.dev",
        phone: "+49 30 5550 8421",
        location: "Berlin, Germany",
        url: "https://elenanovak.ai",
        github: "elena-ml-oss",
        linkedin: "elena-novak-ml",
        summary:
          "Machine Learning engineer focused on neural information retrieval, PyTorch inference tooling, and reproducible RAG evaluation harnesses.",
      },
      education: [
        {
          id: "el-edu-1",
          institution: "Technical University of Munich",
          area: "Data Engineering and Analytics",
          studyType: "M.Sc.",
          startDate: "Oct 2024",
          endDate: "Sep 2026",
          gpa: "1.3 / 1.0",
        },
      ],
      work: [
        {
          id: "el-work-1",
          company: "Helmholtz AI Lab",
          position: "Graduate Research Assistant",
          location: "Munich, Germany",
          startDate: "Nov 2024",
          endDate: "Present",
          highlights: [
            {
              id: "el-wh-1",
              text: "Built reproducible evaluation benchmarks for domain-specific embedding models using PyTorch and Weights & Biases.",
              source: "linkedin",
              locked: true,
              evidence: "LinkedIn Save-to-PDF · Human locked",
              needsReview: false,
            },
          ],
        },
      ],
      projects: [
        {
          id: "el-proj-1",
          name: "Hybrid-RAG",
          subtitle: "BM25 + Dense Vector Code Reranker",
          repoFullName: "elena-ml-oss/hybrid-rag",
          url: "https://github.com/elena-ml-oss/hybrid-rag",
          techStack: ["Python", "PyTorch", "FastAPI", "Qdrant", "Docker"],
          metrics: { stars: 340, forks: 41, language: "Python" },
          visible: true,
          highlights: [
            {
              id: "el-ph-1",
              text: "Engineered hybrid BM25 and dense vector reranking API using PyTorch, Sentence-Transformers, Qdrant, and FastAPI, earning 340 GitHub stars.",
              source: "github",
              locked: false,
              evidence: "repo: elena-ml-oss/hybrid-rag · 340★ · pyproject.toml",
              needsReview: true,
            },
            {
              id: "el-ph-2",
              text: "Cut query evaluation latency to 35% faster across 10k benchmark queries via quantized ONNX embeddings.",
              source: "ai",
              locked: false,
              evidence: "AI draft example showing Claim Guard catch",
              needsReview: true,
              claimWarning:
                "Unverified metric (35%, 10k) not found in GitHub/LinkedIn source — replace with real numbers before applying.",
            },
          ],
        },
      ],
      leadership: [],
      skills: [
        {
          id: "el-sk-1",
          category: "AI & Machine Learning",
          keywords: ["PyTorch", "Transformers", "Qdrant", "ONNX", "FastAPI", "Python", "Docker"],
        },
      ],
      achievements: [],
    },
  },
  {
    id: "devops-cli-maintainer",
    personaName: "Devon Brooks (Synthetic Persona)",
    handle: "devon-ops-cli",
    archetype: "DevOps & Rust CLI Author",
    careerStage: "experienced",
    scenarioTitle: "Multi-repo CLI manifests merged into structured skills + clean LaTeX/DOCX/PDF export",
    beforeInputTitle: "3 fragmented Rust & Terraform repos + messy uncategorized skills list",
    beforeRawLines: [
      "Cargo.toml: clap, tokio, serde, reqwest, tracing",
      "terraform/*.tf + .github/workflows/release.yml",
      "Legacy CV dump: 'CICD, rust, docker, github, terraform, linux, prometheus, json'",
    ],
    diffLines: [
      {
        kind: "removed",
        text: "Eliminated flat comma-soup skills line & duplicate crate helpers",
        evidence: "buildNormalizedSkillCategories",
      },
      {
        kind: "added",
        text: "Developed static-binary log-tailer CLI in Rust with Tokio async streams, multi-target GitHub Release binaries, and structured JSON output.",
        evidence: "repo: devon-ops-cli/logbeam · 92★ · Cargo.toml",
      },
      {
        kind: "added",
        text: "Organized skills into Systems Languages vs. Infrastructure & Automation.",
        evidence: "Deterministic skill normalizer",
      },
    ],
    trustTakeaway:
      "Separates raw engineering crates from recruiter-readable technical categories while keeping CLI metrics honest and human-editable.",
    resume: {
      meta: {
        theme: "ats-2026",
        careerStage: "experienced",
        targetPageCount: 1,
        showEmptySections: false,
        lastSyncedAt: "2026-12-09T15:00:00.000Z",
        lockedFieldIds: ["dev-wh-1"],
      },
      basics: {
        name: "Devon Brooks",
        label: "Infrastructure & Release Engineer",
        email: "devon.brooks@example.dev",
        phone: "(206) 555-0194",
        location: "Seattle, WA",
        url: "https://devonbrooks.io",
        github: "devon-ops-cli",
        linkedin: "devon-brooks-ops",
        summary:
          "Infrastructure engineer building Rust developer CLIs, zero-downtime Kubernetes deployment pipelines, and reproducible container toolchains.",
      },
      work: [
        {
          id: "dev-work-1",
          company: "Cascade Cloud Corp",
          position: "Site Reliability Engineer",
          location: "Seattle, WA",
          startDate: "Mar 2022",
          endDate: "Present",
          highlights: [
            {
              id: "dev-wh-1",
              text: "Automated multi-region Terraform and Kubernetes canary rollouts across 24 production services, reducing release rollbacks.",
              source: "manual",
              locked: true,
              evidence: "Human locked",
              needsReview: false,
            },
          ],
        },
        {
          id: "dev-work-2",
          company: "HarborHost Networks",
          position: "Build & Release Engineer",
          location: "Portland, OR",
          startDate: "Jun 2020",
          endDate: "Feb 2022",
          highlights: [
            {
              id: "dev-wh-2",
              text: "Migrated CI build farm to containerized GitHub Actions runners with remote build caching.",
              source: "linkedin",
              locked: false,
              evidence: "LinkedIn Data Archive",
              needsReview: false,
            },
          ],
        },
      ],
      projects: [
        {
          id: "dev-proj-1",
          name: "LogBeam CLI",
          subtitle: "Async Structured Kubernetes Log Tailer",
          repoFullName: "devon-ops-cli/logbeam",
          url: "https://github.com/devon-ops-cli/logbeam",
          techStack: ["Rust", "Tokio", "Kubernetes", "GitHub Actions"],
          metrics: { stars: 92, forks: 11, language: "Rust" },
          visible: true,
          highlights: [
            {
              id: "dev-ph-1",
              text: "Developed static-binary log-tailer CLI in Rust with Tokio async streams, JSON filtering, and automated multi-arch GitHub Release artifacts.",
              source: "github",
              locked: false,
              evidence: "repo: devon-ops-cli/logbeam · 92★ · Cargo.toml",
              needsReview: true,
            },
          ],
        },
      ],
      education: [
        {
          id: "dev-edu-1",
          institution: "University of Washington",
          area: "Computer Engineering",
          studyType: "B.S.",
          startDate: "Sep 2016",
          endDate: "Jun 2020",
        },
      ],
      leadership: [],
      skills: [
        {
          id: "dev-sk-1",
          category: "Languages",
          keywords: ["Rust", "Go", "Python", "Bash", "SQL"],
        },
        {
          id: "dev-sk-2",
          category: "Infrastructure & DevOps",
          keywords: ["Kubernetes", "Terraform", "Docker", "GitHub Actions", "Linux", "Prometheus"],
        },
      ],
      achievements: [],
    },
  },
  {
    id: "career-switcher-bridge",
    personaName: "Samir Patel (Synthetic Persona)",
    handle: "samir-patel-dev",
    archetype: "Career Switcher · LinkedIn CSV + GitHub",
    careerStage: "entry",
    scenarioTitle: "Non-tech operations background preserved cleanly below verified code projects",
    beforeInputTitle: "LinkedIn Data Archive .zip + 2 recent self-taught GitHub projects",
    beforeRawLines: [
      "Positions.csv: Shift Supervisor @ Metro Supply Co (2020–2024)",
      "GitHub repos: expense-ledger (TypeScript/PostgreSQL) & quiz-engine (React/Supabase)",
      "Risk with naive LLM: Inventing fake 'Software Engineer' job title at Metro Supply",
    ],
    diffLines: [
      {
        kind: "guardrail",
        text: "Enforced strict seed fidelity: kept exact 'Shift Supervisor' title (no hallucinated tech seniority)",
        evidence: "Positions.csv exact-match rule",
      },
      {
        kind: "added",
        text: "Entry careerStage places technical projects above non-engineering work history for clean recruiter scan.",
        evidence: "careerStage: entry template ordering",
      },
      {
        kind: "added",
        text: "Built double-entry personal ledger web app with TypeScript, PostgreSQL row-level security, and CSV bank import.",
        evidence: "repo: samir-patel-dev/expense-ledger · package.json · NEEDS REVIEW",
      },
    ],
    trustTakeaway:
      "Career switchers can lead with real public repositories while keeping prior non-tech employment dates 100% truthful.",
    resume: {
      meta: {
        theme: "ats-2026",
        careerStage: "entry",
        targetPageCount: 1,
        showEmptySections: true,
        lastSyncedAt: "2026-12-13T10:00:00.000Z",
        lockedFieldIds: ["sam-wh-1"],
      },
      basics: {
        name: "Samir Patel",
        label: "Junior Software Developer",
        email: "samir.patel@example.dev",
        phone: "(312) 555-0177",
        location: "Chicago, IL",
        url: "https://samirpatel.dev",
        github: "samir-patel-dev",
        linkedin: "samir-patel-chi",
        summary:
          "Software developer transitioning from 4 years in logistics operations, specializing in TypeScript, PostgreSQL schemas, and full-stack Next.js applications.",
      },
      education: [
        {
          id: "sam-edu-1",
          institution: "DePaul University",
          area: "Information Systems",
          studyType: "B.S.",
          startDate: "Sep 2016",
          endDate: "Jun 2020",
        },
      ],
      projects: [
        {
          id: "sam-proj-1",
          name: "ExpenseLedger",
          subtitle: "Double-Entry Household Finance App",
          repoFullName: "samir-patel-dev/expense-ledger",
          url: "https://github.com/samir-patel-dev/expense-ledger",
          techStack: ["TypeScript", "Next.js", "PostgreSQL", "Tailwind CSS"],
          metrics: { stars: 14, forks: 2, language: "TypeScript" },
          visible: true,
          highlights: [
            {
              id: "sam-ph-1",
              text: "Built double-entry personal ledger web app with TypeScript, PostgreSQL row-level security policies, and bank CSV import validation.",
              source: "github",
              locked: false,
              evidence: "repo: samir-patel-dev/expense-ledger · 14★ · package.json",
              needsReview: true,
            },
          ],
        },
        {
          id: "sam-proj-2",
          name: "ShiftPlanner",
          subtitle: "Open-Source Crew Roster Scheduler",
          repoFullName: "samir-patel-dev/shift-planner",
          url: "https://github.com/samir-patel-dev/shift-planner",
          techStack: ["React", "Supabase", "TypeScript"],
          metrics: { stars: 9, forks: 1, language: "TypeScript" },
          visible: true,
          highlights: [
            {
              id: "sam-ph-2",
              text: "Created shift-conflict detector and printable weekly crew roster generator grounded in 4 years of real warehouse scheduling workflows.",
              source: "github",
              locked: false,
              evidence: "repo: samir-patel-dev/shift-planner · 9★ · README.md",
              needsReview: true,
            },
          ],
        },
      ],
      work: [
        {
          id: "sam-work-1",
          company: "Metro Supply Co.",
          position: "Operations Shift Supervisor",
          location: "Chicago, IL",
          startDate: "Aug 2020",
          endDate: "Oct 2024",
          highlights: [
            {
              id: "sam-wh-1",
              text: "Supervised 18 warehouse associates across daily inventory audits, dispatch scheduling, and KPI exception tracking.",
              source: "linkedin",
              locked: true,
              evidence: "Positions.csv · Human locked",
              needsReview: false,
            },
          ],
        },
      ],
      leadership: [],
      skills: [
        {
          id: "sam-sk-1",
          category: "Programming Languages & Databases",
          keywords: ["TypeScript", "JavaScript", "SQL", "PostgreSQL", "HTML/CSS"],
        },
        {
          id: "sam-sk-2",
          category: "Frameworks & Tools",
          keywords: ["Next.js", "React", "Supabase", "Tailwind CSS", "Git", "GitHub Actions"],
        },
      ],
      achievements: [],
    },
  },
];
