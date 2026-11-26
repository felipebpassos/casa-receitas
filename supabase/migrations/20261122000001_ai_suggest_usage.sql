-- Limite diário de pedidos de ideias de pratos ("com o que tenho em casa").
--   As ideias não gastam a cota mensal (ai_usage): só a receita completa gasta.
--   Para evitar abuso, cada conta tem um limite por dia (ai_suggest_daily_limit).

create table public.ai_suggest_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_suggest_usage enable row level security;

create policy "ai_suggest_usage_select_own" on public.ai_suggest_usage
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.ai_suggest_usage from anon;
revoke insert, update, delete on public.ai_suggest_usage from authenticated;

create function public.ai_suggest_daily_limit()
returns integer
language sql
immutable
set search_path = ''
as $$ select 10 $$;

-- Consome 1 pedido de ideias do dia (atômico). Falha com 'ai_suggest_exceeded' no limite.
create function public.ai_suggest_consume()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  insert into public.ai_suggest_usage (user_id, day, count)
  values (auth.uid(), (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (user_id, day) do update
    set count = public.ai_suggest_usage.count + 1
    where public.ai_suggest_usage.count < public.ai_suggest_daily_limit()
  returning public.ai_suggest_usage.count into v_count;

  if v_count is null then
    raise exception 'ai_suggest_exceeded' using errcode = 'P0001';
  end if;

  return v_count;
end;
$$;

revoke execute on function public.ai_suggest_consume() from public, anon;
grant execute on function public.ai_suggest_consume() to authenticated;
