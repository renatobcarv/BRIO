-- NOEMA: favoritos (RF20). Pode rodar mais de uma vez.
alter table noema_sessions add column if not exists favorite boolean not null default false;
create index if not exists noema_sessions_fav on noema_sessions (user_id, favorite) where favorite;
