-- Explorar > Usuários para admin: todos os usuários em páginas, sem precisar do usuário exato.
--   q: trecho do nome de usuário (com ou sem @, maiúsculas ignoradas); vazio = todos.
--   Inclui quem ainda não confirmou o usuário. A própria pessoa logada fica de fora.
--   total_count: quantos usuários a busca tem (todas as páginas).
-- Quem não é admin continua só com search_public_profiles (usuário exato).

create function public.admin_list_profiles(
  q text default '',
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid,
  username text,
  username_confirmed boolean,
  recipe_count bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_term text := lower(ltrim(btrim(coalesce(q, '')), '@'));
begin
  if not public.is_admin() then
    raise exception 'Só administradores veem a lista de usuários.' using errcode = '42501';
  end if;

  -- strpos em vez de like: '_' é válido no usuário e seria curinga no like.
  return query
  select p.id, p.username, p.username_confirmed,
         (select count(*) from public.recipes r
           where r.user_id = p.id and r.visibility = 'PUBLIC' and r.origin_recipe_id is null),
         count(*) over ()
    from public.profiles p
   where p.id is distinct from auth.uid()
     and (v_term = '' or strpos(p.username, v_term) > 0)
   order by p.username
   limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.admin_list_profiles(text, int, int) from public, anon;
grant execute on function public.admin_list_profiles(text, int, int) to authenticated;
