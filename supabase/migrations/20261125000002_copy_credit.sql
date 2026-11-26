-- =====================================================================
-- Crédito das cópias quando o original some.
--
-- A cópia (origin_recipe_id) é uma versão fixa: não acompanha edições do original.
-- O crédito (origin_author_name) vale enquanto o original existir: excluído o original
-- (ou a conta do autor, que exclui as receitas dele), todas as cópias passam a mostrar "usuário".
-- Antes de excluir, o app avisa o autor de quantas receitas públicas de outras pessoas usam o preparo.
-- =====================================================================

create function public.recipes_clear_copy_credit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.recipes set origin_author_name = null
   where origin_recipe_id = old.id and origin_author_name is not null;
  return null;
end;
$$;

create trigger recipes_clear_copy_credit
  after delete on public.recipes
  for each row execute function public.recipes_clear_copy_credit();

-- Quantas receitas públicas de outras pessoas usam uma cópia deste preparo (só para o dono).
create function public.public_copy_uses(p_recipe uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct r.id)::int
    from public.recipes c
    join public.recipe_items ri on ri.sub_recipe_id = c.id
    join public.recipes r on r.id = ri.recipe_id
   where c.origin_recipe_id = p_recipe
     and r.visibility = 'PUBLIC'
     and r.user_id <> auth.uid()
     and exists (select 1 from public.recipes o where o.id = p_recipe and o.user_id = auth.uid());
$$;

revoke execute on function public.public_copy_uses(uuid) from public, anon;
grant execute on function public.public_copy_uses(uuid) to authenticated;
