"use client";
import { tierOf } from "@/lib/challenges";

const load = (src: string) => new Promise<HTMLImageElement | null>((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

/** Gera o card da medalha (1080×1350, formato de stories/feed) e compartilha ou baixa. */
export async function shareMedal(name: string, days: number) {
  const t = tierOf(days), W = 1080, H = 1350;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  const bg = await load("/cinema/cerimonia.webp");
  g.fillStyle = "#050505"; g.fillRect(0, 0, W, H);
  if (bg) { g.globalAlpha = 0.5; const s = Math.max(W / bg.width, H / bg.height); g.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s); g.globalAlpha = 1; }
  const glow = g.createRadialGradient(W / 2, 560, 0, W / 2, 560, 520); glow.addColorStop(0, t.color + "66"); glow.addColorStop(1, "transparent");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const medal = await load(`/cinema/medalhas/${days}.webp`);
  if (medal) g.drawImage(medal, W / 2 - 270, 290, 540, 540);
  else { const m = g.createRadialGradient(W / 2 - 60, 500, 20, W / 2, 560, 240); m.addColorStop(0, "#fff"); m.addColorStop(0.4, t.color); m.addColorStop(1, "#000"); g.fillStyle = m; g.beginPath(); g.arc(W / 2, 560, 230, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1a0d00"; g.font = "800 150px system-ui"; g.textAlign = "center"; g.fillText(String(days), W / 2, 610); }
  g.textAlign = "center"; g.fillStyle = "rgba(255,255,255,.6)"; g.font = "700 30px system-ui"; g.fillText("D E S A F I O   C O N C L U Í D O", W / 2, 200);
  g.fillStyle = "#fff"; g.font = "800 96px system-ui"; g.fillText(name.toUpperCase(), W / 2, 980, W - 120);
  g.fillStyle = t.color; g.font = "700 38px system-ui"; g.fillText(`${t.name.toUpperCase()} · ${days} DIAS`, W / 2, 1050);
  g.fillStyle = "rgba(255,255,255,.45)"; g.font = "600 32px system-ui"; g.fillText("brio.", W / 2, 1260);
  const blob: Blob = await new Promise((r) => cv.toBlob((b) => r(b!), "image/png"));
  const file = new File([blob], `brio-${name.toLowerCase().replace(/\s+/g, "-")}-${days}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) { try { await nav.share({ files: [file], title: `${name} · ${t.name}` }); return; } catch { /* cancelado */ return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
