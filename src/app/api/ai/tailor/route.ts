import { NextResponse } from "next/server";
import { z } from "zod";
import { tailorForJobDescription } from "@/lib/ai/agents";
import {
  enforceHostedRateLimit,
  getLanguageModel,
  parseAIConfigFromHeaders,
  sanitizeErrorMessage,
} from "@/lib/ai/provider";
import { ResumeSchema } from "@/lib/schema/resume";

const BodySchema = z.object({
  resume: ResumeSchema,
  jobDescription: z.string().min(20),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const aiConfig = parseAIConfigFromHeaders(req.headers);
    const rate = enforceHostedRateLimit(req, aiConfig, "hosted-ai", 15);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Hosted rate limit reached. Switch to BYOK or Local Ollama in Settings." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }
    const resolved = getLanguageModel(aiConfig);

    const { analysis, meta } = await tailorForJobDescription({
      model: resolved.model,
      providerLabel: resolved.label,
      resume: body.resume,
      jobDescription: body.jobDescription,
    });

    return NextResponse.json({ analysis, meta });
  } catch (err) {
    const message = sanitizeErrorMessage(err, "Failed to tailor resume");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
