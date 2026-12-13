import { NextResponse } from "next/server";
import { sanitizeErrorMessage } from "@/lib/ai/provider";
import { getGoogleDriveToken } from "@/lib/auth/session";
import { exportResumeToDocxBytes } from "@/lib/pdf/export-docx";
import { ResumeSchema } from "@/lib/schema/resume";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * Checks whether Google Drive 1-click Docs export is configured & connected.
 */
export async function GET() {
  const configured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
  const token = configured ? await getGoogleDriveToken() : null;
  return NextResponse.json({
    configured,
    connected: Boolean(token),
  });
}

/**
 * Converts canonical resume.json to .docx bytes, uploads to the user's Google Drive
 * via Drive API v3 (converting natively into an editable Google Doc), and returns
 * the direct https://docs.google.com/document/d/<id>/edit URL.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { resume?: unknown; returnTo?: string };
    const resume = ResumeSchema.parse(body.resume);

    const configured = Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
    );
    if (!configured) {
      return NextResponse.json(
        {
          code: "OAUTH_NOT_CONFIGURED",
          error:
            "Direct 1-click Google Docs sync needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env. Use the Drive upload or clipboard paste flow below instead.",
        },
        { status: 501 }
      );
    }

    const accessToken = await getGoogleDriveToken();
    if (!accessToken) {
      const returnTo =
        typeof body.returnTo === "string" &&
        body.returnTo.startsWith("/") &&
        !body.returnTo.startsWith("//")
          ? body.returnTo
          : "/studio";
      return NextResponse.json(
        {
          code: "GOOGLE_NOT_CONNECTED",
          authUrl: `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`,
          error: "Connect Google Drive once to convert & open your resume directly in Google Docs.",
        },
        { status: 401 }
      );
    }

    const docxBytes = await exportResumeToDocxBytes(resume);
    const title = `${resume.basics.name || resume.basics.github || "Developer"} — Resume`;
    const boundary = `commitcv_gdocs_${Date.now()}`;

    const metadataPart = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({
        name: title,
        mimeType: "application/vnd.google-apps.document",
      })}\r\n`,
      "utf8"
    );
    const fileHeaderPart = Buffer.from(
      `--${boundary}\r\nContent-Type: ${DOCX_MIME}\r\n\r\n`,
      "utf8"
    );
    const closingPart = Buffer.from(`\r\n--${boundary}--`, "utf8");
    const multipartBody = Buffer.concat([
      metadataPart,
      fileHeaderPart,
      Buffer.from(docxBytes),
      closingPart,
    ]);

    const driveRes = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );

    const driveJson = (await driveRes.json()) as {
      id?: string;
      name?: string;
      error?: { message?: string };
    };

    if (!driveRes.ok || !driveJson.id) {
      if (driveRes.status === 401) {
        return NextResponse.json(
          {
            code: "GOOGLE_NOT_CONNECTED",
            authUrl: "/api/auth/google?returnTo=/studio",
            error: "Google Drive session expired. Please reconnect.",
          },
          { status: 401 }
        );
      }
      throw new Error(driveJson.error?.message || `Google Drive upload failed (${driveRes.status})`);
    }

    return NextResponse.json({
      id: driveJson.id,
      name: driveJson.name || title,
      url: `https://docs.google.com/document/d/${driveJson.id}/edit`,
    });
  } catch (err) {
    const message = sanitizeErrorMessage(err, "Failed to export resume to Google Docs");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
