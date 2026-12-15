import Image from "next/image";
import Link from "next/link";
import { PageHeader, Verse } from "@/components/ui";
import { HI } from "@/components/hunt-icons";
import { Boxes, NetWorth } from "@/components/finance/finance";
import { Investments, type Inv, type Move } from "@/components/finance/invest";
import { todayISO } from "@/lib/date";
import { Budget, MoneyShell, type Tx } from "@/components/finance/money";
import { FinanceChat } from "@/components/finance/chat";
import { Reports } from "@/components/finance/reports";
import { OpenFinance } from "@/components/finance/open-finance";
import { RulesManager } from "@/components/finance/rules";
import { ImportStatement } from "@/components/finance/import";
import { addMonths, isoMonthParam, monthLabel } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const TABS = [["conversar", "Conversar"], ["resumo", "Resumo"], ["contas", "Contas"], ["lancamentos", "Lançamentos"], ["orcamento", "Orçamento"], ["relatorios", "Relatórios"], ["caixinhas", "Caixinhas"], ["investimentos", "Investimentos"], ["patrimonio", "Patrimônio"]] as const;
const num = <T extends Record<string, unknown>>(r: T, ...keys: string[]) => ({ ...r, ...Object.fromEntries(keys.map((k) => [k, Number(r[k])])) });
const TX = "id,kind,name,amount,category,date,paid,recurring,note,month";

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string; m?: string }> }) {
  const sp = await searchParams;
  const tab = sp.aba ?? "resumo";
  const month = isoMonthParam(sp.m);
  const sb = await createClient();
  const s = await getSettings(sb);
  const monthNav = ["resumo", "lancamentos", "orcamento", "relatorios", "patrimonio"].includes(tab);
  const toTx = (r: Record<string, unknown>) => ({ ...num(r, "amount"), paid: r.paid !== false, recurring: !!r.recurring }) as unknown as Tx;

  let content: React.ReactNode;
  if (tab === "conversar") {
    // Conversa dura 24 h: apaga as mensagens antigas ao abrir.
    const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
    await sb.from("finance_chat_messages").delete().lt("created_at", dayAgo);
    await sb.from("finance_chat_proposals").delete().lt("created_at", dayAgo).neq("status", "confirmed");
    const [m, p] = await Promise.all([
      sb.from("finance_chat_messages").select("role,content").gte("created_at", dayAgo).order("created_at", { ascending: false }).limit(50),
      sb.from("finance_chat_proposals").select("id,kind,summary,status").eq("status", "pending").order("created_at"),
    ]);
    content = m.error
      ? <p className="glass p-5 text-sm text-[#ff453a]">Rode a migração <code>supabase/migrations/20261112000000_assistente.sql</code> no Supabase para usar o assistente.</p>
      : <FinanceChat initial={(m.data ?? []).reverse() as { role: "user" | "assistant"; content: string }[]} pending={p.data ?? []} />;
  } else if (tab === "resumo" || tab === "lancamentos" || tab === "orcamento") {
    const from = addMonths(month, -5);
    const [curI, range, prevRec, instQ] = await Promise.all([
      sb.from("finance_items").select(TX + ",inst_group,inst_no,inst_total").eq("month", month),
      sb.from("finance_items").select("month,kind,amount").gte("month", from).lte("month", month),
      sb.from("finance_items").select("id").eq("month", addMonths(month, -1)).eq("recurring", true).limit(1),
      sb.from("finance_items").select("inst_group,inst_no,inst_total,amount,name,date,paid").not("inst_group", "is", null).limit(3000),
    ]);
    // Sem a migração de parcelas: lê as colunas antigas.
    const cur = curI.error ? await sb.from("finance_items").select(TX).eq("month", month) : curI;
    const txs = ((cur.data ?? []) as unknown as Record<string, unknown>[]).map(toTx);
    const groups = new Map<string, { name: string; total: number; n: number; paidN: number; left: number; next: string | null; last: string }>();
    for (const r of (instQ.error ? [] : instQ.data ?? []) as { inst_group: string; inst_no: number; inst_total: number; amount: number; name: string; date: string; paid: boolean }[]) {
      const g = groups.get(r.inst_group) ?? { name: r.name.replace(/\s*\(\d+\/\d+\)\s*$/, ""), total: 0, n: r.inst_total, paidN: 0, left: 0, next: null, last: r.date };
      g.total += Number(r.amount); if (r.paid) g.paidN++; else { g.left += Number(r.amount); if (!g.next || r.date < g.next) g.next = r.date; }
      if (r.date > g.last) g.last = r.date; groups.set(r.inst_group, g);
    }
    const installments = [...groups].map(([id, g]) => ({ id, ...g })).filter((g) => g.left > 0).sort((a, b) => (a.next ?? "").localeCompare(b.next ?? ""));
    const all = (range.data ?? []).map((r) => ({ ...r, amount: Number(r.amount) }));
    const history = Array.from({ length: 6 }, (_, i) => { const m = addMonths(from, i); const l = all.filter((r) => r.month === m);
      return { month: m, income: l.filter((r) => r.kind === "receita").reduce((a, r) => a + r.amount, 0), expense: l.filter((r) => r.kind !== "receita").reduce((a, r) => a + r.amount, 0) }; });
    const prevTxs = all.filter((r) => r.month === addMonths(month, -1)) as unknown as Tx[];
    content = tab === "orcamento" ? <Budget txs={txs} cats={s.finance_categories} />
      : <MoneyShell view={tab} month={month} txs={txs} prevTxs={prevTxs} history={history} cats={s.finance_categories} hasRecurringPrev={(prevRec.data ?? []).length > 0} installments={installments} />;
  } else if (tab === "contas") {
    content = <>
      <section className="span-all glass rise p-5 mb-4"><OpenFinance bare /></section>
      <section className="glass rise p-5 mb-4"><p className="label">Regras de categorização</p><div className="mt-3"><RulesManager cats={s.finance_categories} /></div></section>
      <section className="glass rise p-5 mb-4"><p className="label">Importar extrato (OFX/CSV)</p><p className="text-[13px] text-white/55 mt-1">Para bancos fora do Open Finance: baixe o extrato no app do banco e importe aqui.</p><ImportStatement cats={s.finance_categories} /></section>
    </>;
  } else if (tab === "relatorios") {
    const from = addMonths(month, -11);
    const { data } = await sb.from("finance_items").select("month,kind,amount,category").gte("month", from).lte("month", month).limit(20000);
    const months = Array.from({ length: 12 }, (_, i) => addMonths(from, i));
    content = <Reports rows={(data ?? []).map((r) => ({ ...r, amount: Number(r.amount) }))} months={months} cats={s.finance_categories} />;
  } else if (tab === "investimentos") {
    const today = todayISO();
    const [inv, mv, exp] = await Promise.all([
      sb.from("investments").select("*").order("created_at"),
      sb.from("investment_moves").select("id,investment_id,date,kind,amount,balance_after").gte("date", addMonths(today.slice(0, 7) + "-01", -12)),
      sb.from("finance_items").select("month,kind,amount").gte("month", addMonths(today.slice(0, 7) + "-01", -3)).lt("month", today.slice(0, 7) + "-01").neq("kind", "receita"),
    ]);
    const items = (inv.data ?? []).map((r) => ({ ...r, amount: Number(r.amount), invested: Number(r.invested ?? r.amount), rate_aa: Number(r.rate_aa), monthly: Number(r.monthly ?? 0),
      type: r.type ?? "renda_fixa", liquidity: r.liquidity ?? "diaria", is_reserve: !!r.is_reserve })) as Inv[];
    const moves = (mv.data ?? []).map((m) => ({ ...m, amount: Number(m.amount), balance_after: Number(m.balance_after) })) as Move[];
    const expMonths = new Set((exp.data ?? []).map((e) => e.month)).size;
    const monthlyCost = expMonths ? (exp.data ?? []).reduce((a, e) => a + Number(e.amount), 0) / expMonths : 0;
    content = <>
      {mv.error && <p className="glass p-4 mb-4 text-sm text-[#ff453a]">Para aportes, resgates e histórico, rode a migração <code>supabase/migrations/20261107000000_investimentos.sql</code> no Supabase.</p>}
      <Investments items={items} moves={moves} monthlyCost={monthlyCost} today={today} />
    </>;
  } else if (tab === "caixinhas") {
    const [{ data }, gq] = await Promise.all([sb.from("savings_boxes").select("id,name,target,monthly,saved,color").order("created_at"),
      sb.from("goals").select("id,title,area,unit,target,auto_source,auto_ref").order("created_at")]);
    const goals = (gq.data ?? []).filter((g) => g.area === "financeira" || g.unit === "R$" || g.auto_source === "savings_box").map((g) => ({ id: g.id as string, title: g.title as string, target: Number(g.target), boxId: g.auto_source === "savings_box" ? (g.auto_ref as string | null) : null }));
    const pr = ((s as { prefs?: Record<string, unknown> }).prefs ?? {}) as { boxExtra?: Record<string, { deadline: string | null; yieldPct: number }>; boxMoves?: Record<string, { d: string; v: number }[]> };
    content = <Boxes items={(data ?? []).map((r) => num(r, "target", "monthly", "saved"))} goals={goals} extra={pr.boxExtra ?? {}} moves={pr.boxMoves ?? {}} />;
  } else {
    const { data } = await sb.from("net_worth_items").select("id,month,kind,name,amount").order("created_at");
    const all = (data ?? []).map((r) => num(r, "amount"));
    const months = [...new Set(all.map((r) => r.month))].sort();
    const history = months.map((m) => ({ month: m, value: all.filter((r) => r.month === m).reduce((a, r) => a + (r.kind === "ativo" ? r.amount : -r.amount), 0) }));
    content = <NetWorth month={month} items={all.filter((r) => r.month === month)} history={history} />;
  }
  const href = (t: string, m = month) => `/financas?aba=${t}&m=${m.slice(0, 7)}`;

  const sumQ = await sb.from("finance_items").select("kind,amount,paid").eq("month", month);
  const sumL = (sumQ.data ?? []).map((r) => ({ ...r, amount: Number(r.amount) }));
  const inc = sumL.filter((r) => r.kind === "receita").reduce((a, r) => a + r.amount, 0), exp = sumL.filter((r) => r.kind !== "receita").reduce((a, r) => a + r.amount, 0);
  const toPay = sumL.filter((r) => r.kind !== "receita" && !r.paid).reduce((a, r) => a + r.amount, 0);
  const brl0 = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

  return (
    <div className="dash-auto" style={{ ["--accent" as string]: "#fafafa" }}>
      <PageHeader eyebrow="Finanças" title="Dinheiro com propósito" icon={HI.coin} line="Dinheiro é ferramenta. Ordem antes de conforto." />
      <section className="span-all mb-5">
        <h2 className="text-[clamp(24px,4vw,34px)] font-semibold tracking-[-.03em] num">{brl0(inc - exp)} <span className="text-[15px] font-normal text-muted tracking-normal">de saldo em {monthLabel(month)}</span></h2>
        <p className="mt-1 text-[15px] text-muted">{inc ? `${Math.round((exp / inc) * 100)}% da renda já comprometida` : "Lance as entradas do mês para ver o saldo."}</p>
        <div className="hh-cards !mt-5 lg:!grid-cols-3">
          <Link href={href("lancamentos")} className="hh-card"><span className="hh-chev" aria-hidden>›</span><div className="hh-vis"><span className="hh-bars"><i style={{ background: "#30d158", flexGrow: 1 }} /></span></div><p className="hh-l">Entradas</p><p className="hh-v num">{brl0(inc)}</p><p className="hh-s">no mês</p></Link>
          <Link href={href("lancamentos")} className="hh-card"><span className="hh-chev" aria-hidden>›</span><div className="hh-vis"><span className="hh-bars"><i style={{ background: "#fafafa", flexGrow: Math.max(.05, inc ? Math.min(1, exp / inc) : 1) }} /><i style={{ background: "#27272a", flexGrow: Math.max(.05, inc ? 1 - Math.min(1, exp / inc) : 0) }} /></span></div><p className="hh-l">Saídas</p><p className="hh-v num">{brl0(exp)}</p><p className="hh-s">{inc ? `${Math.round((exp / inc) * 100)}% da renda` : "sem renda lançada"}</p></Link>
          <Link href={href("lancamentos")} className="hh-card hh-wide lg:!col-auto"><span className="hh-chev" aria-hidden>›</span><div className="hh-vis"><span className="hh-bars"><i style={{ background: toPay > 0 ? "#ff9f0a" : "#27272a", flexGrow: 1 }} /></span></div><p className="hh-l">A pagar</p><p className="hh-v num">{brl0(toPay)}</p><p className="hh-s">{toPay > 0 ? "contas em aberto" : "tudo pago"}</p></Link>
        </div>
      </section>
      <nav aria-label="Seções de finanças" className="span-all sticky top-0 z-30 -mx-4 px-4 py-2 mb-4 bg-[#09090b]/85 backdrop-blur-xl md:static md:mx-0 md:px-0 md:bg-transparent md:backdrop-blur-none">
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {TABS.map(([k, l]) => { const on = tab === k; return (
            <Link key={k} href={href(k)} aria-current={on ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-[14px] font-medium whitespace-nowrap transition-colors ${on ? "bg-[#fafafa] text-[#09090b] border-[#fafafa]" : "bg-[#18181b] text-[#d4d4d8] border-white/[.08] hover:bg-[#27272a]"}`}>
              <Image src={`/financas/${k}.webp`} alt="" width={28} height={28} unoptimized className="h-7 w-7 rounded-full object-contain" />
              {l}</Link>); })}
        </div>
      </nav>
      {monthNav && (
        <nav className="span-all mb-4 flex items-center justify-between gap-2" aria-label="Mês">
          <Link className="grid h-11 w-11 place-items-center rounded-full bg-[#18181b] border border-white/[.08] text-lg" href={href(tab, addMonths(month, -1))} aria-label="Mês anterior">‹</Link>
          <p className="num text-lg font-medium capitalize">{monthLabel(month)}</p>
          <Link className="grid h-11 w-11 place-items-center rounded-full bg-[#18181b] border border-white/[.08] text-lg" href={href(tab, addMonths(month, 1))} aria-label="Próximo mês">›</Link>
        </nav>
      )}
      <div key={tab + month} className="contents">{content}</div>
      {tab !== "conversar" && <Verse area="financas" />}
    </div>
  );
}
