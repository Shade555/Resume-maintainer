import { NextResponse } from "next/server";
import { sanitizeErrorMessage } from "@/lib/ai/provider";
import { extractPdfLayoutSpec } from "@/lib/pdf/template-extractor";

const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a reference resume .pdf file." },
        { status: 400 }
      );
    }

    if (file.size > MAX_PDF_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Reference PDF exceeds 10 MB limit." },
        { status: 413 }
      );
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Only .pdf files can be cloned into a custom Typst template." },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const { spec, typstSource } = await extractPdfLayoutSpec(bytes, file.name);

    return NextResponse.json({
      spec,
      typstSource,
    });
  } catch (err) {
    const message = sanitizeErrorMessage(err, "Failed to extract layout from reference PDF.");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
