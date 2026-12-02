-- Ranking semanal das masmorras. Tabela pública de leitura só com apelido (nome do mascote) e placar:
-- nada de e-mail ou dados pessoais. Cada conta só grava a própria linha.
create table if not exists public.ranking_semanal (
  user_id uuid not null references auth.users (id) on delete cascade,
  semana text not null,               -- segunda-feira da semana (AAAA-MM-DD)
  apelido text not null check (char_length(apelido) between 1 and 40),
  abismo int not null default 0,      -- profundidade máxima no Abismo na semana
  vitorias int not null default 0,    -- masmorras vencidas na semana
  chefes int not null default 0,      -- chefes derrotados na semana
  pontos int not null default 0,
  atualizado timestamptz not null default now(),
  primary key (user_id, semana)
);
create index if not exists ranking_semanal_semana_pontos on public.ranking_semanal (semana, pontos desc);

alter table public.ranking_semanal enable row level security;
drop policy if exists "ranking: todos leem" on public.ranking_semanal;
create policy "ranking: todos leem" on public.ranking_semanal for select to authenticated using (true);
drop policy if exists "ranking: dono grava" on public.ranking_semanal;
create policy "ranking: dono grava" on public.ranking_semanal for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "ranking: dono atualiza" on public.ranking_semanal;
create policy "ranking: dono atualiza" on public.ranking_semanal for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
