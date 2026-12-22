-- 2027 – RENAISSANCE : serveur de synchronisation (Supabase / PostgreSQL)
-- Le serveur ne stocke que des blocs déjà chiffrés sur l'appareil. Il ne connaît ni les tables, ni les dates, ni les contenus.
create sequence if not exists public.sync_rev;

create table if not exists public.sync_records (
  user_id    uuid   not null references auth.users(id) on delete cascade,
  id         uuid   not null,
  rev        bigint not null,
  data       text   not null check (length(data) < 8000000),
  stored_at  timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists ix_sync_records_rev on public.sync_records (user_id, rev);

create table if not exists public.vault_envelopes (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  rev       bigint not null,
  data      jsonb  not null,
  stored_at timestamptz not null default now()
);

-- Chaque compte ne voit que ses propres lignes. Aucune écriture directe : tout passe par les fonctions ci-dessous.
alter table public.sync_records    enable row level security;
alter table public.vault_envelopes enable row level security;
drop policy if exists own_records on public.sync_records;
drop policy if exists own_envelope on public.vault_envelopes;
create policy own_records  on public.sync_records    for select to authenticated using (user_id = (select auth.uid()));
create policy own_envelope on public.vault_envelopes for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.sync_records, public.vault_envelopes from anon, authenticated;
revoke all on sequence public.sync_rev from anon, authenticated;
grant select on public.sync_records, public.vault_envelopes to authenticated;

-- Écriture conditionnelle : acceptée seulement si l'appareil connaissait la dernière révision.
-- Sinon la version du serveur est renvoyée et l'appareil gère le conflit. Rien n'est écrasé en silence.
create or replace function public.push_records(items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); it jsonb; cur public.sync_records; new_rev bigint; res jsonb := '[]'::jsonb;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if jsonb_array_length(items) > 200 then raise exception 'too many items'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0)); -- garde les révisions dans l'ordre de validation
  for it in select * from jsonb_array_elements(items) loop
    select * into cur from public.sync_records r where r.user_id = uid and r.id = (it->>'id')::uuid;
    if coalesce(cur.rev, 0) = (it->>'base_rev')::bigint then
      new_rev := nextval('public.sync_rev');
      insert into public.sync_records (user_id, id, rev, data) values (uid, (it->>'id')::uuid, new_rev, it->>'data')
      on conflict (user_id, id) do update set rev = excluded.rev, data = excluded.data, stored_at = now();
      res := res || jsonb_build_object('id', it->>'id', 'ok', true, 'rev', new_rev);
    elsif cur.rev is null then
      -- La ligne n'existe plus côté serveur (projet recréé) : on l'accepte de nouveau.
      new_rev := nextval('public.sync_rev');
      insert into public.sync_records (user_id, id, rev, data) values (uid, (it->>'id')::uuid, new_rev, it->>'data');
      res := res || jsonb_build_object('id', it->>'id', 'ok', true, 'rev', new_rev);
    else
      res := res || jsonb_build_object('id', it->>'id', 'ok', false, 'rev', cur.rev, 'data', cur.data);
    end if;
  end loop;
  return res;
end $$;

create or replace function public.pull_records(after bigint, max_rows int) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'rev', x.rev, 'data', x.data) order by x.rev), '[]'::jsonb)
  from (select r.id, r.rev, r.data from public.sync_records r where r.user_id = (select auth.uid()) and r.rev > after order by r.rev limit least(max_rows, 500)) x
$$;

create or replace function public.get_envelope() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('rev', e.rev, 'data', e.data) from public.vault_envelopes e where e.user_id = (select auth.uid())
$$;

create or replace function public.put_envelope(new_data jsonb, base_rev bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cur bigint; r bigint;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if length(new_data::text) > 20000 then raise exception 'too large'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select e.rev into cur from public.vault_envelopes e where e.user_id = uid;
  if coalesce(cur, 0) <> base_rev then return jsonb_build_object('ok', false, 'rev', cur); end if;
  r := nextval('public.sync_rev');
  insert into public.vault_envelopes (user_id, rev, data) values (uid, r, new_data)
  on conflict (user_id) do update set rev = excluded.rev, data = excluded.data, stored_at = now();
  return jsonb_build_object('ok', true, 'rev', r);
end $$;

revoke all on function public.push_records(jsonb), public.pull_records(bigint, int), public.get_envelope(), public.put_envelope(jsonb, bigint) from public, anon;
grant execute on function public.push_records(jsonb), public.pull_records(bigint, int), public.get_envelope(), public.put_envelope(jsonb, bigint) to authenticated;
