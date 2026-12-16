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
  slug: z.string().min(1).max(64).regex(/^[a-z0-9-]+$/i).default("master"),
  title: z.string().min(1).max(120).optional(),
  resume: ResumeSchema,
  pdfBase64: z.string().max(3_000_000).optional().nullable(),
  isPublished: z.boolean().default(true),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const session = await getCurrentSession();
  const slug = searchParams.get("slug");
  const requestedUser = searchParams.get("username")?.trim();
  const oauthEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
  );

  if (oauthEnabled && process.env.NODE_ENV === "production" && !requestedUser && !session) {
    return NextResponse.json(
      { error: "Please sign in with GitHub to access private resume variants." },
      { status: 401 }
    );
  }

  const username = (requestedUser || session?.username || "ada-lovelace").toLowerCase();
  const isOwner = Boolean(session && session.username.toLowerCase() === username);

  if (slug) {
    const record = await getResumeRecord(username, slug);
    const visible = record && (record.isPublished || isOwner) ? record : null;
    return NextResponse.json({ record: visible });
  }

  const variants = await listUserResumeVariants(username);
  const visibleVariants = isOwner ? variants : variants.filter((v) => v.isPublished);
  return NextResponse.json({ username, variants: visibleVariants });
}

export async function POST(req: Request) {
  try {
    const body = SaveBodySchema.parse(await req.json());
    const session = await getCurrentSession();
    const oauthEnabled = Boolean(
      process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
    );
    if (oauthEnabled && process.env.NODE_ENV === "production" && !session) {
      return NextResponse.json(
        { error: "Please sign in with GitHub to publish or save cloud resumes." },
        { status: 401 }
      );
    }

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
