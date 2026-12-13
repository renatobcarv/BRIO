"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { matches, sectionOf } from "@/lib/sections";

/** Topo com arte em tela cheia para cada pilar. Arte: /hero/<pilar>.webp (até existir, um degradê). */
export function SectionHero({ hide = [] }: { hide?: string[] }) {
  const path = usePathname();
  const s = sectionOf(path);
  if (!s || path === "/" || path.startsWith("/boas-vindas")) return null;
  const members = s.members.filter((m) => !hide.includes(m.href));
  const cur = members.find((m) => matches(path, m.href));
  return (
    <section className="hh sh" aria-label={s.label}>
      <div className="hh-art" aria-hidden style={{ ["--art" as string]: `url('/hero/${s.key}.webp')` }} />
      {members.length > 1 && <nav className="hh-pills" aria-label={`Áreas de ${s.label}`}>
        {members.map((m) => <Link key={m.href} href={m.href} className={cur?.href === m.href ? "on" : ""} aria-current={cur?.href === m.href ? "page" : undefined}>{m.label}</Link>)}
      </nav>}
      <div className="hh-hello sh-hello">
        <h1>{members.length > 1 && cur ? cur.label : s.label}</h1>
        <p>{s.sub}</p>
      </div>
    </section>
  );
}
