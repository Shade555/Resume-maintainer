import { NextResponse } from "next/server";
import { z } from "zod";
import { tailorForJobDescription } from "@/lib/ai/agents";
import { getLanguageModel, parseAIConfigFromHeaders } from "@/lib/ai/provider";
import { ResumeSchema } from "@/lib/schema/resume";

const BodySchema = z.object({
  resume: ResumeSchema,
  jobDescription: z.string().min(20),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const aiConfig = parseAIConfigFromHeaders(req.headers);
    const resolved = getLanguageModel(aiConfig);

    const { analysis, meta } = await tailorForJobDescription({
      model: resolved.model,
      providerLabel: resolved.label,
      resume: body.resume,
      jobDescription: body.jobDescription,
    });

    return NextResponse.json({ analysis, meta });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to tailor resume";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
