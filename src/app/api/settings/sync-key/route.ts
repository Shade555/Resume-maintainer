import { NextResponse } from "next/server";
import { z } from "zod";
import { encryptSecretAtRest } from "@/lib/ai/provider";
import { getCurrentSession } from "@/lib/auth/session";
import { saveUserByokSyncConfig, upsertUserProfile } from "@/lib/db/store";

const BodySchema = z.object({
  autoSyncEnabled: z.boolean(),
  provider: z.string().optional(),
  apiKey: z.string().optional(),
});

function isOAuthProductionLocked(session: Awaited<ReturnType<typeof getCurrentSession>>): boolean {
  const oauthEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
  );
  return oauthEnabled && process.env.NODE_ENV === "production" && !session;
}

export async function GET() {
  const session = await getCurrentSession();
  if (isOAuthProductionLocked(session)) {
    return NextResponse.json(
      { error: "Sign in with GitHub to access your personal ingest token." },
      { status: 401 }
    );
  }
  const username = session?.username || "local-developer";
  const profile = await upsertUserProfile({ githubUsername: username });
  return NextResponse.json({
    username: profile.githubUsername,
    ingestToken: profile.ingestToken,
    autoSyncEnabled: profile.autoSyncEnabled,
    byokProvider: profile.byokProvider ?? null,
    hasStoredKey: Boolean(profile.byokApiKeyEnc),
  });
}

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const session = await getCurrentSession();
    if (isOAuthProductionLocked(session)) {
      return NextResponse.json(
        { error: "Please sign in with GitHub before saving background sync settings." },
        { status: 401 }
      );
    }
    const username = session?.username || "local-developer";
    await upsertUserProfile({ githubUsername: username });

    const encrypted =
      body.autoSyncEnabled && body.apiKey?.trim()
        ? encryptSecretAtRest(body.apiKey.trim())
        : null;

    await saveUserByokSyncConfig({
      githubUsername: username,
      autoSyncEnabled: body.autoSyncEnabled,
      byokProvider: body.autoSyncEnabled ? (body.provider ?? "openai") : null,
      byokApiKeyEnc: encrypted,
    });

    return NextResponse.json({
      ok: true,
      autoSyncEnabled: body.autoSyncEnabled,
      encryptedStored: Boolean(encrypted),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save sync configuration";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
