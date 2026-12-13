import { NextResponse } from "next/server";
import { z } from "zod";
import { diffAndProposeUpdates } from "@/lib/ai/agents";
import {
  enforceHostedRateLimit,
  getLanguageModel,
  parseAIConfigFromHeaders,
  sanitizeErrorMessage,
} from "@/lib/ai/provider";
import { getCurrentSession } from "@/lib/auth/session";
import { mineGitHubProfile } from "@/lib/ingest/github";
import { ResumeSchema } from "@/lib/schema/resume";

const BodySchema = z.object({
  resume: ResumeSchema,
  githubUsername: z.string().optional(),
  jobDescription: z.string().max(8000).optional(),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const username = body.githubUsername || body.resume.basics.github;
    if (!username) {
      return NextResponse.json({ error: "No GitHub username set in resume basics." }, { status: 400 });
    }

    const session = await getCurrentSession();
    const jd = body.jobDescription?.trim() || undefined;
    const digest = await mineGitHubProfile(username, {
      token: session?.githubToken,
      maxRepos: jd ? 8 : 6,
      jobDescription: jd,
    });

    const aiConfig = parseAIConfigFromHeaders(req.headers);
    const rate = enforceHostedRateLimit(req, aiConfig, "hosted-ai", 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Hosted rate limit reached. Switch to BYOK or Local Ollama in Settings." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }
    const resolved = getLanguageModel(aiConfig);

    const { patch, meta } = await diffAndProposeUpdates({
      model: resolved.model,
      providerLabel: resolved.label,
      currentResume: body.resume,
      githubDigest: digest,
      jobDescription: jd,
    });

    return NextResponse.json({ patch, digest, meta });
  } catch (err) {
    const message = sanitizeErrorMessage(err, "Failed to diff GitHub activity");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
