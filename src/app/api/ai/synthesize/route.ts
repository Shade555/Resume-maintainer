import { NextResponse } from "next/server";
import { z } from "zod";
import { synthesizeResumeFromSources } from "@/lib/ai/agents";
import {
  enforceHostedRateLimit,
  getLanguageModel,
  parseAIConfigFromHeaders,
  sanitizeErrorMessage,
} from "@/lib/ai/provider";
import { getCurrentSession } from "@/lib/auth/session";
import { mineGitHubProfile } from "@/lib/ingest/github";
import { GitHubDigestSchema, ResumeSchema } from "@/lib/schema/resume";

const BodySchema = z.object({
  username: z.string().optional(),
  digest: GitHubDigestSchema.optional(),
  linkedinSeed: ResumeSchema.partial().optional(),
  jobDescription: z.string().max(8000).optional(),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const aiConfig = parseAIConfigFromHeaders(req.headers);

    const rate = enforceHostedRateLimit(req, aiConfig, "hosted-ai", 15);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error:
            "Free hosted tier daily limit reached. Switch to Bring Your Own Key (BYOK) or Local Ollama in Settings for unlimited runs.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const session = await getCurrentSession();
    let digest = body.digest;
    if (!digest) {
      if (!body.username) {
        return NextResponse.json({ error: "Provide either a GitHub username or digest." }, { status: 400 });
      }
      digest = await mineGitHubProfile(body.username, {
        token: session?.githubToken,
        maxRepos: body.jobDescription?.trim() ? 8 : 6,
        jobDescription: body.jobDescription?.trim() || undefined,
      });
    }

    const resolved = getLanguageModel(aiConfig);
    const { resume, meta } = await synthesizeResumeFromSources({
      model: resolved.model,
      providerLabel: resolved.label,
      githubDigest: digest,
      linkedinSeed: body.linkedinSeed,
      jobDescription: body.jobDescription?.trim() || undefined,
    });

    return NextResponse.json({ resume, digest, meta });
  } catch (err) {
    const message = sanitizeErrorMessage(err, "Failed to synthesize resume");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
