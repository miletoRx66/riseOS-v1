-- =============================================================================
-- RiseOS — Migration 017: check-ins e comentários em OKRs
--
-- - Check-in de KR: novo valor + confiança (alta/média/baixa) + comentário.
--   Fica gravado no histórico do KR (kr_snapshots). Pode ser feito pelo
--   responsável do OKR, por admin ou por gestor/membro do departamento do OKR.
-- - Comentários no OKR, com @pessoa e @departamento (mesma lógica das tarefas).
--   Ninguém é avisado de um OKR que não pode ver.
-- - Aviso de KR atualizado passa a levar direto ao OKR e não avisa quem
--   fez a própria atualização.
-- Idempotente.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Histórico: confiança do check-in
-- ---------------------------------------------------------------------------
alter table public.kr_snapshots
  add column if not exists confianca text;

alter table public.kr_snapshots drop constraint if exists kr_snapshots_confianca_check;
alter table public.kr_snapshots add constraint kr_snapshots_confianca_check
  check (confianca is null or confianca in ('alta', 'media', 'baixa'));

alter table public.kr_snapshots drop constraint if exists kr_snapshots_comentario_check;
alter table public.kr_snapshots add constraint kr_snapshots_comentario_check
  check (comentario is null or char_length(comentario) <= 2000);

-- ---------------------------------------------------------------------------
-- Quem vê / quem faz check-in
-- ---------------------------------------------------------------------------
create or replace function public.pode_ver_okr(p_usuario uuid, p_okr uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from okrs o
    where o.id = p_okr
      and (
        o.visibilidade = 'publica'
        or has_dept_access(p_usuario, o.departamento_id)
        or o.responsavel_id = p_usuario
        or is_admin(p_usuario)
      )
  );
$$;
revoke all on function public.pode_ver_okr(uuid, uuid) from public, anon;

create or replace function public.pode_fazer_checkin(p_usuario uuid, p_okr uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from okrs o
    where o.id = p_okr
      and (
        o.responsavel_id = p_usuario
        or is_admin(p_usuario)
        or exists (
          select 1 from permissoes p
          where p.usuario_id = p_usuario
            and p.departamento_id = o.departamento_id
            and p.tipo in ('manager', 'member'))
      )
  );
$$;
revoke all on function public.pode_fazer_checkin(uuid, uuid) from public, anon;
grant execute on function public.pode_fazer_checkin(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Check-in (uma chamada só: atualiza o KR e registra no histórico)
-- ---------------------------------------------------------------------------
create or replace function public.checkin_kr(
  p_kr uuid,
  p_valor numeric,
  p_confianca text,
  p_comentario text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kr        key_results%rowtype;
  v_uid       uuid := auth.uid();
  v_progresso int;
  v_status    text;
  v_snap      uuid;
  v_coment    text := nullif(btrim(coalesce(p_comentario, '')), '');
begin
  if v_uid is null then raise exception 'Não autenticado' using errcode = '42501'; end if;

  select * into v_kr from key_results where id = p_kr;
  if not found then raise exception 'Key result não encontrado' using errcode = 'P0002'; end if;

  if not pode_fazer_checkin(v_uid, v_kr.okr_id) then
    raise exception 'Sem permissão para fazer check-in neste OKR' using errcode = '42501';
  end if;
  if p_valor is null or p_valor < 0 then
    raise exception 'Valor inválido' using errcode = '22023';
  end if;
  if p_confianca is null or p_confianca not in ('alta', 'media', 'baixa') then
    raise exception 'Confiança inválida' using errcode = '22023';
  end if;
  if v_coment is not null and char_length(v_coment) > 2000 then
    raise exception 'Comentário muito longo' using errcode = '22023';
  end if;

  if p_valor is distinct from v_kr.valor_atual then
    -- Mesma conta que o app já usava
    v_progresso := least(100, greatest(0, round(p_valor / nullif(v_kr.valor_meta, 0) * 100)))::int;
    v_progresso := coalesce(v_progresso, 0);
    v_status := case when v_progresso >= 70 then 'on_track'
                     when v_progresso >= 40 then 'at_risk'
                     else 'in_danger' end;

    -- O gatilho do KR grava o ponto no histórico e recalcula o OKR
    update key_results
       set valor_atual = p_valor, progresso = v_progresso, status = v_status
     where id = p_kr;

    select id into v_snap from kr_snapshots
     where kr_id = p_kr
     order by criado_em desc, id desc
     limit 1;

    update kr_snapshots
       set confianca = p_confianca, comentario = v_coment, registrado_por = v_uid
     where id = v_snap;
  else
    -- Sem mudança de valor: o check-in ainda conta (confiança e comentário)
    insert into kr_snapshots (kr_id, valor, registrado_por, confianca, comentario)
    values (p_kr, coalesce(v_kr.valor_atual, 0), v_uid, p_confianca, v_coment)
    returning id into v_snap;
  end if;

  return v_snap;
end;
$$;
revoke all on function public.checkin_kr(uuid, numeric, text, text) from public, anon;
grant execute on function public.checkin_kr(uuid, numeric, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Aviso de KR atualizado: link direto e sem avisar a si mesmo
-- ---------------------------------------------------------------------------
create or replace function public.fn_notificar_kr_atualizado()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_responsavel uuid;
begin
  if new.valor_atual is not distinct from old.valor_atual then return new; end if;

  select responsavel_id into v_responsavel from okrs where id = new.okr_id;

  if v_responsavel is not null and v_responsavel is distinct from auth.uid() then
    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    values (v_responsavel, 'okr_atualizado', 'Key Result atualizado',
            new.descricao || ': ' || new.valor_atual::text || ' / ' || new.valor_meta::text,
            new.okr_id, 'okr', '/okrs/' || new.okr_id);
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Comentários no OKR
-- ---------------------------------------------------------------------------
create table if not exists public.okr_comentarios (
  id                        uuid primary key default gen_random_uuid(),
  okr_id                    uuid not null references public.okrs(id) on delete cascade,
  autor_id                  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  conteudo                  text not null check (char_length(btrim(conteudo)) between 1 and 5000),
  mencoes                   uuid[] not null default '{}',
  departamentos_mencionados text[] not null default '{}',
  deletado                  boolean not null default false,
  criado_em                 timestamptz not null default now(),
  editado_em                timestamptz
);

create index if not exists okr_comentarios_okr_idx on public.okr_comentarios (okr_id, criado_em);

alter table public.okr_comentarios enable row level security;
revoke all on public.okr_comentarios from anon;
grant select, insert, update on public.okr_comentarios to authenticated;

drop policy if exists okr_comentarios_select on public.okr_comentarios;
create policy okr_comentarios_select on public.okr_comentarios
  for select to authenticated
  using (pode_ver_okr(auth.uid(), okr_id));

drop policy if exists okr_comentarios_insert on public.okr_comentarios;
create policy okr_comentarios_insert on public.okr_comentarios
  for insert to authenticated
  with check (autor_id = auth.uid() and not deletado and pode_ver_okr(auth.uid(), okr_id));

-- Só o autor edita ou apaga (apagar = marcar deletado)
drop policy if exists okr_comentarios_update on public.okr_comentarios;
create policy okr_comentarios_update on public.okr_comentarios
  for update to authenticated
  using (autor_id = auth.uid())
  with check (autor_id = auth.uid());

-- Autor e OKR não mudam depois de criado
create or replace function public.fn_okr_comentario_imutavel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.okr_id := old.okr_id;
  new.autor_id := old.autor_id;
  new.criado_em := old.criado_em;
  if new.conteudo is distinct from old.conteudo then
    new.editado_em := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_okr_comentario_imutavel on public.okr_comentarios;
create trigger trg_okr_comentario_imutavel
  before update on public.okr_comentarios
  for each row execute function public.fn_okr_comentario_imutavel();

create or replace function public.fn_notificar_okr_comentario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_okr     okrs%rowtype;
  v_autor   text;
  v_destino record;
begin
  select * into v_okr from okrs where id = new.okr_id;
  if not found then return new; end if;
  select nome into v_autor from profiles where id = new.autor_id;

  for v_destino in
    with candidatos(usuario_id, mencionado) as (
      select v_okr.responsavel_id, false
      union all select unnest(coalesce(new.mencoes, '{}')), true
      union all
        select p.usuario_id, true from permissoes p
        where p.departamento_id = any(coalesce(new.departamentos_mencionados, '{}'))
      union all
        select pr.id, true from profiles pr
        where pr.departamento_id = any(coalesce(new.departamentos_mencionados, '{}'))
    )
    select usuario_id, bool_or(mencionado) as mencionado
    from candidatos
    where usuario_id is not null and usuario_id <> new.autor_id
    group by usuario_id
  loop
    continue when not exists (select 1 from profiles where id = v_destino.usuario_id);
    continue when not pode_ver_okr(v_destino.usuario_id, new.okr_id);

    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    values (
      v_destino.usuario_id,
      case when v_destino.mencionado then 'mencao' else 'novo_comentario' end,
      case when v_destino.mencionado
        then coalesce(v_autor, 'Alguém') || ' mencionou você'
        else 'Novo comentário de ' || coalesce(v_autor, 'alguém') end,
      v_okr.titulo || ': ' || left(new.conteudo, 140),
      new.okr_id, 'okr', '/okrs/' || new.okr_id
    );
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_notificar_okr_comentario on public.okr_comentarios;
create trigger trg_notificar_okr_comentario
  after insert on public.okr_comentarios
  for each row execute function public.fn_notificar_okr_comentario();

commit;
