-- Open Finance (Pluggy): bancos conectados e identificador externo das transações importadas.
create table if not exists pluggy_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  item_id text not null,
  connector text,
  status text,
  last_sync timestamptz,
  unique (user_id, item_id)
);
alter table pluggy_items enable row level security;
drop policy if exists "dono" on pluggy_items;
create policy "dono" on pluggy_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table finance_items add column if not exists ext_id text;
create unique index if not exists finance_items_ext on finance_items (user_id, ext_id) where ext_id is not null;

-- Saldos das contas conectadas (atualizados a cada sincronização)
alter table pluggy_items add column if not exists accounts jsonb not null default '[]';
