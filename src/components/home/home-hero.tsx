"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useXp } from "@/components/game/xp";
import { levelOf } from "@/lib/game";

const TZ = "America/Sao_Paulo";
function hi() {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date())) % 24;
  return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite";
}

export type HeroCard = { href: string; label: string; value: string; sub: string; dots?: string[]; bars?: { color: string; w: number }[] };

/** Topo da Home: arte de fundo, pílulas, saudação e cartões de vidro. */
export function HomeHero({ name, subtitle, rank, cards, month, grid }: {
  name: string; subtitle: string; rank?: string; cards: HeroCard[];
  month?: string; grid?: { day: number; on: boolean; today: boolean }[];
}) {
  const [g, setG] = useState("Olá");
  const { total, today } = useXp(), lv = levelOf(total);
  useEffect(() => setG(hi()), []);
  const done = (grid ?? []).filter((d) => d.on).length;
  return (
    <section className="hh rise" aria-label="Resumo de hoje">
      <div className="hh-art" aria-hidden />
      <div className="hh-top">
        <Link href="/status" className="hh-me" aria-label={`Perfil: nível ${lv.level}`}>
          <span className="hh-avatar">{name.slice(0, 2).toUpperCase()}</span>
          <span className="hh-me-t"><b>{name}{rank ? <em> · Rank {rank}</em> : null}</b>
            <span className="hh-xp"><i style={{ width: `${Math.max(3, lv.progress * 100)}%` }} /></span>
            <small>Nível {lv.level} · {lv.into}/{lv.need} XP{today > 0 ? <span> · +{today} hoje</span> : null}</small></span>
        </Link>
      </div>
      <nav className="hh-pills" aria-label="Atalhos">
        <Link href="/" className="on">Hoje</Link>
        <Link href="/sonhos">Sonhos</Link>
      </nav>
      <div className="hh-hello">
        <h1>{g}, {name}</h1>
        <p>{subtitle}</p>
      </div>
      <div className={`hh-cards ${grid ? "" : "hh-four"}`}>
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="hh-card">
            <span className="hh-chev" aria-hidden>›</span>
            <div className="hh-vis">
              {c.dots && <span className="hh-dots">{c.dots.map((d, i) => <i key={i} style={{ background: d }} />)}</span>}
              {c.bars && <span className="hh-bars">{c.bars.map((b, i) => <i key={i} style={{ background: b.color, flexGrow: Math.max(.08, b.w) }} />)}</span>}
            </div>
            <p className="hh-l">{c.label}</p>
            <p className="hh-v num">{c.value}</p>
            <p className="hh-s">{c.sub}</p>
          </Link>
        ))}
        {grid && <Link href="/status" className="hh-card hh-wide">
          <span className="hh-chev" aria-hidden>›</span>
          <p className="hh-l">Constância em {month}</p>
          <p className="hh-v num">{done} {done === 1 ? "dia completo" : "dias completos"}</p>
          <div className="hh-grid">{grid.map((d) => <i key={d.day} title={`Dia ${d.day}`} className={`${d.on ? "on" : ""} ${d.today ? "today" : ""}`} />)}</div>
        </Link>}
      </div>
    </section>
  );
}
