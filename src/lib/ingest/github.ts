import type { GitHubDigest, GitHubRepoDigest } from "@/lib/schema/resume";

interface GitHubApiUser {
  login: string;
  name: string | null;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  email: string | null;
  avatar_url: string | null;
  followers: number;
  public_repos: number;
}

interface GitHubApiRepo {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  topics?: string[];
  fork: boolean;
  archived: boolean;
  updated_at: string;
  pushed_at: string;
}

const MANIFEST_FILES = [
  "package.json",
  "pyproject.toml",
  "requirements.txt",
  "Cargo.toml",
  "go.mod",
  "pom.xml",
] as const;

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "CommitCV-Resume-Maintainer",
  };
  const resolved = token || process.env.GITHUB_TOKEN;
  if (resolved) {
    headers.Authorization = `Bearer ${resolved}`;
  }
  return headers;
}

async function fetchJson<T>(url: string, headers: Record<string, string>): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, next: { revalidate: 300 } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchRawFile(
  fullName: string,
  filePath: string,
  headers: Record<string, string>
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${fullName}/contents/${encodeURIComponent(filePath)}`,
      {
        headers: {
          ...headers,
          Accept: "application/vnd.github.raw+json",
        },
        next: { revalidate: 600 },
      }
    );
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export function extractDependenciesFromManifest(fileName: string, content: string): string[] {
  const deps = new Set<string>();
  try {
    if (fileName === "package.json") {
      const pkg = JSON.parse(content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      Object.keys(pkg.dependencies ?? {})
        .slice(0, 14)
        .forEach((d) => deps.add(d));
      Object.keys(pkg.devDependencies ?? {})
        .slice(0, 6)
        .forEach((d) => deps.add(d));
    } else if (fileName === "requirements.txt") {
      content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#") && !line.startsWith("-"))
        .slice(0, 15)
        .forEach((line) => {
          const name = line.split(/[=<>!~\[]/)[0]?.trim();
          if (name) deps.add(name);
        });
    } else if (fileName === "pyproject.toml") {
      const depMatches = content.matchAll(/["']([a-zA-Z0-9._-]+)(?:[=<>!~][^"']*)?["']/g);
      for (const m of depMatches) {
        if (m[1] && m[1].length > 1 && m[1].length < 40) {
          deps.add(m[1]);
          if (deps.size >= 15) break;
        }
      }
    } else if (fileName === "Cargo.toml") {
      const sectionMatch = content.match(/\[dependencies\]([\s\S]*?)(?:\n\[|$)/);
      if (sectionMatch?.[1]) {
        sectionMatch[1]
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith("#"))
          .slice(0, 15)
          .forEach((l) => {
            const name = l.split("=")[0]?.trim();
            if (name) deps.add(name);
          });
      }
    } else if (fileName === "go.mod") {
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("github.com/") || trimmed.startsWith("golang.org/")) {
          const mod = trimmed.split(/\s+/)[0]?.split("/").slice(-1)[0];
          if (mod) deps.add(mod);
          if (deps.size >= 15) break;
        }
      }
    } else if (fileName === "pom.xml") {
      const artifactMatches = content.matchAll(/<artifactId>([^<]+)<\/artifactId>/g);
      for (const m of artifactMatches) {
        if (m[1]) deps.add(m[1]);
        if (deps.size >= 12) break;
      }
    }
  } catch {
    // Ignore malformed manifests cleanly
  }
  return Array.from(deps);
}

function cleanReadmeExcerpt(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const stripped = raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // strip images
    .replace(/<img[^>]*>/gi, "")
    .replace(/```[\s\S]*?```/g, "[code snippet]")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return stripped.slice(0, 2800) || undefined;
}

async function fetchPinnedRepoNames(username: string, token?: string): Promise<string[]> {
  const resolved = token || process.env.GITHUB_TOKEN;
  if (!resolved) return [];
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resolved}`,
        "Content-Type": "application/json",
        "User-Agent": "CommitCV-Resume-Maintainer",
      },
      body: JSON.stringify({
        query: `query($login: String!) {
          user(login: $login) {
            pinnedItems(first: 6, types: REPOSITORY) {
              nodes {
                ... on Repository { nameWithOwner }
              }
            }
          }
        }`,
        variables: { login: username },
      }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: { user?: { pinnedItems?: { nodes?: Array<{ nameWithOwner?: string }> } } };
    };
    return (
      data.data?.user?.pinnedItems?.nodes
        ?.map((n) => n.nameWithOwner)
        .filter((x): x is string => Boolean(x)) ?? []
    );
  } catch {
    return [];
  }
}

/**
 * Mines a GitHub user's profile, highest-signal non-fork/pinned repositories,
 * README excerpts, dependency manifests, latest releases, and recent PRs/commits.
 */
export async function mineGitHubProfile(
  rawUsername: string,
  options?: { token?: string; maxRepos?: number }
): Promise<GitHubDigest> {
  const username = rawUsername
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .split("/")[0]
    ?.trim();

  if (!username) {
    throw new Error("Please enter a valid GitHub username.");
  }

  const headers = buildHeaders(options?.token);
  const maxRepos = options?.maxRepos ?? 6;

  const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
    headers,
    next: { revalidate: 300 },
  });

  if (userRes.status === 404) {
    throw new Error(`GitHub user "${username}" was not found.`);
  }
  if (userRes.status === 403 || userRes.status === 429) {
    throw new Error(
      "GitHub API rate limit reached. Add a GitHub token in Settings or sign in with GitHub OAuth for 5,000 req/hr."
    );
  }
  if (!userRes.ok) {
    throw new Error(`GitHub API error (${userRes.status}) while loading "${username}".`);
  }

  const user = (await userRes.json()) as GitHubApiUser;

  const [reposRaw, pinnedNames, orgsRaw] = await Promise.all([
    fetchJson<GitHubApiRepo[]>(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=40&sort=pushed&type=owner`,
      headers
    ),
    fetchPinnedRepoNames(username, options?.token),
    fetchJson<Array<{ login: string; description: string | null }>>(
      `https://api.github.com/users/${encodeURIComponent(username)}/orgs?per_page=8`,
      headers
    ),
  ]);

  const nonForks = (reposRaw ?? []).filter((r) => !r.fork && !r.archived);

  // Rank repositories by pinned status, stars, forks, and recent push activity
  const ranked = [...nonForks].sort((a, b) => {
    const aPinned = pinnedNames.includes(a.full_name) ? 100000 : 0;
    const bPinned = pinnedNames.includes(b.full_name) ? 100000 : 0;
    const aScore = aPinned + a.stargazers_count * 10 + a.forks_count * 4;
    const bScore = bPinned + b.stargazers_count * 10 + b.forks_count * 4;
    if (bScore !== aScore) return bScore - aScore;
    return new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime();
  });

  const topRepos = ranked.slice(0, maxRepos);

  const repoDigests: GitHubRepoDigest[] = await Promise.all(
    topRepos.map(async (repo) => {
      const [readmeRaw, releasesRaw, pullsRaw, commitsRaw, ...manifestContents] = await Promise.all([
        fetchRawFile(repo.full_name, "README.md", headers),
        fetchJson<Array<{ tag_name: string; name: string | null; published_at: string | null }>>(
          `https://api.github.com/repos/${repo.full_name}/releases?per_page=2`,
          headers
        ),
        fetchJson<Array<{ title: string; merged_at: string | null }>>(
          `https://api.github.com/repos/${repo.full_name}/pulls?state=closed&per_page=12`,
          headers
        ),
        fetchJson<Array<{ commit: { message: string } }>>(
          `https://api.github.com/repos/${repo.full_name}/commits?per_page=10`,
          headers
        ),
        ...MANIFEST_FILES.map((file) => fetchRawFile(repo.full_name, file, headers)),
      ]);

      const depSet = new Set<string>();
      MANIFEST_FILES.forEach((file, idx) => {
        const content = manifestContents[idx];
        if (content) {
          extractDependenciesFromManifest(file, content).forEach((d) => depSet.add(d));
        }
      });

      const mergedPrs = (pullsRaw ?? [])
        .filter((pr) => Boolean(pr.merged_at))
        .map((pr) => pr.title.trim())
        .slice(0, 8);

      const commits = (commitsRaw ?? [])
        .map((c) => c.commit.message.split("\n")[0]?.trim() ?? "")
        .filter((msg) => msg && !msg.startsWith("Merge "))
        .slice(0, 8);

      const latestRelease = releasesRaw?.[0]
        ? {
            tagName: releasesRaw[0].tag_name,
            name: releasesRaw[0].name,
            publishedAt: releasesRaw[0].published_at,
          }
        : undefined;

      return {
        name: repo.name,
        fullName: repo.full_name,
        description: repo.description,
        url: repo.html_url,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        language: repo.language,
        topics: repo.topics ?? [],
        updatedAt: repo.updated_at,
        pushedAt: repo.pushed_at,
        readmeExcerpt: cleanReadmeExcerpt(readmeRaw),
        dependencies: Array.from(depSet).slice(0, 18),
        latestRelease,
        recentMergedPrs: mergedPrs,
        recentCommits: commits,
      };
    })
  );

  return {
    username: user.login,
    name: user.name,
    bio: user.bio,
    company: user.company,
    location: user.location,
    blog: user.blog,
    email: user.email,
    avatarUrl: user.avatar_url,
    followers: user.followers,
    publicRepos: user.public_repos,
    fetchedAt: new Date().toISOString(),
    organizations: (orgsRaw ?? []).map((o) => ({
      login: o.login,
      description: o.description,
    })),
    repos: repoDigests,
  };
}
