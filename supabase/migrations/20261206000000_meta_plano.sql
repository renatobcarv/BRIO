-- Plano de aportes e documentos anexados dentro de uma meta.
alter table goals add column if not exists plan jsonb;
alter table goals add column if not exists docs jsonb not null default '[]';
