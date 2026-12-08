import { NextResponse } from "next/server";
import { getResumeRecord } from "@/lib/db/store";
import { compileWithTypstCli } from "@/lib/pdf/server-pdf";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;
  const cleanUser = username.replace(/\.pdf$/i, "").toLowerCase();
  const record = await getResumeRecord(cleanUser, "master");

  if (!record || !record.isPublished) {
    return NextResponse.json(
      {
        error: `No published resume found for "${cleanUser}". Open Studio and click "Publish Live PDF" first.`,
      },
      { status: 404 }
    );
  }

  let pdfBytes: Buffer | Uint8Array | null = null;
  if (record.pdfBase64) {
    pdfBytes = Buffer.from(record.pdfBase64, "base64");
  } else {
    pdfBytes = await compileWithTypstCli(record.data);
  }

  if (!pdfBytes) {
    return NextResponse.json(
      {
        error:
          "PDF artifact not yet uploaded for this profile and native typst CLI is not installed on server. Open Studio and click 'Publish Live PDF'.",
      },
      { status: 404 }
    );
  }

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${cleanUser}-resume.pdf"`,
      "Cache-Control": "public, max-age=60, s-maxage=300",
    },
  });
}
