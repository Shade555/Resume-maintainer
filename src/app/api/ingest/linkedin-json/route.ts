import { NextResponse } from "next/server";
import { z } from "zod";
import { getResumeRecord, getUserByIngestToken, saveResumeRecord } from "@/lib/db/store";
import { mergeLinkedInSeedIntoResume } from "@/lib/ingest/linkedin";
import { DEFAULT_RESUME } from "@/lib/schema/default-resume";
import { ResumeSchema } from "@/lib/schema/resume";

const ExtensionPayloadSchema = z.object({
  basics: ResumeSchema.shape.basics.partial().optional(),
  work: ResumeSchema.shape.work.optional(),
  education: ResumeSchema.shape.education.optional(),
  skills: ResumeSchema.shape.skills.optional(),
  achievements: ResumeSchema.shape.achievements.optional(),
});

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "Missing Bearer ingest token" }, { status: 401 });
    }

    const user = await getUserByIngestToken(token);
    if (!user) {
      return NextResponse.json({ error: "Invalid ingest token" }, { status: 403 });
    }

    const parsed = ExtensionPayloadSchema.parse(await req.json());
    const existing = await getResumeRecord(user.githubUsername, "master");
    const baseResume = existing?.data ?? {
      ...DEFAULT_RESUME,
      basics: { ...DEFAULT_RESUME.basics, github: user.githubUsername },
    };

    const merged = mergeLinkedInSeedIntoResume(baseResume, {
      basics: parsed.basics ? { ...baseResume.basics, ...parsed.basics } : undefined,
      work: parsed.work,
      education: parsed.education,
      skills: parsed.skills,
      achievements: parsed.achievements,
    });

    await saveResumeRecord({
      username: user.githubUsername,
      slug: "master",
      data: merged,
    });

    return NextResponse.json({
      ok: true,
      username: user.githubUsername,
      workImported: parsed.work?.length ?? 0,
      educationImported: parsed.education?.length ?? 0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid LinkedIn JSON payload";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
