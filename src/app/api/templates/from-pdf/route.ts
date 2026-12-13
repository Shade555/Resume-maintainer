import { NextResponse } from "next/server";
import { extractPdfLayoutSpec } from "@/lib/pdf/template-extractor";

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
    const message =
      err instanceof Error ? err.message : "Failed to extract layout from reference PDF.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
