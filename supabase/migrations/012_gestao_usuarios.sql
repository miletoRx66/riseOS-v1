-- =============================================================================
-- RiseOS — Migration 012: Gestão de usuários pelo próprio RiseOS
--
-- 1. Remove a concessão automática de administrador por lista fixa de e-mails
--    (trigger trg_auto_admin_known_emails). Acesso passa a ser definido só
--    por um administrador, pela tela de Usuários.
-- 2. listar_usuarios(): visão de administrador com e-mail, último acesso,
--    status (ativo, convite pendente, desativado) e acesso de cada pessoa.
-- 3. definir_acesso_usuario(): altera nome, cargo, departamento e o acesso
--    de uma pessoa numa única operação, com travas para nunca deixar o
--    sistema sem administrador.
-- Convite e desativação de conta usam a Admin API do Supabase e ficam na
-- Edge Function admin-usuarios.
-- Idempotente.
-- =============================================================================

begin;

-- ─── 1. Fim do admin automático por e-mail ─────────────────────────────────
drop trigger if exists trg_auto_admin_known_emails on public.profiles;
drop function if exists public.grant_admin_to_known_emails();

-- ─── 2. Listagem para administradores ──────────────────────────────────────
create or replace function public.listar_usuarios()
returns table (
  id uuid,
  nome text,
  email text,
  cargo text,
  departamento_id text,
  acesso text,
  departamento_acesso text,
  status text,
  ultimo_acesso timestamptz,
  criado_em timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not is_admin(auth.uid()) then
    raise exception 'Apenas administradores podem listar usuários' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.nome,
    u.email::text,
    p.cargo,
    p.departamento_id,
    -- acesso mais alto da pessoa
    case
      when exists (select 1 from permissoes x where x.usuario_id = p.id and x.tipo = 'admin' and x.departamento_id is null) then 'admin'
      when exists (select 1 from permissoes x where x.usuario_id = p.id and x.tipo = 'manager') then 'manager'
      when exists (select 1 from permissoes x where x.usuario_id = p.id and x.tipo = 'member') then 'member'
      when exists (select 1 from permissoes x where x.usuario_id = p.id and x.tipo = 'viewer') then 'viewer'
      else 'nenhum'
    end,
    (select x.departamento_id from permissoes x
      where x.usuario_id = p.id and x.departamento_id is not null
      order by case x.tipo when 'manager' then 1 when 'member' then 2 else 3 end
      limit 1),
    case
      when u.banned_until is not null and u.banned_until > now() then 'desativado'
      when u.last_sign_in_at is null then 'convite_pendente'
      else 'ativo'
    end,
    u.last_sign_in_at,
    coalesce(p.criado_em, u.created_at)
  from profiles p
  join auth.users u on u.id = p.id
  order by p.nome;
end;
$$;

-- ─── 3. Definir acesso de uma pessoa ───────────────────────────────────────
-- p_acesso: 'admin' (todos os departamentos), 'manager' ou 'member' (no
-- departamento p_departamento_acesso) ou 'viewer' (leitura no departamento).
create or replace function public.definir_acesso_usuario(
  p_usuario_id uuid,
  p_nome text,
  p_cargo text,
  p_departamento_id text,
  p_acesso text,
  p_departamento_acesso text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_era_admin boolean;
  v_admins_restantes int;
begin
  if auth.uid() is null or not is_admin(auth.uid()) then
    raise exception 'Apenas administradores podem alterar acessos' using errcode = '42501';
  end if;

  if not exists (select 1 from profiles where id = p_usuario_id) then
    raise exception 'Usuário não encontrado' using errcode = 'P0002';
  end if;

  if p_acesso not in ('admin', 'manager', 'member', 'viewer') then
    raise exception 'Tipo de acesso inválido: %', p_acesso using errcode = '22023';
  end if;

  if p_acesso <> 'admin' and p_departamento_acesso is null then
    raise exception 'Informe o departamento do acesso' using errcode = '22023';
  end if;

  if coalesce(trim(p_nome), '') = '' then
    raise exception 'O nome é obrigatório' using errcode = '22023';
  end if;

  v_era_admin := is_admin(p_usuario_id);

  -- Travas: ninguém remove o próprio admin e o sistema nunca fica sem admin.
  if v_era_admin and p_acesso <> 'admin' then
    if p_usuario_id = auth.uid() then
      raise exception 'Você não pode remover o seu próprio acesso de administrador' using errcode = '42501';
    end if;
    select count(distinct x.usuario_id) into v_admins_restantes
    from permissoes x
    join auth.users u on u.id = x.usuario_id
    where x.tipo = 'admin' and x.departamento_id is null
      and x.usuario_id <> p_usuario_id
      and (u.banned_until is null or u.banned_until <= now());
    if v_admins_restantes = 0 then
      raise exception 'O RiseOS precisa de pelo menos um administrador ativo' using errcode = '42501';
    end if;
  end if;

  update profiles
  set nome = trim(p_nome),
      cargo = nullif(trim(coalesce(p_cargo, '')), ''),
      departamento_id = p_departamento_id
  where id = p_usuario_id;

  delete from permissoes where usuario_id = p_usuario_id;

  insert into permissoes (usuario_id, tipo, departamento_id)
  values (p_usuario_id, p_acesso, case when p_acesso = 'admin' then null else p_departamento_acesso end);
end;
$$;

revoke execute on function public.listar_usuarios() from public, anon;
revoke execute on function public.definir_acesso_usuario(uuid, text, text, text, text, text) from public, anon;
grant  execute on function public.listar_usuarios() to authenticated;
grant  execute on function public.definir_acesso_usuario(uuid, text, text, text, text, text) to authenticated;

commit;
