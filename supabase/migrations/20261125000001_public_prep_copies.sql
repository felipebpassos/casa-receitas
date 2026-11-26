-- =====================================================================
-- Preparo salvo de outra pessoa em receita pública.
--
-- Antes: cópia (origin_recipe_id) era sempre privada, e receita pública não podia usar uma.
-- Agora: a cópia de um PREPARO fica pública junto com a receita que a usa, desde que o
-- original esteja listado (aprovado pela equipe) no momento da publicação.
--   - A cópia é congelada: o dono do original edita ou exclui à vontade sem afetar quem usou.
--   - Nunca entra na busca (listed = false) nem no perfil de quem copiou; o crédito é do autor.
--   - Já pública, continua pública mesmo se o original sair da busca ou for excluído.
--   - Receita inteira salva de outra pessoa continua sem poder ser publicada.
-- =====================================================================

alter table public.recipes drop constraint recipes_copy_private;
alter table public.recipes
  add constraint recipes_copy_private check (origin_recipe_id is null or visibility = 'PRIVATE' or kind = 'PREP'),
  add constraint recipes_copy_unlisted check (origin_recipe_id is null or not listed);

-- Cópia nunca vai para a busca, e só fica pública (por qualquer caminho do app) se o original
-- estiver listado. Roda antes de recipes_guard_listing (ordem alfabética).
create function public.recipes_guard_copy()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.origin_recipe_id is null then
    return new;
  end if;
  new.listed := false;
  if current_user in ('anon', 'authenticated')
     and new.visibility = 'PUBLIC'
     and (tg_op = 'INSERT' or old.visibility <> 'PUBLIC')
     and (new.kind <> 'PREP' or not exists (
       select 1 from public.recipes o where o.id = new.origin_recipe_id and o.listed
     )) then
    raise exception 'O preparo "%" foi salvo de outra pessoa e não pode ser publicado.', new.name;
  end if;
  return new;
end;
$$;

create trigger recipes_guard_copy
  before insert or update on public.recipes
  for each row execute function public.recipes_guard_copy();

-- save_recipe: a mesma regra, com a mensagem antes de gravar os preparos como públicos.
create or replace function public.save_recipe(p jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p ->> 'id')::uuid;
  v_visibility text := coalesce(
    nullif(p ->> 'visibility', ''),
    case when coalesce((p ->> 'submit')::boolean, false) then 'PUBLIC' else 'PRIVATE' end
  );
  v_public boolean;
  v_admin boolean := public.is_admin();
  v_is_copy boolean := (p ->> 'origin_recipe_id') is not null;
  v_kind text;
  v_saved uuid;
  v_blocker text;
begin
  if auth.uid() is null then
    raise exception 'Faça login para salvar na nuvem.';
  end if;
  if v_visibility not in ('PRIVATE', 'PUBLIC') then
    raise exception 'Visibilidade inválida.';
  end if;
  v_public := v_visibility = 'PUBLIC';
  if coalesce(trim(p ->> 'name'), '') = '' then
    raise exception 'O nome da receita é obrigatório.';
  end if;
  if jsonb_array_length(coalesce(p -> 'items', '[]'::jsonb)) = 0 then
    raise exception 'Adicione ao menos um ingrediente.';
  end if;
  if v_public and v_is_copy then
    raise exception 'Receitas salvas de outras pessoas não podem ser publicadas.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p -> 'items') as t(e)
     where (e ->> 'ingredient_id') is not null
       and not exists (select 1 from public.ingredients i where i.id = (e ->> 'ingredient_id')::uuid)
  ) then
    raise exception 'Use apenas ingredientes do catálogo.';
  end if;

  -- O tipo não muda depois de criado: numa edição vale o que já está gravado.
  select r.kind into v_kind from public.recipes r where r.id = v_id;
  v_kind := coalesce(v_kind, nullif(p ->> 'kind', ''), 'RECIPE');
  if v_kind not in ('RECIPE', 'PREP') then
    raise exception 'Tipo de receita inválido.';
  end if;

  if not v_is_copy then
    if v_kind = 'PREP' and exists (
      select 1 from jsonb_array_elements(p -> 'items') as t(e) where (e ->> 'sub_recipe_id') is not null
    ) then
      raise exception 'Preparos usam apenas ingredientes do catálogo.';
    end if;

    select r.name into v_blocker
      from jsonb_array_elements(p -> 'items') as t(e)
      join public.recipes r on r.id = (e ->> 'sub_recipe_id')::uuid
     where r.kind <> 'PREP'
     limit 1;
    if v_blocker is not null then
      raise exception '"%" é uma receita, não um preparo. Só preparos podem ser usados como ingrediente.', v_blocker;
    end if;
  end if;

  if not v_public then
    select r.name into v_blocker
      from public.recipe_items ri
      join public.recipes r on r.id = ri.recipe_id
     where ri.sub_recipe_id = v_id and r.visibility = 'PUBLIC'
     limit 1;
    if v_blocker is not null then
      raise exception 'Este preparo é usado pela receita "%", que é pública. Ele precisa continuar público.', v_blocker;
    end if;
  end if;

  -- listed: o trigger recipes_guard_listing ignora o valor para quem não é admin.
  insert into public.recipes as r (
    id, user_id, kind, name, description, preparation, source_url, source_platform,
    visibility, listed, origin_recipe_id, origin_author_name, created_at
  ) values (
    v_id, auth.uid(), v_kind, trim(p ->> 'name'),
    nullif(trim(p ->> 'description'), ''), nullif(trim(p ->> 'preparation'), ''),
    nullif(trim(p ->> 'source_url'), ''), nullif(p ->> 'source_platform', ''),
    v_visibility, v_admin and v_public,
    (p ->> 'origin_recipe_id')::uuid, p ->> 'origin_author_name',
    coalesce((p ->> 'created_at')::timestamptz, now())
  )
  on conflict (id) do update set
    name = excluded.name,
    description = excluded.description,
    preparation = excluded.preparation,
    source_url = excluded.source_url,
    source_platform = excluded.source_platform,
    visibility = excluded.visibility,
    listed = excluded.listed
  where r.user_id = auth.uid()
  returning r.id into v_saved;

  if v_saved is null then
    raise exception 'Receita não encontrada ou sem permissão.';
  end if;

  delete from public.recipe_items where recipe_id = v_id;

  insert into public.recipe_items (id, recipe_id, position, ingredient_id, sub_recipe_id, quantity, unit)
  select coalesce((e ->> 'id')::uuid, gen_random_uuid()),
         v_id,
         (ord - 1)::int,
         (e ->> 'ingredient_id')::uuid,
         (e ->> 'sub_recipe_id')::uuid,
         nullif(e ->> 'quantity', '')::numeric,
         nullif(trim(e ->> 'unit'), '')
    from jsonb_array_elements(p -> 'items') with ordinality as t(e, ord);

  if v_public then
    with recursive subs as (
      select ri.sub_recipe_id as id from public.recipe_items ri
       where ri.recipe_id = v_id and ri.sub_recipe_id is not null
      union
      select ri.sub_recipe_id from public.recipe_items ri
        join subs on ri.recipe_id = subs.id
       where ri.sub_recipe_id is not null
    )
    -- Cópia de preparo só vai se o original estiver listado (a que já é pública continua).
    select r.name into v_blocker
      from public.recipes r join subs on subs.id = r.id
     where r.origin_recipe_id is not null
       and r.visibility <> 'PUBLIC'
       and (r.kind <> 'PREP' or not exists (
         select 1 from public.recipes o where o.id = r.origin_recipe_id and o.listed
       ))
     limit 1;
    if v_blocker is not null then
      raise exception 'O preparo "%" foi salvo de outra pessoa e não pode ser publicado.', v_blocker;
    end if;

    -- Preparos (em qualquer nível) ficam públicos junto; com admin, os próprios também entram na busca.
    with recursive subs as (
      select ri.sub_recipe_id as id from public.recipe_items ri
       where ri.recipe_id = v_id and ri.sub_recipe_id is not null
      union
      select ri.sub_recipe_id from public.recipe_items ri
        join subs on ri.recipe_id = subs.id
       where ri.sub_recipe_id is not null
    )
    update public.recipes set visibility = 'PUBLIC', listed = (listed or v_admin) and origin_recipe_id is null
     where id in (select id from subs) and user_id = auth.uid()
       and (visibility = 'PRIVATE' or (v_admin and not listed and origin_recipe_id is null));
  end if;

  perform public.settle_listed_edit(v_id);
end;
$$;
