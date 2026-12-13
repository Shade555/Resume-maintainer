import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

interface Highlight {
  id: string;
  text: string;
  source: "github" | "linkedin" | "manual" | "ai";
  locked: boolean;
}

interface ProjectEntry {
  id: string;
  name: string;
  repoFullName?: string;
  url: string;
  techStack: string[];
  metrics?: { stars?: number; forks?: number; language?: string };
  highlights: Highlight[];
  visible: boolean;
}

interface ResumeJson {
  meta: {
    theme: string;
    careerStage?: "entry" | "experienced";
    targetPageCount: number;
    lastSyncedAt: string;
    lockedFieldIds: string[];
  };
  basics: {
    name: string;
    label: string;
    email: string;
    phone: string;
    location: string;
    url: string;
    github: string;
    linkedin: string;
    summary?: string;
  };
  work: Array<{
    id: string;
    company: string;
    position: string;
    location: string;
    startDate: string;
    endDate: string;
    highlights: Highlight[];
  }>;
  projects: ProjectEntry[];
  education: Array<{
    id: string;
    institution: string;
    area: string;
    studyType: string;
    startDate: string;
    endDate: string;
  }>;
  skills: Array<{ id: string; category: string; keywords: string[] }>;
  achievements: Array<{ id: string; title: string; issuer?: string; date?: string }>;
}

function getInput(name: string, fallback = ""): string {
  const hyphenKey = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
  const underscoreKey = `INPUT_${name.replace(/[- ]/g, "_").toUpperCase()}`;
  return (process.env[hyphenKey] ?? process.env[underscoreKey] ?? fallback).trim();
}

async function runCmd(cmd: string, args: string[], cwd = process.cwd()): Promise<string> {
  const { stdout } = await execFileAsync(cmd, args, { cwd });
  return stdout.trim();
}

async function githubApi<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "CommitCV-GitHub-Action",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub API ${url} failed with ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function proposeBulletViaAI(
  provider: string,
  apiKey: string,
  model: string,
  baseURL: string,
  repo: { name: string; description: string | null; language: string | null; stars: number }
): Promise<string | null> {
  if (!provider || provider === "none") return null;

  const prompt = `Write ONE crisp, ATS-friendly engineering resume bullet (max 24 words, XYZ style, active verb, zero invented metrics) for GitHub repository "${repo.name}" (${repo.language || "Software"}, ${repo.stars} stars): ${repo.description || "Open-source software project"}. Return ONLY the bullet sentence.`;

  try {
    if (provider === "openai" || provider === "local") {
      const endpoint =
        provider === "local"
          ? `${baseURL.replace(/\/+$/, "")}/chat/completions`
          : "https://api.openai.com/v1/chat/completions";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: model || (provider === "local" ? "llama3.2" : "gpt-4o-mini"),
          messages: [{ role: "user", content: prompt }],
          temperature: 0.25,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content?.trim().replace(/^[-*•]\s*/, "") || null;
    }

    if (provider === "anthropic" && apiKey) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: model || "claude-3-5-haiku-latest",
          max_tokens: 120,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { content?: Array<{ text?: string }> };
      return data.content?.[0]?.text?.trim().replace(/^[-*•]\s*/, "") || null;
    }

    if (provider === "google" && apiKey) {
      const m = model || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim().replace(/^[-*•]\s*/, "") || null;
    }
  } catch {
    return null;
  }

  return null;
}

async function main() {
  const token = getInput("github-token") || process.env.GITHUB_TOKEN || "";
  if (!token) {
    throw new Error("github-token input is required.");
  }

  const repository = process.env.GITHUB_REPOSITORY || "";
  const [owner, repoName] = repository.split("/");
  if (!owner || !repoName) {
    throw new Error("GITHUB_REPOSITORY environment variable is missing.");
  }

  const resumePath = getInput("resume-path", "resume.json");
  const outputPdf = getInput("output-pdf", "resume.pdf");
  const template = getInput("template", "ats-2026");
  const dryRun = getInput("dry-run", "false") === "true" || process.argv.includes("--dry-run");
  const apiBase = (process.env.GITHUB_API_URL || "https://api.github.com").replace(/\/+$/, "");
  const aiProvider = getInput("ai-provider", "none");
  const aiApiKey = getInput("ai-api-key", "");
  const aiModel = getInput("ai-model", "");
  const aiBaseUrl = getInput("ai-base-url", "http://localhost:11434/v1");

  let currentResume: ResumeJson;
  try {
    const raw = await fs.readFile(resumePath, "utf8");
    currentResume = JSON.parse(raw) as ResumeJson;
  } catch {
    currentResume = {
      meta: {
        theme: template,
        targetPageCount: 1,
        lastSyncedAt: new Date(0).toISOString(),
        lockedFieldIds: [],
      },
      basics: {
        name: owner,
        label: "Software Engineer",
        email: `${owner}@users.noreply.github.com`,
        phone: "",
        location: "",
        url: "",
        github: owner,
        linkedin: "",
      },
      work: [],
      projects: [],
      education: [],
      skills: [],
      achievements: [],
    };
  }

  const ghUsername = currentResume.basics.github || owner;
  const repos = await githubApi<
    Array<{
      name: string;
      full_name: string;
      description: string | null;
      html_url: string;
      stargazers_count: number;
      forks_count: number;
      language: string | null;
      fork: boolean;
      archived: boolean;
      pushed_at: string;
    }>
  >(
    `${apiBase}/users/${encodeURIComponent(ghUsername)}/repos?per_page=20&sort=pushed&type=owner`,
    token
  );

  const existingNames = new Set(currentResume.projects.map((p) => p.name.toLowerCase()));
  const candidates = repos
    .filter((r) => !r.fork && !r.archived && !existingNames.has(r.name.toLowerCase()))
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .slice(0, 2);

  if (candidates.length === 0) {
    console.log("No new repository updates found for resume.json.");
    return;
  }

  const changeDescriptions: string[] = [];
  for (const r of candidates) {
    const aiBullet = await proposeBulletViaAI(aiProvider, aiApiKey, aiModel, aiBaseUrl, {
      name: r.name,
      description: r.description,
      language: r.language,
      stars: r.stargazers_count,
    });
    const bulletText =
      aiBullet ||
      `Engineered ${r.name} (${r.language || "Software"})${r.description ? `: ${r.description.replace(/\.$/, "")}` : ""}${r.stargazers_count > 0 ? ` — ${r.stargazers_count} GitHub stars` : ""}.`;

    currentResume.projects.unshift({
      id: `proj-${Date.now()}-${r.name}`,
      name: r.name,
      repoFullName: r.full_name,
      url: r.html_url,
      techStack: r.language ? [r.language] : [],
      metrics: { stars: r.stargazers_count, forks: r.forks_count, language: r.language ?? undefined },
      visible: true,
      highlights: [
        {
          id: `gh-${Date.now()}-${r.name}`,
          text: bulletText,
          source: "github",
          locked: false,
        },
      ],
    });

    changeDescriptions.push(
      `- **Added \`${r.name}\`** (${r.stargazers_count}★, ${r.language || "Multi"}): _"${bulletText}"_`
    );
  }

  currentResume.meta.lastSyncedAt = new Date().toISOString();
  await fs.writeFile(resumePath, JSON.stringify(currentResume, null, 2) + "\n", "utf8");

  // Compile PDF + PNG preview using Typst CLI if installed on runner
  const actionRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const candidateTemplates = [
    path.resolve(process.cwd(), "templates", `${template}.typ`),
    path.resolve(actionRoot, "templates", `${template}.typ`),
  ];
  let resolvedTemplatePath: string | null = null;
  for (const candidate of candidateTemplates) {
    try {
      await fs.access(candidate);
      resolvedTemplatePath = candidate;
      break;
    } catch {
      // try next location
    }
  }

  let hasPreviewPng = false;
  if (resolvedTemplatePath) {
    const resumeDir = path.dirname(path.resolve(resumePath));
    const tempTyp = path.join(resumeDir, ".commitcv-temp.typ");
    try {
      const tplSource = await fs.readFile(resolvedTemplatePath, "utf8");
      await fs.writeFile(tempTyp, tplSource, "utf8");
      await runCmd("typst", ["compile", tempTyp, outputPdf]);
      await runCmd("typst", ["compile", tempTyp, "preview.png", "--pages", "1", "--ppi", "144"]);
      hasPreviewPng = true;
    } catch (err) {
      console.warn("Typst CLI compilation skipped or unavailable:", err);
    } finally {
      await fs.rm(tempTyp, { force: true }).catch(() => {});
    }
  } else {
    console.warn(`Template ${template}.typ not found; skipping Typst compilation.`);
  }

  if (dryRun) {
    console.log("Dry run complete. Updated resume.json with changes:\n" + changeDescriptions.join("\n"));
    return;
  }

  const branchName = `commitcv/update-${new Date().toISOString().slice(0, 10)}`;
  await runCmd("git", ["config", "user.name", "commitcv-bot"]);
  await runCmd("git", ["config", "user.email", "commitcv-bot@users.noreply.github.com"]);
  await runCmd("git", ["checkout", "-B", branchName]);

  const filesToStage = [resumePath];
  if (hasPreviewPng) filesToStage.push(outputPdf, "preview.png");
  await runCmd("git", ["add", ...filesToStage]);
  await runCmd("git", ["commit", "-m", `chore(resume): sync ${candidates.length} GitHub project(s)`]);
  await runCmd("git", ["push", "-f", "origin", branchName]);

  const repoMeta = await githubApi<{ default_branch: string }>(
    `${apiBase}/repos/${owner}/${repoName}`,
    token
  );

  const previewSection = hasPreviewPng
    ? `\n### Rendered Resume Preview\n![CommitCV Resume Preview](https://raw.githubusercontent.com/${owner}/${repoName}/${branchName}/preview.png)\n`
    : "";

  const prBody = `## CommitCV Automated Resume Sync\n\nDetected new GitHub engineering activity and proposed the following additions (all \`locked: true\` bullets were preserved untouched):\n\n${changeDescriptions.join("\n")}\n${previewSection}\nMerge this PR to publish the updated resume PDF.`;

  const existingPrs = await githubApi<Array<{ html_url: string; number: number }>>(
    `${apiBase}/repos/${owner}/${repoName}/pulls?state=open&head=${encodeURIComponent(`${owner}:${branchName}`)}`,
    token
  );

  if (existingPrs[0]) {
    await githubApi(
      `${apiBase}/repos/${owner}/${repoName}/pulls/${existingPrs[0].number}`,
      token,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: prBody }),
      }
    );
    console.log(`Updated existing CommitCV PR: ${existingPrs[0].html_url}`);
    return;
  }

  const pr = await githubApi<{ html_url: string }>(
    `${apiBase}/repos/${owner}/${repoName}/pulls`,
    token,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `chore(resume): sync ${candidates.map((c) => c.name).join(", ")}`,
        head: branchName,
        base: repoMeta.default_branch,
        body: prBody,
      }),
    }
  );

  console.log(`Opened CommitCV PR: ${pr.html_url}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
