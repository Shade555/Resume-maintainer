# CommitCV

> **CI/CD for your resume.** Turn real GitHub commits, manifests, and compliant LinkedIn exports into a **reviewable diff**, provenance-tracked `resume.json`, and a parse-safe 1-page PDF via Typst WebAssembly + automated Pull Requests.

[![Live Demo](https://img.shields.io/badge/Live_Demo-resume--maintainer.vercel.app-10b981?style=flat&logo=vercel)](https://resume-maintainer.vercel.app)
[![Default Hosted LLM](https://img.shields.io/endpoint?url=https%3A%2F%2Fresume-maintainer.vercel.app%2Fapi%2Fai%2Fstatus%3Fformat%3Dshields)](https://resume-maintainer.vercel.app/settings)
[![CI](https://github.com/Shade555/Resume-maintainer/actions/workflows/ci.yml/badge.svg)](https://github.com/Shade555/Resume-maintainer/actions/workflows/ci.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Renderer: Typst WASM](https://img.shields.io/badge/Renderer-Typst_WASM_%3C100ms-f59e0b.svg)](#4-sub-100ms-typst-wasm-compiler-auto-1-page-fit--deterministic-tex-exporter)
[![AI Modes](https://img.shields.io/badge/AI-Hosted%20%7C%20BYOK%20%7C%20Ollama-10b981.svg)](#2-3-mode-ai-provider-architecture)

> **Live App:** [`resume-maintainer.vercel.app`](https://resume-maintainer.vercel.app) — run the zero-login Instant Demo with any GitHub username right in your browser (uses deterministic GitHub synthesis out of the box, or paste your own Groq/Gemini/OpenAI/Claude key in [`/settings`](https://resume-maintainer.vercel.app/settings)).

### Walkthrough Video

[![CommitCV Walkthrough Video](https://github.com/Shade555/Resume-maintainer/releases/download/v1.0.0/demo-thumbnail.png)](https://github.com/Shade555/Resume-maintainer/releases/download/v1.0.0/commitcv-pitch.mp4)

**[▶ Watch the 80s Narrated Video Walkthrough (MP4)](https://github.com/Shade555/Resume-maintainer/releases/download/v1.0.0/commitcv-pitch.mp4)** · **[Release Assets (`v1.0.0`)](https://github.com/Shade555/Resume-maintainer/releases/tag/v1.0.0)**

---

## Why CommitCV Exists (vs. Copy-Pasting Into ChatGPT)

Letting an LLM generate raw `.tex` files breaks constantly in production (unescaped `&`, `%`, `_`, `$`, hallucinated packages, multi-GB TeX Live Docker images, and silent spills onto Page 2). CommitCV separates **Content (AI + GitHub signals)** from **Layout (Deterministic Typst WASM)**:

| Dimension | Copy-Paste into ChatGPT (Raw LaTeX) | CommitCV (`resume.json` → Typst WASM) |
| :--- | :--- | :--- |
| **Freshness** | Goes stale immediately after job search | GitHub Action watches releases & PRs and opens reviewable Auto-PRs |
| **Code Proof** | Only what you remember to paste | Mines `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, READMEs, releases & merged PRs |
| **Compile Speed & Size** | 2–10s server TeX Live (multi-GB image) | `<100ms` client-side Typst WebAssembly (or `<50MB` Typst CLI in Docker) |
| **Escaping & Layout Safety** | Frequent TeX syntax & overflow bugs | Strict Zod JSON schema + deterministic `.typ` templates + Auto-1-Page Fit |
| **Parse Compatibility** | Unverified visual guess | Built-in **X-Ray Compatibility Checks** audit the compiled PDF text stream via `pdfjs-dist` |
| **Claim Trustworthiness** | Unattributed LLM rewrites | Per-bullet provenance (`GITHUB`/`AI DRAFT`/`LINKEDIN`/`HUMAN`), metric guardrail & lock latches |
| **LaTeX Purists** | Manual `.tex` fixes | 1-click deterministic Overleaf-ready `.tex` exporter with full character escaping |

---

## Quickstart & Deployment

### Option 1: Local Development (Zero DB / Zero API Key Required)
```bash
git clone https://github.com/Shade555/Resume-maintainer.git
cd Resume-maintainer
npm install
npm run dev
```
Open `http://localhost:3000`:
- Run the **Zero-Login Instant Demo** on `/` with any GitHub username (`@karpathy`, `@rauchg`, `@gaearon`, `@torvalds`, or your own).
- If `DEFAULT_AI_API_KEY` and `DATABASE_URL` are omitted, CommitCV uses its deterministic GitHub synthesis engine and local `.data/store.json` storage out of the box.

### Option 2: 1-Click Cloud Deploy (Vercel + Neon Postgres)
1. Push or import this repository into **Vercel** (live reference deployment: [`resume-maintainer.vercel.app`](https://resume-maintainer.vercel.app)).
2. Attach a **Neon Postgres** database (via `neon init` + `neon.ts` or Vercel dashboard) and set `DATABASE_URL` — tables (`users`, `resumes`, and `resumes_username_slug_idx`) auto-bootstrap on startup.
3. Configure environment variables from [`.env.example`](./.env.example):
   - `NEXT_PUBLIC_BASE_URL` — Your deployed URL (optional on Vercel/Render/Railway; [`resolveBaseUrl`](src/lib/env/runtime.ts) auto-detects platform URLs)
   - `GITHUB_TOKEN` — Recommended server-side GitHub PAT to raise unauthenticated `/try` mining rate limits from 60 req/hr to 5,000 req/hr
   - `GITHUB_CLIENT_ID` + `GITHUB_CLIENT_SECRET` — GitHub OAuth app credentials (Callback URL: `<NEXT_PUBLIC_BASE_URL>/api/auth/callback`)
   - `SESSION_SECRET` & `ENCRYPTION_SECRET` — Random 32+ char hex secrets for signed cookies & AES-256-GCM key storage
   - `DEFAULT_AI_PROVIDER` + `DEFAULT_AI_MODEL` + `DEFAULT_AI_API_KEY` — Optional hosted default LLM for visitors (when unset, `/api/ai/status` reports `Not available yet` cleanly and falls back to Deterministic / BYOK)
4. Build command: `npm run build` (automatically copies Typst WASM + PDF.js worker assets into `public/`).

### Option 3: 1-Command Docker Self-Host (+ Optional Local Ollama)
```bash
cp .env.example .env
# Standard self-host (Next.js + Typst CLI + PostgreSQL)
docker compose up --build

# Or include a 100% private local Ollama container:
docker compose --profile ollama up --build
```

---

## Implemented System Architecture (Documented Modules)

Each subsystem below is implemented and wired end-to-end in this repository.

### 1. Canonical Resume Data Model & Bullet Lock Provenance
- **Files:** `src/lib/schema/resume.ts`, `src/lib/schema/default-resume.ts`
- **Details:**
  - Strict Zod schemas extending JSON Resume with per-bullet provenance (`source: "github" | "linkedin" | "manual" | "ai"`) and a `locked: boolean` latch.
  - Typed `meta` configuration (`theme`: `"ats-2026" | "classic-academic" | "jake-ats" | "minimal-mono" | "compact-tech" | "custom"`, `careerStage`: `"entry" | "experienced"`, `targetPageCount`, `lastSyncedAt`, `lockedFieldIds`, and `layoutOverrides`).
  - Typed `ResumePatch` and `TailorAnalysis` schemas so AI agents only output structured diffs and branch recommendations—never raw layout code.
  - **Lock Protection:** Both `diffAndProposeUpdates` and `trimBulletsForOnePage` preserve every bullet marked `locked: true`.

### 2. 3-Mode AI Provider Architecture
- **Files:** `src/lib/ai/provider.ts`, `src/lib/ai/agents.ts`, `src/components/settings/AIProviderSwitcher.tsx`, `src/app/api/ai/*`
- **Details:**
  - Unified Vercel AI SDK (`ai` v7 `generateText` + `Output.object`) factory supporting three modes:
    1. **Hosted Default (`hosted`):** Uses server-side `DEFAULT_AI_API_KEY` (`google`, `openai`, `anthropic`, `groq`, or `openrouter`) with sliding-window rate limiting (`checkHostedRateLimit`), plus an automatic deterministic fallback when unconfigured. [`GET /api/ai/status`](src/app/api/ai/status/route.ts) reports live `hostedAvailable` and deployment state to both the UI and the Shields.io README badge automatically.
    2. **Bring Your Own Key (`byok`):** Supports OpenAI, Anthropic, Google Gemini, Groq, and OpenRouter. **Ephemeral Privacy Mode** by default (stored in browser `localStorage` and sent per-request via `x-ai-api-key` / `x-ai-provider` headers, never persisted to DB). Users can optionally opt into **AES-256-GCM encryption at rest** (`encryptSecretAtRest` / `decryptSecretAtRest`) via `/api/settings/sync-key` for scheduled background syncs.
    3. **Self-Hosted / Local (`local`):** Connects to any OpenAI-compatible `baseURL` (`http://localhost:11434/v1` for Ollama, LM Studio, or vLLM) with a **Test Connection** probe (`/api/ai/test-local`), `OLLAMA_ORIGINS="*" ollama serve` CORS guidance, and automatic JSON-extraction + 1-shot Zod schema repair for smaller local models.
  - Four focused agents in `src/lib/ai/agents.ts`: `synthesizeResumeFromSources`, `diffAndProposeUpdates`, `tailorForJobDescription`, and `trimBulletsForOnePage` — paired with prompt compaction (`compactResumeForPrompt`, `compactDigestForPrompt`), single-pass JSON mode for Groq/local models to stay under 8,000 TPM limits, and deterministic fallbacks.

### 3. Multi-Source Ingestion Engine (GitHub + Compliant LinkedIn)
- **Files:** `src/lib/ingest/github.ts`, `src/lib/ingest/linkedin.ts`, `src/app/api/ingest/*`, `packages/chrome-extension/`
- **Details:**
  - **GitHub Deep Miner (`mineGitHubProfile`):** Works both unauthenticated (public REST for the zero-login `/` demo) and authenticated (OAuth GraphQL/REST). Mines profile metadata, pinned/top-signal non-fork repos, truncated `README.md` excerpts, dependency manifests (`package.json`, `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`, `pom.xml`), latest releases, recent merged PRs, and commit summaries into a compact `GitHubDigest`.
  - **Zero-Scraping LinkedIn Ingestion (3 Compliant Paths):**
    1. **Save-to-PDF Drag & Drop:** Extracts raw text via `pdfjs-dist` (`extractTextFromPdfServer`) and parses structured `basics`, `work`, `education`, and `skills` via AI or heuristic fallback.
    2. **Official LinkedIn Data Export `.zip`:** Deterministically parses `Profile.csv`, `Positions.csv`, `Education.csv`, `Skills.csv`, and `Certifications.csv` using `jszip` + `papaparse` with zero AI tokens.
    3. **Local-First Manifest V3 Chrome Extension (`packages/chrome-extension/`):** Reads the user's own open LinkedIn profile DOM locally inside their browser and pushes structured JSON to `POST /api/ingest/linkedin-json` authenticated with their personal `ccv_...` Bearer token.

### 4. Sub-100ms Typst WASM Compiler, Auto-1-Page Fit & Deterministic `.tex` Exporter
- **Files:** `src/lib/pdf/typst-compiler.ts`, `templates/ats-2026.typ`, `templates/classic-academic.typ`, `templates/jake-ats.typ`, `templates/minimal-mono.typ`, `templates/compact-tech.typ`, `src/lib/pdf/template-extractor.ts`, `src/lib/pdf/export-latex.ts`, `src/lib/pdf/export-docx.ts`, `src/app/api/templates/[theme]/route.ts`, `scripts/copy-assets.mjs`
- **Details:**
  - **In-Browser Typst WebAssembly:** `@myriaddreamin/typst.ts` runs locally with `public/wasm/typst_ts_web_compiler_bg.wasm` and locally hosted Libertinus Serif, Liberation Sans & DejaVu Sans Mono fonts in `public/fonts/` for fast, offline-safe, zero-CDN live PDF previews.
  - **5 Parse-Safe Built-In Templates + Custom PDF Cloning:** Flagship `ats-2026.typ` (single-column linear flow, `ligatures: false`, adaptive `entry`/`experienced` section order), `classic-academic.typ`, `jake-ats.typ`, `minimal-mono.typ`, and `compact-tech.typ` — plus drop-in **Clone PDF Format** layout extraction (`/api/templates/from-pdf`).
  - **Auto-1-Page Fit Loop:** Checks compiled page count via `pdfjs-dist`; if `pageCount > 1`, runs progressive layout tightening (`TIGHT_FIT_STEPS`) and falls back to `/api/ai/trim` to condense unlocked bullets until `pageCount === 1`.
  - **Deterministic LaTeX & Word Exporters (`exportResumeToLatex`, `exportResumeToDocxBytes`):** Pure single-pass character-escaping Overleaf-ready `.tex` builder and editable `.docx` generator with zero LLM syntax errors.

### 5. Honest Scope: 6-Check PDF X-Ray Compatibility Inspector & Trust Guardrails
- **Files:** `src/lib/pdf/ats-xray.ts`, `src/lib/ai/agents.ts`, `src/lib/schema/examples.ts`, `src/components/preview/TypstPreviewDeck.tsx`
- **Details:**
  - Runs `pdfjs-dist` directly on the **actual compiled PDF bytes** to audit the raw plain-text stream against 6 deterministic X-Ray compatibility checks (`Page Count Limit`, `Contact Extraction`, `Linear Reading Order`, `Standard Section Headings`, `Unicode & Ligature Integrity`, `Date Format Consistency`) plus optional JD keyword overlap.
  - Explicitly distinguishes **parse compatibility** from employer ATS acceptance and **code provenance** from verified career impact: `auditGeneratedResumeClaims` attaches source `evidence` tags (`repo: owner/name · dependencies · release`), marks synthesized lines `Needs Review` until locked (`Verify & Lock`), and flags numeric/percentage claims not found in GitHub/LinkedIn sources.

### Before → After Walkthroughs (5 Synthetic Personas Built Into `/`)

| Persona | Input Signal (`Before`) | Reviewable Diff & Guardrail (`After`) |
| :--- | :--- | :--- |
| **1. CS New Grad (`@maya-chen-dev`)** | Raw WIP commit strings + `package.json` (`next`, `prisma`, `clsx`) + LinkedIn PDF GPA | Strips UI helper spam, preserves locked 3.84 GPA verbatim, drafts `InvoiceFlow` bullet tagged `NEEDS REVIEW` |
| **2. Backend Systems (`@arjun-k-sys`)** | Weekly `v2.4.0` Go release + merged PR + locked p99 latency SLO bullets | Proposes additive Go/gRPC release bullet while skipping 2 `locked: true` production bullets verbatim |
| **3. ML / AI OSS (`@elena-ml-oss`)** | `pyproject.toml` (`torch`, `qdrant`) + 340★ README with zero latency `%` | `Claim Guard` flags LLM-invented `"35%"` / `"10k users"` metric not found in repo sources |
| **4. DevOps & Rust CLI (`@devon-ops-cli`)** | 3 Cargo/Terraform repos + flat uncategorized legacy skills dump | Consolidates crates into structured Languages & DevOps categories under `experienced` section ordering |
| **5. Career Switcher (`@samir-patel-dev`)** | `Positions.csv` (`Operations Shift Supervisor`) + 2 public TS repos | Preserves non-tech job title verbatim (zero fake seniority) and puts verified projects first (`entry` order) |

### 6. Tactile Skeuomorphic Hardware Console UI
- **Files:** `src/app/globals.css`, `src/lib/ui/sound.ts`, `src/lib/ui/client-store.ts`, `src/lib/schema/version-history.ts`, `src/components/TactileButton.tsx`, `src/components/ConsoleNavbar.tsx`, `src/components/GuidedTutorial.tsx`, `src/app/page.tsx`, `src/app/studio/page.tsx`, `src/app/tailor/page.tsx`, `src/app/settings/page.tsx`
- **Details:**
  - **Physical Hardware Aesthetic:** Brushed anodized slate chassis, recessed instrument wells, corner screw rivets, glowing emerald/amber/red LED jewels, skeuomorphic scrollbars, sculpted beveled keycap buttons with physical depress travel (`translateY(3px)`), hit-target stabilizers, and Web Audio API synthesized mechanical switch clicks (with clean AudioContext recovery and a navbar mute toggle).
  - **4 Dedicated Workspaces & Guided Tour:**
    - **Navbar `Tutorial` Button (`GuidedTutorial`):** Interactive 9-step walkthrough that automatically navigates across routes, spotlights each module, explains controls in dialogue cards, and offers an instant **`End Tutorial`** exit (`Esc`) on every step.
    - `/` — Ephemeral Instant Demo sandbox (nothing uploaded or generated here is saved across reloads), smart **Demo ON/OFF Switch**, optional Step-1 Target JD PDF/text pre-tailoring, reviewable diff workbench, live `/api/ai/status` pill, and 5 before/after synthetic personas.
    - `/studio` — Persistent Resume Workbench (only Studio saves to `localStorage`/DB): split-screen Basics/Work/Projects/History editor, optional Pre-Tailor Target JD PDF/text input, bullet provenance & lock latches, Git-style resume version snapshots (`Commit` / `Diff` / `Checkout`), LinkedIn PDF/ZIP dropzone with export guide, Clone PDF Format, and live WASM PDF preview.
    - `/tailor` — Non-destructive Job Description branching with PDF/text JD upload, keyword alignment telemetry in the compiled PDF text stream, and versioned variant saving without mutating `master`.
    - `/settings` — 3-mode AI provider switcher with automatic `Not available yet` / `Live` Hosted LLM detection, GitHub OAuth sign-in, Chrome extension token, and `.github/workflows/commitcv.yml` generator.

### 7. Persistence, Auth, Security Lockdown, Permanent PDFs & Dynamic Badges
- **Files:** `src/lib/db/schema.ts`, `src/lib/db/store.ts`, `src/lib/auth/session.ts`, `src/app/api/resumes/route.ts`, `src/app/api/settings/sync-key/route.ts`, `src/app/api/auth/*`, `src/app/u/[username]/pdf/route.ts`, `src/app/api/badge/[username]/route.ts`, `next.config.ts`
- **Details:**
  - **Dual Storage Adapter:** Uses Drizzle ORM + Neon/PostgreSQL (`DATABASE_URL`) when configured, and automatically falls back to `.data/store.json` locally when `DATABASE_URL` is omitted.
  - **GitHub OAuth + Production Route Isolation:** HMAC-SHA256 signed HTTP-only session cookies with GitHub OAuth (`/api/auth/github`), locking private resume variants (`GET`/`POST /api/resumes`) and personal ingest tokens (`/api/settings/sync-key`) to the signed-in user in production while keeping local self-host mode seamless.
  - **Viral Distribution Endpoints:** Permanent live PDF URL at `/u/[username].pdf` (rewritten to `/u/[username]/pdf`) and dynamic shields-style SVG badge at `/api/badge/[username]` (`Resume | Updated Xm/Xh/Xd ago`) ready to embed in any GitHub Profile README.

### 8. Standalone "CI/CD for Your Career" GitHub Action
- **Files:** `packages/github-action/action.yml`, `packages/github-action/src/index.ts`, `packages/github-action/dist/index.js`, `.github/workflows/commitcv.yml`
- **Details:**
  - Scheduled/release-triggered TypeScript GitHub Action that scans recent GitHub activity, updates `resume.json` (preserving `locked: true` bullets), compiles `resume.pdf` (supports `ats-2026` and all built-in templates) and `preview.png` via Typst CLI, pushes a `commitcv/update-YYYY-MM-DD` branch, and opens a Pull Request with a Markdown summary + embedded `preview.png` image.

### 9. Docker Self-Host, Neon Project Config & Database Bootstrapping
- **Files:** `Dockerfile`, `docker-compose.yml`, `drizzle.config.ts`, `drizzle/`, `neon.ts`, `.env.example`
- **Details:**
  - Multi-stage `Dockerfile` bundling Next.js standalone output and the lightweight Typst CLI binary (`<50MB`), paired with `docker-compose.yml` (`app`, `postgres`, and `--profile ollama`).
  - Configured with `neon.ts` (`@neon/config`) for Neon Postgres branching + automatic table bootstrapping (`users`, `resumes`, and `resumes_username_slug_idx`) on startup with zero manual CLI steps required.

---

## Verification & Production Build

```bash
npm run typecheck
npm test
npx tsc -p packages/github-action/tsconfig.json
npm run build
npm run start
```

---

## License

GNU General Public License v3.0 — see [LICENSE](./LICENSE).
