import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import { mineGitHubProfile } from "@/lib/ingest/github";

const RequestSchema = z.object({
  username: z.string().min(1).max(120),
  maxRepos: z.number().int().min(1).max(12).optional(),
  jobDescription: z.string().max(8000).optional(),
});

export async function POST(req: Request) {
  try {
    const body = RequestSchema.parse(await req.json());
    const session = await getCurrentSession();
    const digest = await mineGitHubProfile(body.username, {
      token: session?.githubToken,
      maxRepos: body.maxRepos ?? (body.jobDescription?.trim() ? 8 : 6),
      jobDescription: body.jobDescription?.trim() || undefined,
    });
    return NextResponse.json({ digest });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to mine GitHub profile";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
