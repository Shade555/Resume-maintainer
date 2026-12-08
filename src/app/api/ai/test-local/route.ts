import { generateText } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getLanguageModel, parseAIConfigFromHeaders } from "@/lib/ai/provider";

const BodySchema = z.object({
  mode: z.enum(["hosted", "byok", "local"]),
  provider: z.enum(["openai", "anthropic", "google", "groq", "openrouter"]).optional(),
  model: z.string().optional(),
  baseURL: z.string().optional(),
  apiKey: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const config = parseAIConfigFromHeaders(req.headers, body);
    const resolved = getLanguageModel(config);

    if (!resolved.model) {
      return NextResponse.json(
        { ok: false, error: resolved.reasonIfUnavailable || "Model unavailable" },
        { status: 400 }
      );
    }

    const start = Date.now();
    const res = await generateText({
      model: resolved.model,
      prompt: 'Reply with exact word: OK',
      maxOutputTokens: 12,
    });

    return NextResponse.json({
      ok: true,
      label: resolved.label,
      latencyMs: Date.now() - start,
      sample: res.text.trim(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Connection failed";
    return NextResponse.json(
      {
        ok: false,
        error: message,
        corsHint:
          'If connecting to local Ollama, ensure it is running with: OLLAMA_ORIGINS="*" ollama serve',
      },
      { status: 400 }
    );
  }
}
