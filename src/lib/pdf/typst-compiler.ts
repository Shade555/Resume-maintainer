"use client";

import type { LayoutOverrides, Resume, ResumeTheme } from "@/lib/schema/resume";

export interface TypstCompileResult {
  pdfBytes: Uint8Array;
  compileMs: number;
  diagnostics: string[];
  appliedOverrides: Required<LayoutOverrides>;
}

const DEFAULT_OVERRIDES: Record<ResumeTheme, Required<LayoutOverrides>> = {
  "ats-2026": {
    fontSize: 10,
    marginV: 0.5,
    marginH: 0.55,
    sectionGap: 4,
    itemGap: 2,
  },
  "classic-academic": {
    fontSize: 9.2,
    marginV: 0.36,
    marginH: 0.46,
    sectionGap: 4.5,
    itemGap: 2.4,
  },
  "jake-ats": {
    fontSize: 10.2,
    marginV: 0.42,
    marginH: 0.48,
    sectionGap: 6,
    itemGap: 3.5,
  },
  "minimal-mono": {
    fontSize: 9.8,
    marginV: 0.45,
    marginH: 0.5,
    sectionGap: 7,
    itemGap: 4,
  },
  "compact-tech": {
    fontSize: 9.5,
    marginV: 0.38,
    marginH: 0.42,
    sectionGap: 5.5,
    itemGap: 3,
  },
  custom: {
    fontSize: 9.8,
    marginV: 0.42,
    marginH: 0.5,
    sectionGap: 5.5,
    itemGap: 3,
  },
};

export const TIGHT_FIT_STEPS: Array<Partial<LayoutOverrides>> = [
  {}, // step 0: default
  { fontSize: 9.7, marginV: 0.36, marginH: 0.42, sectionGap: 4.8, itemGap: 2.6 },
  { fontSize: 9.2, marginV: 0.31, marginH: 0.38, sectionGap: 4.0, itemGap: 2.0 },
];

type TypstCompilerInstance = Awaited<
  ReturnType<typeof import("@myriaddreamin/typst.ts/compiler")["createTypstCompiler"]>
>;

let compilerPromise: Promise<TypstCompilerInstance> | null = null;
const templateCache = new Map<ResumeTheme, string>();
let compileMutex: Promise<void> = Promise.resolve();

async function getCompiler(): Promise<TypstCompilerInstance> {
  if (!compilerPromise) {
    compilerPromise = (async () => {
      const [{ createTypstCompiler }, { loadFonts }] = await Promise.all([
        import("@myriaddreamin/typst.ts/compiler"),
        import("@myriaddreamin/typst.ts/options.init"),
      ]);
      const compiler = createTypstCompiler();
      await compiler.init({
        getModule: () => "/wasm/typst_ts_web_compiler_bg.wasm",
        beforeBuild: [
          loadFonts(
            [
              "/fonts/LibertinusSerif-Regular.otf",
              "/fonts/LibertinusSerif-Bold.otf",
              "/fonts/LibertinusSerif-Italic.otf",
              "/fonts/LibertinusSerif-BoldItalic.otf",
              "/fonts/DejaVuSansMono.ttf",
              "/fonts/DejaVuSansMono-Bold.ttf",
            ],
            { assets: false }
          ),
        ],
      });
      return compiler;
    })();
  }
  return compilerPromise;
}

export async function fetchTypstTemplate(theme: ResumeTheme): Promise<string> {
  if (theme === "custom") {
    return fetchTypstTemplate("ats-2026");
  }
  const cached = templateCache.get(theme);
  if (cached) return cached;

  const res = await fetch(`/api/templates/${encodeURIComponent(theme)}`);
  if (!res.ok) {
    throw new Error(`Failed to load Typst template "${theme}"`);
  }
  const source = await res.text();
  templateCache.set(theme, source);
  return source;
}

/**
 * Compiles canonical resume.json into real PDF bytes inside the browser via Typst WASM.
 * Serialized with a lightweight promise mutex to keep virtual FS state deterministic.
 */
export async function compileResumeToPdf(
  resume: Resume,
  overrideStep?: Partial<LayoutOverrides>
): Promise<TypstCompileResult> {
  let release!: () => void;
  const prev = compileMutex;
  compileMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;

  try {
    const start = performance.now();
    const theme = resume.meta.theme ?? "ats-2026";
    const [compiler, templateSource] = await Promise.all([
      getCompiler(),
      theme === "custom" && resume.meta.customTemplateTypst?.trim()
        ? Promise.resolve(resume.meta.customTemplateTypst)
        : fetchTypstTemplate(theme),
    ]);

    const base = DEFAULT_OVERRIDES[theme];
    const appliedOverrides: Required<LayoutOverrides> = {
      fontSize: overrideStep?.fontSize ?? resume.meta.layoutOverrides?.fontSize ?? base.fontSize,
      marginV: overrideStep?.marginV ?? resume.meta.layoutOverrides?.marginV ?? base.marginV,
      marginH: overrideStep?.marginH ?? resume.meta.layoutOverrides?.marginH ?? base.marginH,
      sectionGap:
        overrideStep?.sectionGap ?? resume.meta.layoutOverrides?.sectionGap ?? base.sectionGap,
      itemGap: overrideStep?.itemGap ?? resume.meta.layoutOverrides?.itemGap ?? base.itemGap,
    };

    const jsonBytes = new TextEncoder().encode(JSON.stringify(resume));
    await compiler.reset();
    compiler.resetShadow();
    compiler.mapShadow("/resume.json", jsonBytes);
    compiler.addSource("/main.typ", templateSource);

    const compiled = await compiler.compile({
      mainFilePath: "/main.typ",
      format: 1, // CompileFormatEnum.pdf
      diagnostics: "unix",
      inputs: {
        fontSize: String(appliedOverrides.fontSize),
        marginV: String(appliedOverrides.marginV),
        marginH: String(appliedOverrides.marginH),
        sectionGap: String(appliedOverrides.sectionGap),
        itemGap: String(appliedOverrides.itemGap),
      },
    });

    const compileMs = Math.round(performance.now() - start);
    const diagnostics = (compiled.diagnostics ?? []).map((d) => String(d));

    if (!compiled.result || compiled.result.length === 0) {
      throw new Error(
        diagnostics.join("\n") || "Typst WASM compiler returned empty PDF output."
      );
    }

    return {
      pdfBytes: compiled.result,
      compileMs,
      diagnostics,
      appliedOverrides,
    };
  } finally {
    release();
  }
}
