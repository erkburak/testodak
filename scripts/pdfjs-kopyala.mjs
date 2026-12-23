// Tarayıcıda PDF açmak için gereken dosyaları kurulu sürümden public/pdfjs altına kopyalar.
import fs from "node:fs"; const s = "node_modules/pdfjs-dist", d = "public/pdfjs"; fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(`${s}/legacy/build/pdf.worker.min.mjs`, `${d}/pdf.worker.min.mjs`); fs.cpSync(`${s}/wasm`, `${d}/wasm`, { recursive: true });
