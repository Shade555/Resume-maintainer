import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const copies = [
  {
    src: path.join(root, "node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm"),
    dest: path.join(root, "public/wasm/typst_ts_web_compiler_bg.wasm"),
  },
  {
    src: path.join(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
    dest: path.join(root, "public/pdfjs/pdf.worker.min.mjs"),
  },
];

for (const { src, dest } of copies) {
  if (!fs.existsSync(src)) {
    console.warn(`[copy-assets] skipping missing source: ${src}`);
    continue;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  console.log(`[copy-assets] copied ${path.basename(src)} -> ${path.relative(root, dest)}`);
}
