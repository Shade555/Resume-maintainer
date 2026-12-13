import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createGoogleDriveCookieValue,
  GOOGLE_DRIVE_COOKIE_NAME,
} from "@/lib/auth/session";

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || origin).replace(/\/+$/, "");
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!code || !stateParam || !clientId || !clientSecret) {
    return NextResponse.redirect(`${baseUrl}/studio?gdocsError=oauth_not_configured`);
  }

  let parsedState: { nonce?: string; returnTo?: string } = {};
  try {
    parsedState = JSON.parse(Buffer.from(stateParam, "base64url").toString("utf8"));
  } catch {
    return NextResponse.redirect(`${baseUrl}/studio?gdocsError=invalid_state`);
  }

  const cookieStore = await cookies();
  const expectedNonce = cookieStore.get("commitcv_google_oauth_state")?.value;
  if (!expectedNonce || parsedState.nonce !== expectedNonce) {
    return NextResponse.redirect(`${baseUrl}/studio?gdocsError=state_mismatch`);
  }

  const safeReturnTo =
    parsedState.returnTo &&
    parsedState.returnTo.startsWith("/") &&
    !parsedState.returnTo.startsWith("//")
      ? parsedState.returnTo
      : "/studio";

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${baseUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      return NextResponse.redirect(`${baseUrl}${safeReturnTo}?gdocsError=token_exchange_failed`);
    }

    const res = NextResponse.redirect(`${baseUrl}${safeReturnTo}?gdocs=connected`);
    res.cookies.delete("commitcv_google_oauth_state");
    res.cookies.set(
      GOOGLE_DRIVE_COOKIE_NAME,
      createGoogleDriveCookieValue(tokenJson.access_token, tokenJson.expires_in ?? 3500),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: tokenJson.expires_in ?? 3500,
      }
    );
    return res;
  } catch {
    return NextResponse.redirect(`${baseUrl}${safeReturnTo}?gdocsError=oauth_failed`);
  }
}
