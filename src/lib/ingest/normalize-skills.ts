import type { GitHubDigest, SkillCategory } from "@/lib/schema/resume";

/**
 * Utility / scaffolding packages that add noise rather than signal on a technical resume.
 */
const NOISE_PACKAGES = new Set([
  "clsx",
  "class-variance-authority",
  "tailwind-merge",
  "lucide-react",
  "heroicons",
  "@heroicons/react",
  "camera-controls",
  "tw-animate-css",
  "autoprefixer",
  "postcss",
  "eslint",
  "prettier",
  "husky",
  "lint-staged",
  "rimraf",
  "cross-env",
  "dotenv",
  "ts-node",
  "tsx",
  "nodemon",
  "vitest",
  "@types/node",
  "@types/react",
  "@types/react-dom",
  "@dnd-kit/core",
  "@dnd-kit/sortable",
  "@dnd-kit/utilities",
  "@shadergradient/react",
  "@tailwindcss/postcss",
  "@tailwindcss/vite",
  "sonner",
  "vaul",
  "cmdk",
]);

const PACKAGE_DISPLAY_MAP: Record<string, { label: string; group: SkillGroup }> = {
  // Programming Languages
  typescript: { label: "TypeScript", group: "lang" },
  javascript: { label: "JavaScript", group: "lang" },
  python: { label: "Python", group: "lang" },
  rust: { label: "Rust", group: "lang" },
  go: { label: "Go", group: "lang" },
  golang: { label: "Go", group: "lang" },
  java: { label: "Java", group: "lang" },
  kotlin: { label: "Kotlin", group: "lang" },
  c: { label: "C", group: "lang" },
  "c++": { label: "C++", group: "lang" },
  cpp: { label: "C++", group: "lang" },
  assembly: { label: "Assembly", group: "lang" },
  sql: { label: "SQL", group: "lang" },
  php: { label: "PHP", group: "lang" },
  html: { label: "HTML/CSS", group: "lang" },
  css: { label: "HTML/CSS", group: "lang" },

  // AI & Data Science
  "groq-sdk": { label: "Groq API", group: "ai" },
  openai: { label: "OpenAI API", group: "ai" },
  "@ai-sdk/openai": { label: "OpenAI API", group: "ai" },
  "@ai-sdk/google": { label: "Gemini API", group: "ai" },
  "@ai-sdk/anthropic": { label: "Anthropic Claude API", group: "ai" },
  "@google/generative-ai": { label: "Gemini API", group: "ai" },
  "@google/genai": { label: "Gemini API", group: "ai" },
  ai: { label: "Vercel AI SDK", group: "ai" },
  langchain: { label: "LangChain", group: "ai" },
  "@langchain/core": { label: "LangChain", group: "ai" },
  ollama: { label: "Ollama / Local LLMs", group: "ai" },
  torch: { label: "PyTorch", group: "ai" },
  pytorch: { label: "PyTorch", group: "ai" },
  tensorflow: { label: "TensorFlow", group: "ai" },
  transformers: { label: "Hugging Face Transformers", group: "ai" },
  "scikit-learn": { label: "Scikit-learn", group: "ai" },
  pandas: { label: "Pandas", group: "ai" },
  numpy: { label: "NumPy", group: "ai" },
  nltk: { label: "NLTK", group: "ai" },
  llm: { label: "LLMs", group: "ai" },
  rag: { label: "RAG", group: "ai" },

  // Frameworks & Libraries
  next: { label: "Next.js", group: "fw" },
  nextjs: { label: "Next.js", group: "fw" },
  react: { label: "React", group: "fw" },
  "react-dom": { label: "React", group: "fw" },
  vue: { label: "Vue.js", group: "fw" },
  svelte: { label: "Svelte", group: "fw" },
  astro: { label: "Astro", group: "fw" },
  express: { label: "Express.js", group: "fw" },
  fastify: { label: "Fastify", group: "fw" },
  hono: { label: "Hono", group: "fw" },
  fastapi: { label: "FastAPI", group: "fw" },
  flask: { label: "Flask", group: "fw" },
  django: { label: "Django", group: "fw" },
  tailwindcss: { label: "Tailwind CSS", group: "fw" },
  tailwind: { label: "Tailwind CSS", group: "fw" },
  three: { label: "Three.js", group: "fw" },
  "@react-three/fiber": { label: "React Three Fiber", group: "fw" },
  "@react-three/drei": { label: "Three.js", group: "fw" },
  motion: { label: "Framer Motion", group: "fw" },
  "framer-motion": { label: "Framer Motion", group: "fw" },
  gsap: { label: "GSAP", group: "fw" },
  "socket.io": { label: "Socket.IO", group: "fw" },
  zod: { label: "Zod", group: "fw" },
  tokio: { label: "Tokio", group: "fw" },
  serde: { label: "Serde", group: "fw" },
  axum: { label: "Axum", group: "fw" },
  gin: { label: "Gin", group: "fw" },

  // Databases & Backend
  "@supabase/supabase-js": { label: "Supabase", group: "db" },
  "@supabase/ssr": { label: "Supabase", group: "db" },
  supabase: { label: "Supabase", group: "db" },
  "drizzle-orm": { label: "Drizzle ORM", group: "db" },
  prisma: { label: "Prisma", group: "db" },
  "@prisma/client": { label: "Prisma", group: "db" },
  pg: { label: "PostgreSQL", group: "db" },
  postgres: { label: "PostgreSQL", group: "db" },
  postgresql: { label: "PostgreSQL", group: "db" },
  psycopg2: { label: "PostgreSQL", group: "db" },
  mongoose: { label: "MongoDB", group: "db" },
  mongodb: { label: "MongoDB", group: "db" },
  pymongo: { label: "MongoDB", group: "db" },
  redis: { label: "Redis", group: "db" },
  ioredis: { label: "Redis", group: "db" },
  firebase: { label: "Firebase", group: "db" },
  "firebase-admin": { label: "Firebase", group: "db" },
  sqlite: { label: "SQLite", group: "db" },
  "better-sqlite3": { label: "SQLite", group: "db" },
  mysql2: { label: "MySQL", group: "db" },
  graphql: { label: "GraphQL", group: "db" },

  // Cloud, DevOps & Developer Tools
  docker: { label: "Docker", group: "cloud" },
  kubernetes: { label: "Kubernetes", group: "cloud" },
  "github-actions": { label: "GitHub Actions", group: "cloud" },
  terraform: { label: "Terraform", group: "cloud" },
  aws: { label: "AWS", group: "cloud" },
  "@aws-sdk/client-s3": { label: "AWS S3", group: "cloud" },
  vite: { label: "Vite", group: "cloud" },
  webpack: { label: "Webpack", group: "cloud" },
  kafka: { label: "Kafka", group: "cloud" },
  playwright: { label: "Playwright", group: "cloud" },
  "wasm-bindgen": { label: "WebAssembly", group: "cloud" },
  "@myriaddreamin/typst.ts": { label: "Typst WASM", group: "cloud" },
};

type SkillGroup = "lang" | "ai" | "fw" | "db" | "cloud";

function cleanUnknownPackage(raw: string): string | null {
  const lower = raw.toLowerCase().trim();
  if (!lower || NOISE_PACKAGES.has(lower)) return null;
  if (lower.startsWith("@radix-ui/") || lower.startsWith("@types/") || lower.startsWith("eslint-")) {
    return null;
  }
  if (lower in PACKAGE_DISPLAY_MAP) {
    return PACKAGE_DISPLAY_MAP[lower]!.label;
  }
  // Ignore obscure scoped npm internal packages unless recognizable
  if (lower.startsWith("@")) {
    const pkg = lower.split("/")[1];
    if (!pkg || pkg.length < 3) return null;
    return pkg
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  // Format readable slug like "web-sockets" -> "Web Sockets" or keep concise single words
  if (raw.length <= 2) return raw.toUpperCase();
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/**
 * Turns raw GitHub repo language + npm/pip dependencies + topics into clean,
 * recruiter-readable tech stack tags (zero `@dnd-kit/core` or `clsx` clutter).
 */
export function normalizeProjectStack(
  language: string | null | undefined,
  dependencies: string[],
  topics: string[]
): string[] {
  const result = new Set<string>();
  if (language) {
    const langLower = language.toLowerCase();
    result.add(PACKAGE_DISPLAY_MAP[langLower]?.label ?? language);
  }
  for (const dep of [...dependencies, ...topics]) {
    if (result.size >= 6) break;
    const mapped = cleanUnknownPackage(dep);
    if (mapped) result.add(mapped);
  }
  return Array.from(result).slice(0, 6);
}

/**
 * Categorizes mined GitHub languages/dependencies into structured, executive resume
 * skill sections matching developer resume standards.
 */
export function buildNormalizedSkillCategories(digest: GitHubDigest): SkillCategory[] {
  const groups: Record<SkillGroup, Set<string>> = {
    lang: new Set<string>(),
    ai: new Set<string>(),
    fw: new Set<string>(),
    db: new Set<string>(),
    cloud: new Set<string>(),
  };

  for (const repo of digest.repos) {
    if (repo.language) {
      const langLower = repo.language.toLowerCase();
      groups.lang.add(PACKAGE_DISPLAY_MAP[langLower]?.label ?? repo.language);
    }

    for (const raw of [...repo.dependencies, ...repo.topics]) {
      const lower = raw.toLowerCase().trim();
      if (!lower || NOISE_PACKAGES.has(lower)) continue;
      if (lower.startsWith("@types/") || lower.startsWith("eslint")) continue;

      const known = PACKAGE_DISPLAY_MAP[lower];
      if (known) {
        groups[known.group].add(known.label);
        continue;
      }

      if (lower.includes("ai") || lower.includes("llm") || lower.includes("ml")) {
        const clean = cleanUnknownPackage(raw);
        if (clean && groups.ai.size < 8) groups.ai.add(clean);
      } else if (
        lower.includes("sql") ||
        lower.includes("db") ||
        lower.includes("redis") ||
        lower.includes("mongo")
      ) {
        const clean = cleanUnknownPackage(raw);
        if (clean && groups.db.size < 8) groups.db.add(clean);
      } else if (
        lower.includes("docker") ||
        lower.includes("aws") ||
        lower.includes("cloud") ||
        lower.includes("ci") ||
        lower.includes("git") ||
        lower.includes("wasm")
      ) {
        const clean = cleanUnknownPackage(raw);
        if (clean && groups.cloud.size < 8) groups.cloud.add(clean);
      } else {
        const clean = cleanUnknownPackage(raw);
        if (clean && groups.fw.size < 10) groups.fw.add(clean);
      }
    }
  }

  const out: SkillCategory[] = [];
  if (groups.lang.size > 0) {
    out.push({
      id: "skill-lang",
      category: "Programming Languages",
      keywords: Array.from(groups.lang).slice(0, 10),
    });
  }
  if (groups.ai.size > 0) {
    out.push({
      id: "skill-ai",
      category: "Artificial Intelligence & Data Science",
      keywords: Array.from(groups.ai).slice(0, 10),
    });
  }
  if (groups.fw.size > 0) {
    out.push({
      id: "skill-fw",
      category: "Frameworks & Libraries",
      keywords: Array.from(groups.fw).slice(0, 10),
    });
  }
  if (groups.db.size > 0) {
    out.push({
      id: "skill-db",
      category: "Databases & Backend",
      keywords: Array.from(groups.db).slice(0, 8),
    });
  }
  if (groups.cloud.size > 0) {
    out.push({
      id: "skill-cloud",
      category: "Cloud, DevOps & Developer Tools",
      keywords: Array.from(groups.cloud).slice(0, 8),
    });
  }
  return out;
}
