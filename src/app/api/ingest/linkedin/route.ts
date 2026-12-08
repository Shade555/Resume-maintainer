import { NextResponse } from "next/server";
import { getLanguageModel, parseAIConfigFromHeaders } from "@/lib/ai/provider";
import { parseLinkedInExportZip, parseLinkedInPdfText } from "@/lib/ingest/linkedin";
import { extractTextFromPdfServer } from "@/lib/pdf/server-pdf";

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    const aiConfig = parseAIConfigFromHeaders(req.headers);
    const resolved = getLanguageModel(aiConfig);

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as { rawText?: string };
      if (!body.rawText || body.rawText.trim().length < 20) {
        return NextResponse.json({ error: "Missing raw LinkedIn PDF text" }, { status: 400 });
      }
      const result = await parseLinkedInPdfText(body.rawText, resolved.model);
      return NextResponse.json(result);
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a LinkedIn .pdf or .zip file" }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const fileName = file.name.toLowerCase();

    if (fileName.endsWith(".zip")) {
      const result = await parseLinkedInExportZip(bytes);
      return NextResponse.json(result);
    }

    if (fileName.endsWith(".pdf")) {
      const rawText = await extractTextFromPdfServer(bytes);
      const result = await parseLinkedInPdfText(rawText, resolved.model);
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: "Unsupported file format. Upload LinkedIn Save-to-PDF (.pdf) or Data Export (.zip)." },
      { status: 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse LinkedIn file";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
