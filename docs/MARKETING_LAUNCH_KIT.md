# CommitCV — Marketing & GitHub Stars Launch Playbook

This kit is tailored to the exact system built in this repository so you can advertise **CommitCV** across developer communities and convert views into GitHub stars and real daily usage.

---

## 1. Pre-Launch Checklist (Highest-ROI Assets)
1. **Record the 12-Second Hero Demo Loop (60fps dark-mode capture):**
   - **0–4s:** Type a GitHub handle on `/` → watch live pipeline LEDs mine repos and compile the Typst WASM PDF in `<100ms`.
   - **4–8s:** Flip the **ATS X-Ray** rocker switch → show the laser scanline sweep and raw Greenhouse/Workday plain-text stream.
   - **8–12s:** Switch to **Studio** → toggle a bullet's **Lock Latch**, click **Publish Live**, and show the generated `/u/username.pdf` + dynamic SVG README badge.
   - Embed this GIF/MP4 right below the hero banner in `README.md`.
2. **Generate 4 "Famous Developer Resumes" on Launch Day:**
   - Run the zero-login `/` demo on `@karpathy`, `@rauchg`, `@gaearon`, and `@torvalds`.
   - Export crisp 1-page PDFs/PNGs to post as an image carousel on X/Twitter & Reddit.
3. **Seed 5 "Good First Issues" on GitHub before posting:**
   - `Add Deedy-Resume .typ template to templates/`
   - `Add Ruby Gemfile & Rust workspace Cargo.toml dependency extraction`
   - `Add Firefox Manifest V3 build target for packages/chrome-extension`
   - `Add Typst font bundle offline cache option in Docker`
   - `Add custom accent color input to Minimal Mono .typ template`

---

## 2. Launch Week Distribution Sequence

| Day | Channel | Angle & Hook |
| :--- | :--- | :--- |
| **Day 1 (Tue, 9 AM EST)** | **Show HN (Hacker News)** | Pure engineering story: replacing LLM-written LaTeX with Zod `resume.json` + Typst WASM + GitHub Actions Auto-PRs. |
| **Day 1 (Evening)** | **r/LocalLLaMA & r/selfhosted** | Privacy & local-first control: 1-command `docker compose --profile ollama up` + ephemeral BYOK headers + zero server scraping. |
| **Day 2** | **X (Twitter) & Bluesky** | "Famous Developer Resumes" visual carousel + 12-second GIF + `#typst` community tag. |
| **Day 3** | **r/cscareerquestions & r/developersIndia** | Instant GitHub-to-Jake's-Resume generator + real PDF text-layer ATS X-Ray right before hiring/internship cycles. |
| **Day 4** | **DEV.to / Hashnode** | Architecture deep-dive: *"Why I Stopped Letting LLMs Write LaTeX (and Built a Sub-100ms Browser Resume Compiler with Typst WASM)."* |
| **Day 5** | **Awesome-Lists & Newsletters** | Open PRs to `awesome-selfhosted`, `awesome-typst`, and `awesome-ai-agents`; pitch *TLDR Dev*, *Console.dev*, and *Bytes.dev*. |

---

## 3. Ready-to-Post Copy

### A. Show HN Post
**Title:**
`Show HN: CommitCV – CI/CD for your resume (Typst WASM, GitHub Auto-PRs, Ollama/BYOK)`

**Body:**
> Hey HN, I built CommitCV—an open-source, self-hostable tool that treats your developer resume like a build artifact rather than a stale PDF in `Downloads/`.
>
> Two technical choices drove the architecture:
> 1. **JSON Schema + Typst WASM instead of LLM-generated LaTeX:** Letting LLMs write raw `.tex` breaks constantly (unescaped `&`/`%`/`_`, hallucinated packages, multi-GB TeX Live images, silent Page 2 overflows). Instead, AI only outputs Zod-validated `resume.json` diffs, and Typst compiled to WebAssembly (`@myriaddreamin/typst.ts`) renders an ATS-safe 1-page PDF in <100ms directly in the browser. (There is still a deterministic `.tex` exporter for Overleaf purists.)
> 2. **Compliant LinkedIn + Continuous GitHub:** LinkedIn's self-serve API only returns OpenID basics, and scraping violates ToS. So CommitCV uses GitHub as the live engine (via REST/GraphQL + a standalone GitHub Action that opens Auto-PRs with PNG previews) and ingests LinkedIn via Drag-and-Drop "Save to PDF", official LinkedIn Data Export `.zip` CSVs, or an optional local-first Manifest V3 Chrome extension.
>
> Features a 3-mode AI router (Hosted default, ephemeral BYOK via request headers, or local Ollama), bullet-level lock latches so AI never overwrites your handcrafted metrics, and an ATS X-Ray inspector that parses the actual compiled PDF text layer via `pdfjs-dist`.
>
> Repo & Docker Compose (`--profile ollama` included): https://github.com/Shade555/Resume-maintainer

---

### B. r/LocalLLaMA & r/selfhosted Post
**Title:**
`I built an open-source, self-hosted "CI/CD for your resume" with Ollama + Docker Compose + Typst WASM (no cloud lock-in)`

**Body:**
> Most AI resume builders lock your data behind SaaS paywalls or send API keys to random backends. I built **CommitCV** (GPLv3) so you can run the entire GitHub-to-PDF resume pipeline locally:
>
> - **1-Command Self-Host:** `docker compose --profile ollama up` spins up Next.js + Postgres + Ollama (or connect to your existing `http://localhost:11434/v1` with `OLLAMA_ORIGINS="*"`).
> - **JSON-Repair Fallback:** Smaller local models (like `llama3.2` or `qwen2.5:7b`) are handled with automatic JSON extraction + 1-shot schema repair against Zod.
> - **Zero Server-Side PDF Rendering:** Uses Typst WebAssembly directly in your browser (<100ms) + `pdfjs-dist` ATS text-layer verification.
> - **Ephemeral BYOK:** If you use OpenAI/Anthropic/Gemini/Groq/OpenRouter, keys stay in `localStorage` and pass via headers per request unless you explicitly opt into AES-256-GCM encryption for background sync.
>
> Happy to hear feedback on local model prompts and Typst templates!

---

### C. X (Twitter) Launch Thread
1. `Stop letting ChatGPT break your LaTeX resume margins. I built CommitCV — open-source CI/CD for your career. Type any GitHub handle → get an ATS-verified 1-page Jake's Resume PDF in <100ms using Typst WASM. Here's what it generated for @karpathy & @rauchg 🧵👇`
2. `Why Typst WASM instead of LLM-written LaTeX? • Compile speed: <100ms in browser vs 5s TeX Live • Server footprint: $0 browser WASM (or <50MB Typst binary) vs 3.5GB TeX image • Zero unescaped &, %, _ errors • Auto-1-page fit loop + deterministic Overleaf .tex export`
3. `How it stays up to date automatically: A standalone GitHub Action watches your releases & merged PRs, updates resume.json (skipping any bullets you locked 🔒), renders preview.png, and opens a clean Pull Request. Merge = updated /u/username.pdf + live GitHub README badge.`
4. `100% open-source (GPLv3), zero login required to try, supports Hosted / Ephemeral BYOK / Local Ollama + Docker Compose. Try it & drop a ⭐ if you want your resume maintained like code: https://github.com/Shade555/Resume-maintainer`
