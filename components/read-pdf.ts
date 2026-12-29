// 選んだ PDF から、文字と位置を取り出す（iPhone の中だけで行い、PDF は外に送らない）
import type { TextItem } from "@/lib/menu-pdf";

const MAX_PAGES = 5;

export async function readPdf(file: File): Promise<TextItem[][]> {
  // 大きな部品なので、PDF を選んだときだけ読み込む。legacy は少し前の iPhone でも動く版
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), cMapUrl: "/pdfjs/cmaps/", cMapPacked: true });
  try {
    const doc = await task.promise;
    const pages: TextItem[][] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      pages.push(content.items.flatMap((i) => ("str" in i && i.str ? [{ text: i.str, x: i.transform[4] as number, y: i.transform[5] as number, width: i.width }] : [])));
    }
    return pages;
  } finally {
    void task.destroy();
  }
}
