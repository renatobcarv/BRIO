// Transforma uma arte pintada em sprite de pixel art: reduz, tira o fundo escuro, limita as cores e contorna.
export function pixelate(src: CanvasImageSource, w: number, h: number, size: number): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = size; c.height = size;
  const g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  // Mantém a proporção e centraliza.
  const k = Math.min(size / w, size / h), dw = Math.round(w * k), dh = Math.round(h * k);
  g.drawImage(src, Math.floor((size - dw) / 2), Math.floor((size - dh) / 2), dw, dh);
  const img = g.getImageData(0, 0, size, size), d = img.data, q = (v: number) => Math.min(255, Math.round(v / 36) * 36);
  for (let i = 0; i < d.length; i += 4) {
    const mx = Math.max(d[i], d[i + 1], d[i + 2]);
    if (mx < 30 || d[i + 3] < 90) { d[i + 3] = 0; continue; } // fundo escuro vira transparente
    d[i] = q(d[i]); d[i + 1] = q(d[i + 1]); d[i + 2] = q(d[i + 2]); d[i + 3] = 255; // paleta reduzida
  }
  // Contorno escuro de 1 pixel em volta da figura.
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= size || y >= size ? 0 : d[(y * size + x) * 4 + 3]);
  const out = new Uint8ClampedArray(d);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4; if (d[i + 3]) continue;
    if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) { out[i] = 12; out[i + 1] = 10; out[i + 2] = 14; out[i + 3] = 255; }
  }
  g.putImageData(new ImageData(out, size, size), 0, 0);
  return c;
}
