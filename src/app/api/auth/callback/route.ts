import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { upsertUserProfile } from "@/lib/db/store";

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();

  if (!code || !state || !clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/settings?authError=oauth_not_configured`);
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("commitcv_oauth_state")?.value;
  const stateMatches =
    expectedState &&
    expectedState.length === state.length &&
    crypto.timingSafeEqual(Buffer.from(expectedState), Buffer.from(state));
  if (!stateMatches) {
    return NextResponse.redirect(`${origin}/settings?authError=state_mismatch`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${origin}/settings?authError=token_exchange_failed`);
    }

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "CommitCV-Resume-Maintainer",
      },
    });
    const ghUser = (await userRes.json()) as {
      login: string;
      name?: string | null;
      avatar_url?: string | null;
    };

    await upsertUserProfile({
      githubUsername: ghUser.login,
      displayName: ghUser.name ?? ghUser.login,
      avatarUrl: ghUser.avatar_url ?? null,
    });

    const sessionToken = createSessionToken({
      username: ghUser.login.toLowerCase(),
      displayName: ghUser.name ?? ghUser.login,
      avatarUrl: ghUser.avatar_url ?? null,
      githubToken: tokenJson.access_token,
    });

    const res = NextResponse.redirect(`${origin}/studio`);
    res.cookies.delete("commitcv_oauth_state");
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.redirect(`${origin}/settings?authError=oauth_failed`);
  }
}
