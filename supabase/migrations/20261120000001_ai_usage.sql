-- Cota mensal de uso da IA (gerar receita / importar de rede social).
--   Cada conta tem um limite por mês (ai_monthly_limit). A Edge Function import-recipe
--   consulta a cota antes de chamar a IA e só consome depois que deu certo.
--   Base para os créditos pagos no futuro.

create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, month)
);

alter table public.ai_usage enable row level security;

-- A pessoa só lê a própria linha; escrita só pelas funções abaixo.
create policy "ai_usage_select_own" on public.ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.ai_usage from anon;
revoke insert, update, delete on public.ai_usage from authenticated;

-- Limite mensal gratuito.
create function public.ai_monthly_limit()
returns integer
language sql
immutable
set search_path = ''
as $$ select 20 $$;

-- Uso do mês atual: { used, quota }.
create function public.ai_quota_status()
returns table (used integer, quota integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(
      (select u.count from public.ai_usage u
        where u.user_id = auth.uid() and u.month = date_trunc('month', now())::date),
      0
    ),
    public.ai_monthly_limit();
$$;

-- Consome 1 uso do mês (atômico). Falha com 'ai_quota_exceeded' se já atingiu o limite.
create function public.ai_quota_consume()
returns table (used integer, quota integer)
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

  insert into public.ai_usage (user_id, month, count)
  values (auth.uid(), date_trunc('month', now())::date, 1)
  on conflict (user_id, month) do update
    set count = public.ai_usage.count + 1
    where public.ai_usage.count < public.ai_monthly_limit()
  returning public.ai_usage.count into v_count;

  if v_count is null then
    raise exception 'ai_quota_exceeded' using errcode = 'P0001';
  end if;

  return query select v_count, public.ai_monthly_limit();
end;
$$;

revoke execute on function public.ai_quota_status() from public, anon;
revoke execute on function public.ai_quota_consume() from public, anon;
grant execute on function public.ai_quota_status() to authenticated;
grant execute on function public.ai_quota_consume() to authenticated;
