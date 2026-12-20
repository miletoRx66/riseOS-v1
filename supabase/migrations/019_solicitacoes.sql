-- =============================================================================
-- RiseOS — Migration 019: Solicitações entre áreas
--
-- Módulo próprio (separado dos tickets): qualquer pessoa pede algo a um
-- departamento; quem atende é admin ou gestor/membro daquele departamento.
--
-- Quem vê:    quem pediu, o responsável, quem tem acesso ao departamento de
--             destino (inclui leitores) e admins.
-- Quem muda:  quem atende muda tudo (situação, responsável, prazo,
--             prioridade, transferência, resolução). Quem pediu só edita o
--             texto enquanto a solicitação está aberta/aguardando e pode
--             cancelá-la.
-- Histórico:  toda mudança de situação, responsável, área, prazo e
--             prioridade fica registrada (solicitacao_eventos).
-- Avisos:     nova solicitação → quem atende na área; mudança de situação →
--             quem pediu; atribuição → responsável; comentário → envolvidos.
-- Sem exclusão: solicitação é cancelada, não apagada.
-- Idempotente.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
create table if not exists public.solicitacoes (
  id                    uuid primary key default gen_random_uuid(),
  numero                bigint generated always as identity unique,
  titulo                text not null,
  descricao             text not null default '',
  categoria             text not null default 'outro',
  prioridade            text not null default 'media',
  status                text not null default 'aberta',
  solicitante_id        uuid not null default auth.uid() references public.profiles(id),
  departamento_origem   text references public.departamentos(id),
  departamento_destino  text not null references public.departamentos(id),
  responsavel_id        uuid references public.profiles(id) on delete set null,
  prazo                 date,
  resolucao             text,
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now(),
  concluido_em          timestamptz,
  constraint solicitacoes_titulo_check     check (char_length(btrim(titulo)) between 3 and 160),
  constraint solicitacoes_descricao_check  check (char_length(descricao) <= 5000),
  constraint solicitacoes_categoria_check  check (categoria in ('acesso', 'compra', 'documento', 'informacao', 'suporte', 'outro')),
  constraint solicitacoes_prioridade_check check (prioridade in ('baixa', 'media', 'alta', 'urgente')),
  constraint solicitacoes_status_check     check (status in ('aberta', 'em_andamento', 'aguardando', 'concluida', 'recusada', 'cancelada')),
  constraint solicitacoes_resolucao_check  check (resolucao is null or char_length(resolucao) <= 2000),
  constraint solicitacoes_resolucao_obrigatoria
    check (status not in ('concluida', 'recusada') or char_length(btrim(coalesce(resolucao, ''))) > 0)
);

create index if not exists solicitacoes_destino_status_idx on public.solicitacoes (departamento_destino, status);
create index if not exists solicitacoes_solicitante_idx    on public.solicitacoes (solicitante_id);
create index if not exists solicitacoes_responsavel_idx    on public.solicitacoes (responsavel_id) where responsavel_id is not null;

create table if not exists public.solicitacao_comentarios (
  id              uuid primary key default gen_random_uuid(),
  solicitacao_id  uuid not null references public.solicitacoes(id) on delete cascade,
  autor_id        uuid not null default auth.uid() references public.profiles(id),
  conteudo        text not null,
  criado_em       timestamptz not null default now(),
  constraint solicitacao_comentarios_conteudo_check check (char_length(btrim(conteudo)) between 1 and 4000)
);
create index if not exists solicitacao_comentarios_idx on public.solicitacao_comentarios (solicitacao_id, criado_em);

create table if not exists public.solicitacao_eventos (
  id              uuid primary key default gen_random_uuid(),
  solicitacao_id  uuid not null references public.solicitacoes(id) on delete cascade,
  autor_id        uuid references public.profiles(id) on delete set null,
  tipo            text not null,
  de              text,
  para            text,
  criado_em       timestamptz not null default now(),
  constraint solicitacao_eventos_tipo_check
    check (tipo in ('criada', 'status', 'responsavel', 'transferida', 'prazo', 'prioridade'))
);
create index if not exists solicitacao_eventos_idx on public.solicitacao_eventos (solicitacao_id, criado_em);

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------
-- Quem atende solicitações de um departamento: admin ou gestor/membro dele
create or replace function public.pode_atender_solicitacao(p_usuario uuid, p_departamento text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_usuario is not null and p_departamento is not null and (
    is_admin(p_usuario)
    or exists (
      select 1 from permissoes
      where usuario_id = p_usuario
        and departamento_id = p_departamento
        and tipo in ('manager', 'member'))
  );
$$;
revoke all on function public.pode_atender_solicitacao(uuid, text) from public, anon;
grant execute on function public.pode_atender_solicitacao(uuid, text) to authenticated;

create or replace function public.pode_ver_solicitacao(p_usuario uuid, p_solicitacao uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from solicitacoes s
    where s.id = p_solicitacao
      and (s.solicitante_id = p_usuario
           or s.responsavel_id = p_usuario
           or has_dept_access(p_usuario, s.departamento_destino))
  );
$$;
revoke all on function public.pode_ver_solicitacao(uuid, uuid) from public, anon;
grant execute on function public.pode_ver_solicitacao(uuid, uuid) to authenticated;

-- Pessoas que podem ser responsáveis numa área (para o seletor do app)
create or replace function public.atendentes_solicitacao(p_departamento text)
returns table (id uuid, nome text)
language sql
stable
security definer
set search_path = public
as $$
  select pr.id, pr.nome
  from profiles pr
  where auth.uid() is not null
    and pode_atender_solicitacao(pr.id, p_departamento)
  order by pr.nome;
$$;
revoke all on function public.atendentes_solicitacao(text) from public, anon;
grant execute on function public.atendentes_solicitacao(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Regras de criação e alteração
-- ---------------------------------------------------------------------------
create or replace function public.fn_solicitacoes_regras()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ator    uuid := auth.uid();
  v_atende  boolean;
  v_finais  text[] := array['concluida', 'recusada', 'cancelada'];
begin
  if tg_op = 'INSERT' then
    if v_ator is not null then
      new.solicitante_id := v_ator;
    end if;
    if new.departamento_origem is null then
      select departamento_id into new.departamento_origem from profiles where id = new.solicitante_id;
    end if;
    new.status        := 'aberta';
    new.resolucao     := null;
    new.concluido_em  := null;
    new.criado_em     := now();
    new.atualizado_em := now();
    if new.responsavel_id is not null
       and not (pode_atender_solicitacao(v_ator, new.departamento_destino)
                and pode_atender_solicitacao(new.responsavel_id, new.departamento_destino)) then
      new.responsavel_id := null;
    end if;
    return new;
  end if;

  -- UPDATE: campos que nunca mudam
  new.id                  := old.id;
  new.solicitante_id      := old.solicitante_id;
  new.departamento_origem := old.departamento_origem;
  new.criado_em           := old.criado_em;

  if v_ator is not null then
    v_atende := pode_atender_solicitacao(v_ator, old.departamento_destino);

    if not v_atende then
      -- Só quem pediu chega aqui (RLS); pode editar o texto e cancelar
      if v_ator is distinct from old.solicitante_id then
        raise exception 'Você não pode alterar esta solicitação' using errcode = '42501';
      end if;
      if new.departamento_destino is distinct from old.departamento_destino
         or new.responsavel_id is distinct from old.responsavel_id
         or new.resolucao is distinct from old.resolucao then
        raise exception 'Somente quem atende a área pode transferir, atribuir ou registrar a resolução' using errcode = '42501';
      end if;
      if new.status is distinct from old.status
         and (new.status <> 'cancelada' or old.status = any(v_finais)) then
        raise exception 'Você só pode cancelar uma solicitação em aberto' using errcode = '42501';
      end if;
      if (new.titulo, new.descricao, new.categoria, new.prioridade, new.prazo)
         is distinct from (old.titulo, old.descricao, old.categoria, old.prioridade, old.prazo)
         and old.status not in ('aberta', 'aguardando') then
        raise exception 'A solicitação já está em atendimento e não pode ser editada' using errcode = '42501';
      end if;
    else
      -- Quem atende: responsável precisa poder atender a área (nova, se transferiu)
      if new.departamento_destino is distinct from old.departamento_destino
         and new.responsavel_id is not distinct from old.responsavel_id
         and new.responsavel_id is not null
         and not pode_atender_solicitacao(new.responsavel_id, new.departamento_destino) then
        new.responsavel_id := null;   -- transferiu: responsável antigo sai se não atende a nova área
      end if;
      if new.responsavel_id is not null
         and new.responsavel_id is distinct from old.responsavel_id
         and not pode_atender_solicitacao(new.responsavel_id, new.departamento_destino) then
        raise exception 'Essa pessoa não atende solicitações desta área' using errcode = '23514';
      end if;
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = any(v_finais) then
      new.concluido_em := now();
    else
      new.concluido_em := null;
    end if;
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists trg_solicitacoes_regras on public.solicitacoes;
create trigger trg_solicitacoes_regras
  before insert or update on public.solicitacoes
  for each row execute function public.fn_solicitacoes_regras();

-- Comentário e histórico não mudam depois de gravados
create or replace function public.fn_solicitacao_imutavel()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Registros de solicitação não podem ser alterados' using errcode = '42501';
end;
$$;

drop trigger if exists trg_solicitacao_comentarios_imutavel on public.solicitacao_comentarios;
create trigger trg_solicitacao_comentarios_imutavel
  before update on public.solicitacao_comentarios
  for each row execute function public.fn_solicitacao_imutavel();

drop trigger if exists trg_solicitacao_eventos_imutavel on public.solicitacao_eventos;
create trigger trg_solicitacao_eventos_imutavel
  before update on public.solicitacao_eventos
  for each row execute function public.fn_solicitacao_imutavel();

-- ---------------------------------------------------------------------------
-- Histórico + avisos
-- ---------------------------------------------------------------------------
alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket', 'solicitacao']));

-- Avisa quem atende uma área (gestores/membros; sem ninguém, os admins)
create or replace function public.fn_avisar_area_solicitacao(
  p_sol solicitacoes, p_departamento text, p_titulo text, p_ator uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
  select distinct d.usuario_id, 'solicitacao_nova', p_titulo,
         '#' || p_sol.numero || ' · ' || p_sol.titulo,
         p_sol.id, 'solicitacao', '/solicitacoes/' || p_sol.id
  from (
    select usuario_id from permissoes
     where departamento_id = p_departamento and tipo in ('manager', 'member')
    union
    select usuario_id from permissoes
     where tipo = 'admin' and departamento_id is null
       and not exists (select 1 from permissoes
                        where departamento_id = p_departamento and tipo in ('manager', 'member'))
  ) d
  where d.usuario_id is distinct from p_ator
    and exists (select 1 from profiles where id = d.usuario_id);
end;
$$;
revoke all on function public.fn_avisar_area_solicitacao(solicitacoes, text, text, uuid) from public, anon, authenticated;

create or replace function public.fn_solicitacoes_depois()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ator  uuid := auth.uid();
  v_link  text := '/solicitacoes/' || new.id;
  v_rotulo text;
begin
  if tg_op = 'INSERT' then
    insert into solicitacao_eventos (solicitacao_id, autor_id, tipo, para)
    values (new.id, coalesce(v_ator, new.solicitante_id), 'criada', new.departamento_destino);

    perform fn_avisar_area_solicitacao(new, new.departamento_destino,
                                       'Nova solicitação para sua área', coalesce(v_ator, new.solicitante_id));

    if new.responsavel_id is not null and new.responsavel_id is distinct from v_ator then
      insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
      values (new.responsavel_id, 'solicitacao_atribuida', 'Solicitação atribuída a você',
              '#' || new.numero || ' · ' || new.titulo, new.id, 'solicitacao', v_link);
    end if;
    return new;
  end if;

  -- Situação
  if new.status is distinct from old.status then
    insert into solicitacao_eventos (solicitacao_id, autor_id, tipo, de, para)
    values (new.id, v_ator, 'status', old.status, new.status);

    if new.solicitante_id is distinct from v_ator then
      v_rotulo := case new.status
        when 'aberta' then 'reaberta'
        when 'em_andamento' then 'em andamento'
        when 'aguardando' then 'aguardando você'
        when 'concluida' then 'concluída'
        when 'recusada' then 'recusada'
        when 'cancelada' then 'cancelada'
        else new.status end;
      insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
      values (new.solicitante_id, 'solicitacao_status', 'Sua solicitação foi ' || v_rotulo,
              '#' || new.numero || ' · ' || new.titulo, new.id, 'solicitacao', v_link);
    end if;

    -- Quem pediu cancelou: avisa o responsável
    if new.status = 'cancelada' and new.responsavel_id is not null and new.responsavel_id is distinct from v_ator then
      insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
      values (new.responsavel_id, 'solicitacao_status', 'Solicitação cancelada',
              '#' || new.numero || ' · ' || new.titulo, new.id, 'solicitacao', v_link);
    end if;
  end if;

  -- Responsável
  if new.responsavel_id is distinct from old.responsavel_id then
    insert into solicitacao_eventos (solicitacao_id, autor_id, tipo, de, para)
    values (new.id, v_ator, 'responsavel', old.responsavel_id::text, new.responsavel_id::text);

    if new.responsavel_id is not null and new.responsavel_id is distinct from v_ator then
      insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
      values (new.responsavel_id, 'solicitacao_atribuida', 'Solicitação atribuída a você',
              '#' || new.numero || ' · ' || new.titulo, new.id, 'solicitacao', v_link);
    end if;
  end if;

  -- Transferência de área
  if new.departamento_destino is distinct from old.departamento_destino then
    insert into solicitacao_eventos (solicitacao_id, autor_id, tipo, de, para)
    values (new.id, v_ator, 'transferida', old.departamento_destino, new.departamento_destino);
    perform fn_avisar_area_solicitacao(new, new.departamento_destino,
                                       'Solicitação transferida para sua área', v_ator);
  end if;

  if new.prazo is distinct from old.prazo then
    insert into solicitacao_eventos (solicitacao_id, autor_id, tipo, de, para)
    values (new.id, v_ator, 'prazo', old.prazo::text, new.prazo::text);
  end if;

  if new.prioridade is distinct from old.prioridade then
    insert into solicitacao_eventos (solicitacao_id, autor_id, tipo, de, para)
    values (new.id, v_ator, 'prioridade', old.prioridade, new.prioridade);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_solicitacoes_depois on public.solicitacoes;
create trigger trg_solicitacoes_depois
  after insert or update on public.solicitacoes
  for each row execute function public.fn_solicitacoes_depois();

-- Comentário avisa quem pediu e o responsável (menos o autor)
create or replace function public.fn_solicitacao_comentario_aviso()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sol   solicitacoes%rowtype;
  v_autor text;
begin
  select * into v_sol from solicitacoes where id = new.solicitacao_id;
  if not found then return new; end if;
  select nome into v_autor from profiles where id = new.autor_id;

  insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
  select distinct u, 'solicitacao_comentario',
         coalesce(v_autor, 'Alguém') || ' comentou na solicitação #' || v_sol.numero,
         left(new.conteudo, 140), v_sol.id, 'solicitacao', '/solicitacoes/' || v_sol.id
  from unnest(array[v_sol.solicitante_id, v_sol.responsavel_id]) as u
  where u is not null and u <> new.autor_id;

  return new;
end;
$$;

drop trigger if exists trg_solicitacao_comentario_aviso on public.solicitacao_comentarios;
create trigger trg_solicitacao_comentario_aviso
  after insert on public.solicitacao_comentarios
  for each row execute function public.fn_solicitacao_comentario_aviso();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.solicitacoes            enable row level security;
alter table public.solicitacao_comentarios enable row level security;
alter table public.solicitacao_eventos     enable row level security;

revoke all on public.solicitacoes, public.solicitacao_comentarios, public.solicitacao_eventos from anon;
revoke all on public.solicitacoes, public.solicitacao_comentarios, public.solicitacao_eventos from authenticated;
grant select, insert, update on public.solicitacoes            to authenticated;
grant select, insert         on public.solicitacao_comentarios to authenticated;
grant select                 on public.solicitacao_eventos     to authenticated;

drop policy if exists solicitacoes_select on public.solicitacoes;
create policy solicitacoes_select on public.solicitacoes
  for select to authenticated
  using (solicitante_id = auth.uid()
         or responsavel_id = auth.uid()
         or has_dept_access(auth.uid(), departamento_destino));

drop policy if exists solicitacoes_insert on public.solicitacoes;
create policy solicitacoes_insert on public.solicitacoes
  for insert to authenticated
  with check (solicitante_id = auth.uid());

drop policy if exists solicitacoes_update on public.solicitacoes;
create policy solicitacoes_update on public.solicitacoes
  for update to authenticated
  using (solicitante_id = auth.uid()
         or pode_atender_solicitacao(auth.uid(), departamento_destino))
  with check (true);  -- regras por coluna ficam em fn_solicitacoes_regras

drop policy if exists solicitacao_comentarios_select on public.solicitacao_comentarios;
create policy solicitacao_comentarios_select on public.solicitacao_comentarios
  for select to authenticated
  using (pode_ver_solicitacao(auth.uid(), solicitacao_id));

drop policy if exists solicitacao_comentarios_insert on public.solicitacao_comentarios;
create policy solicitacao_comentarios_insert on public.solicitacao_comentarios
  for insert to authenticated
  with check (autor_id = auth.uid() and pode_ver_solicitacao(auth.uid(), solicitacao_id));

drop policy if exists solicitacao_eventos_select on public.solicitacao_eventos;
create policy solicitacao_eventos_select on public.solicitacao_eventos
  for select to authenticated
  using (pode_ver_solicitacao(auth.uid(), solicitacao_id));

commit;
