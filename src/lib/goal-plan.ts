// Plano de aportes dentro de uma meta: depósitos mínimos por mês, depósitos reais, rendimento e checkpoints.
export type PlanRow = { m: string; min: number; real: number | null; note?: string };
export type GoalPlan = { rate: number; rows: PlanRow[] };
export type GoalDoc = { name: string; path: string; type: string; size: number; at: string };

const MES: Record<string, string> = { jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06", jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12" };
/** "dez/2026" → "2026-12"; aceita também "2026-12", datas do Excel (Date) e "12/2026". */
export function parseMonth(v: unknown): string | null {
  if (v instanceof Date && !isNaN(+v)) return v.toISOString().slice(0, 7);
  const s = String(v ?? "").trim().toLowerCase();
  let m = s.match(/^([a-zç]{3})[a-zç]*[\/\s-]+(\d{2,4})$/); if (m && MES[m[1]]) return `${m[2].length === 2 ? "20" + m[2] : m[2]}-${MES[m[1]]}`;
  m = s.match(/^(\d{4})-(\d{2})/); if (m) return `${m[1]}-${m[2]}`;
  m = s.match(/^(\d{1,2})\/(\d{4})$/); if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  return null;
}
const num = (v: unknown) => { if (typeof v === "number") return v; const n = Number(String(v ?? "").replace(/[R$\s.]/g, "").replace(",", ".")); return Number.isFinite(n) ? n : null; };

/** Lê a planilha (linhas já extraídas): acha o cabeçalho "Mês", a coluna de depósito mínimo, o real e a observação; meta e rendimento no topo. */
export function planFromSheet(rows: unknown[][]): { plan: GoalPlan; target: number | null } | null {
  let rate = 0.009, target: number | null = null, head = -1;
  rows.forEach((r, i) => {
    const a = String(r[0] ?? "").toLowerCase();
    if (/rendimento/.test(a) && num(r[1]) != null) { const x = num(r[1])!; rate = x > 1 ? x / 100 : x; }
    if (/meta/.test(a) && num(r[1]) != null) target = num(r[1]);
    if (head < 0 && /^m[eê]s$/.test(a.trim())) head = i;
  });
  if (head < 0) return null;
  const h = rows[head].map((x) => String(x ?? "").toLowerCase());
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const cMin = col(/m[ií]nimo|planejad|previst/), cReal = col(/real/), cNote = col(/checkpoint|observa/);
  const out: PlanRow[] = [];
  for (const r of rows.slice(head + 1)) {
    const m = parseMonth(r[0]); if (!m) continue;
    const real = cReal >= 0 ? num(r[cReal]) : null;
    out.push({ m, min: Math.max(0, num(r[cMin >= 0 ? cMin : 1]) ?? 0), real: real != null && String(r[cReal] ?? "").trim() !== "" ? real : null, note: cNote >= 0 && r[cNote] ? String(r[cNote]).slice(0, 200) : undefined });
  }
  return out.length ? { plan: { rate: Math.min(0.05, Math.max(0, rate)), rows: out }, target } : null;
}

/** Linha a linha: saldo planejado (mínimos) e saldo real (depósitos feitos), com rendimento mensal sobre o saldo anterior. */
export function schedule(plan: GoalPlan, target: number, today: string) {
  const cur = today.slice(0, 7);
  let p = 0, r = 0, lastReal = -1;
  const rows = plan.rows.map((x, i) => {
    p = p * (1 + plan.rate) + x.min;
    const past = x.m <= cur;
    if (x.real != null) lastReal = i;
    r = r * (1 + plan.rate) + (x.real ?? 0);
    return { ...x, planned: Math.round(p), actual: past || x.real != null ? Math.round(r) : null, gap: x.real != null ? x.real - x.min : null, isNow: x.m === cur, past };
  });
  const nowRow = rows.find((x) => x.isNow) ?? [...rows].reverse().find((x) => x.past) ?? null;
  const balance = lastReal >= 0 ? rows[Math.max(lastReal, rows.findIndex((x) => x === nowRow))]?.actual ?? 0 : 0;
  const plannedNow = nowRow?.planned ?? 0;
  const final = rows.at(-1)?.planned ?? 0;
  return { rows, balance, plannedNow, ahead: balance - plannedNow, finalPlanned: final, reachesTarget: final >= target * 0.98, left: Math.max(0, target - balance) };
}
