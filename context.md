# CommitCV — Architecture & System Context

**CommitCV** ("CI/CD for Your Career") is an open-source, self-hostable developer resume studio and automated GitHub Action pipeline featuring a tactile skeuomorphic hardware-console UI.

## Core Design Principles
1. **Separate Content (AI) from Layout (Deterministic Code):** LLMs never emit raw LaTeX. AI outputs strictly typed `resume.json` updates validated with Zod, and Typst WASM compiles deterministic `.typ` templates into ATS-safe 1-page PDFs in <100ms inside the browser.
2. **Respect Human Edits:** Every `work` and `project` highlight carries provenance (`github | linkedin | manual | ai`) and a `locked` flag. AI diffs never overwrite `locked: true` bullets.
3. **3-Mode AI Provider Architecture:**
   - **Hosted Default:** Server-side `DEFAULT_AI_API_KEY` with rate limiting (plus automatic deterministic heuristic fallback if unconfigured locally).
   - **Bring Your Own Key (BYOK):** OpenAI, Anthropic, Google Gemini, Groq, OpenRouter — Ephemeral `localStorage` + per-request headers by default, or AES-256-GCM encrypted at rest only if opted into background sync.
   - **Self-Hosted / Local:** OpenAI-compatible `baseURL` (Ollama `http://localhost:11434/v1`, LM Studio, vLLM) with connection tester, CORS guidance, and JSON-repair fallback.
4. **Compliant LinkedIn Ingestion:** No server-side scraping. Supports LinkedIn "Save to PDF" drag-and-drop, official LinkedIn Data Archive `.zip` (`Profile.csv`, `Positions.csv`, `Education.csv`, `Skills.csv`, `Certifications.csv`), and a local-first Manifest V3 Chrome Extension pushing via `POST /api/ingest/linkedin-json`.
5. **Tactile Skeuomorphic UI:** Physical key-cap buttons with multi-layer depth, beveled top edges, recessed wells, spring-depress travel, Web Audio mechanical micro-clicks (toggleable), LED status indicators, and split-screen drafting paper PDF preview + ATS X-Ray raw text layer inspection.
6. **Viral Distribution Loops:** Zero-login `/try` / homepage instant GitHub-to-PDF demo, permanent `/u/[username].pdf` URLs, dynamic `/api/badge/[username]` SVG shields, `/tailor` JD branching, and a standalone `packages/github-action` PR bot that opens PRs with JSON diffs + rendered `preview.png`.
