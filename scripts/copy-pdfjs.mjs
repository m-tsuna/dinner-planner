// PDF の日本語を読むための表（cmaps）を、公開用のフォルダに写す。dev・build の前に自動で動く
import fs from "node:fs";
fs.cpSync("node_modules/pdfjs-dist/cmaps", "public/pdfjs/cmaps", { recursive: true });
