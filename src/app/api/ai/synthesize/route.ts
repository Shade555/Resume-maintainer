import { NextResponse } from "next/server";
import { z } from "zod";
import { synthesizeResumeFromSources } from "@/lib/ai/agents";
import {
  checkHostedRateLimit,
  getLanguageModel,
  parseAIConfigFromHeaders,
} from "@/lib/ai/provider";
import { getCurrentSession } from "@/lib/auth/session";
import { mineGitHubProfile } from "@/lib/ingest/github";
import { GitHubDigestSchema, ResumeSchema } from "@/lib/schema/resume";

const BodySchema = z.object({
  username: z.string().optional(),
  digest: GitHubDigestSchema.optional(),
  linkedinSeed: ResumeSchema.partial().optional(),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const aiConfig = parseAIConfigFromHeaders(req.headers);

    if (aiConfig.mode === "hosted" && aiConfig.apiKey) {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
      const rate = checkHostedRateLimit(`synth:${ip}`, 10);
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error:
              "Free hosted tier daily limit reached. Switch to Bring Your Own Key (BYOK) or Local Ollama in Settings for unlimited runs.",
          },
          { status: 429 }
        );
      }
    }

    const session = await getCurrentSession();
    let digest = body.digest;
    if (!digest) {
      if (!body.username) {
        return NextResponse.json({ error: "Provide either a GitHub username or digest." }, { status: 400 });
      }
      digest = await mineGitHubProfile(body.username, {
        token: session?.githubToken,
        maxRepos: 6,
      });
    }

    const resolved = getLanguageModel(aiConfig);
    const { resume, meta } = await synthesizeResumeFromSources({
      model: resolved.model,
      providerLabel: resolved.label,
      githubDigest: digest,
      linkedinSeed: body.linkedinSeed,
    });

    return NextResponse.json({ resume, digest, meta });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to synthesize resume";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
