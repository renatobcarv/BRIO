-- NOEMA dentro do BRIO: sessões de aprendizagem ativa (estudar → explicar → ser questionado → revisar).
-- Pode rodar mais de uma vez.
create table if not exists noema_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  topic text not null check (char_length(topic) between 2 and 160),
  level text not null default 'intermediario' check (level in ('iniciante','intermediario','avancado')),
  goal text,
  minutes int not null default 20 check (minutes between 5 and 60),
  intensity text not null default 'balanced' check (intensity in ('immersive','balanced','focus')),
  state text not null default 'ready' check (state in ('ready','studying','recording','transcript_review','questioning','completed')),
  checkpoint jsonb not null default '{}'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  plan jsonb not null default '{}'::jsonb,
  transcript text,
  assessment jsonb,
  answers jsonb not null default '[]'::jsonb,
  report jsonb,
  version int not null default 1
);
create table if not exists noema_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  session_id uuid not null references noema_sessions on delete cascade,
  concept_id text not null,
  concept text not null,
  due_at date not null,
  step int not null default 0,
  last_status text,
  history jsonb not null default '[]'::jsonb,
  unique (session_id, concept_id)
);
create index if not exists noema_sessions_owner on noema_sessions (user_id, created_at desc);
create index if not exists noema_reviews_due on noema_reviews (user_id, due_at);
do $$
declare t text;
begin
  foreach t in array array['noema_sessions','noema_reviews'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono" on %I', t);
    execute format('create policy "dono" on %I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
