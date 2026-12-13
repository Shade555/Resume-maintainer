import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getCurrentSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { upsertUserProfile } from "@/lib/db/store";

export async function GET() {
  const session = await getCurrentSession();
  const oauthEnabled = Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  return NextResponse.json({
    authenticated: Boolean(session),
    oauthEnabled,
    user: session
      ? {
          username: session.username,
          displayName: session.displayName,
          avatarUrl: session.avatarUrl,
        }
      : null,
  });
}

const DemoSignInSchema = z.object({
  username: z.string().min(1).max(60),
});

/**
 * Allows self-hosted / local users without GitHub OAuth credentials to claim a local workspace handle.
 */
export async function POST(req: Request) {
  try {
    const oauthEnabled = Boolean(
      process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
    );
    if (oauthEnabled && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Demo handle claiming is disabled when GitHub OAuth is active. Please sign in with GitHub." },
        { status: 403 }
      );
    }
    const { username } = DemoSignInSchema.parse(await req.json());
    const clean = username.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!clean) {
      return NextResponse.json({ error: "Invalid handle" }, { status: 400 });
    }
    await upsertUserProfile({ githubUsername: clean, displayName: clean });
    const token = createSessionToken({ username: clean, displayName: clean });
    const res = NextResponse.json({ ok: true, username: clean });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to start local session" },
      { status: 400 }
    );
  }
}
