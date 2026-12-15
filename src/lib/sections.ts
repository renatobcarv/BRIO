/** Os 6 pilares do menu. Cada pilar agrupa páginas que viram pílulas no topo. */
export type Section = { key: string; href: string; label: string; sub: string; members: { href: string; label: string }[] };
export const SECTIONS: Section[] = [
  { key: "inicio", href: "/", label: "Início", sub: "Seu dia e por quem você luta", members: [{ href: "/", label: "Hoje" }, { href: "/sonhos", label: "Sonhos" }] },
  { key: "sistema", href: "/sistema", label: "Sistema", sub: "Missões, evolução e recompensas num só lugar", members: [{ href: "/sistema/campanha", label: "Campanha" }, { href: "/sistema", label: "Missões" }, { href: "/status", label: "Perfil" }, { href: "/desafios", label: "Desafios" }, { href: "/metas", label: "Metas" }, { href: "/eventos", label: "Eventos" }, { href: "/mascote", label: "Mascote" }, { href: "/bestiario", label: "Bestiário" }] },
  { key: "corpo", href: "/treino", label: "Corpo", sub: "Treino, alimentação, estudo e leitura", members: [{ href: "/treino", label: "Treino" }, { href: "/dieta", label: "Dieta" }, { href: "/estudos", label: "Estudos" }, { href: "/livros", label: "Livros" }] },
  { key: "espirito", href: "/espiritual", label: "Espírito", sub: "Bíblia, estudo pessoal e ministério", members: [{ href: "/espiritual", label: "Espiritual" }, { href: "/pioneiro", label: "Pioneiro" }] },
  { key: "financas", href: "/financas", label: "Finanças", sub: "Saldo, orçamento, parcelas e caixinhas", members: [{ href: "/financas", label: "Finanças" }] },
  { key: "agenda", href: "/agenda", label: "Agenda", sub: "Seu tempo, seus compromissos", members: [{ href: "/agenda", label: "Agenda" }] },
];
export const matches = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/") || path.startsWith(href + "?"));
export function sectionOf(path: string) {
  return SECTIONS.find((s) => s.members.some((m) => matches(path, m.href))) ?? null;
}
