"use client";
/** Extrai o texto de um PDF no próprio navegador (o arquivo não sai do aparelho; só o texto vai para a sessão). */
export async function pdfText(file: File, maxChars = 40000): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/noema/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let text = "";
  for (let i = 1; i <= doc.numPages && text.length < maxChars; i++) {
    const page = await doc.getPage(i), c = await page.getTextContent();
    text += c.items.map((it) => ("str" in it ? it.str : "")).join(" ") + "\n";
  }
  return { text: text.replace(/[ \t]+/g, " ").slice(0, maxChars), pages: doc.numPages };
}
