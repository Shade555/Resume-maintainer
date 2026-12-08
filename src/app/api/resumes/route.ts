import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth/session";
import {
  getResumeRecord,
  listUserResumeVariants,
  saveResumeRecord,
  upsertUserProfile,
} from "@/lib/db/store";
import { ResumeSchema } from "@/lib/schema/resume";

const SaveBodySchema = z.object({
  username: z.string().min(1).max(80).optional(),
  slug: z.string().min(1).max(80).default("master"),
  title: z.string().min(1).max(120).optional(),
  resume: ResumeSchema,
  pdfBase64: z.string().optional().nullable(),
  isPublished: z.boolean().default(true),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const session = await getCurrentSession();
  const username = searchParams.get("username") || session?.username || "ada-lovelace";
  const slug = searchParams.get("slug");

  if (slug) {
    const record = await getResumeRecord(username, slug);
    return NextResponse.json({ record });
  }

  const variants = await listUserResumeVariants(username);
  return NextResponse.json({ username, variants });
}

export async function POST(req: Request) {
  try {
    const body = SaveBodySchema.parse(await req.json());
    const session = await getCurrentSession();
    const username =
      session?.username || body.username || body.resume.basics.github || "local-developer";

    await upsertUserProfile({ githubUsername: username });

    const record = await saveResumeRecord({
      username,
      slug: body.slug,
      title: body.title,
      data: body.resume,
      pdfBase64: body.pdfBase64,
      isPublished: body.isPublished,
    });

    return NextResponse.json({
      ok: true,
      record: {
        username: record.username,
        slug: record.slug,
        title: record.title,
        updatedAt: record.updatedAt,
        publicPdfUrl: `/u/${encodeURIComponent(record.username)}.pdf`,
        badgeUrl: `/api/badge/${encodeURIComponent(record.username)}`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save resume";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
