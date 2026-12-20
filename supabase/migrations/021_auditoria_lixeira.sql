-- =============================================================================
-- RiseOS — Migration 021: Auditoria e Lixeira
--
-- AUDITORIA (só admins leem)
--   Registro automático de quem criou, alterou, mandou para a lixeira,
--   restaurou ou excluiu registros importantes, com o "antes → depois" de cada
--   campo alterado. Ninguém edita nem apaga o registro (nem admins pelo app).
--   Vale a partir desta migration (não há histórico anterior).
--
-- LIXEIRA
--   Tarefas, OKRs, documentos, tickets e parceiros do pipeline passam a ir
--   para a lixeira em vez de serem apagados. Itens na lixeira somem de todas
--   as telas e podem ser restaurados por quem pode excluí-los:
--     tarefa → quem criou ou admin       OKR → responsável ou admin
--     documento → autor ou admin         ticket → admin ou quem edita a área
--     parceiro → admin ou gestor do Comercial
--   Nada é apagado de vez nesta versão.
--
-- Corrige também a exclusão de OKR, que não tinha permissão no banco (o app
-- mostrava como excluído, mas o OKR voltava ao recarregar).
-- Idempotente.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Colunas da lixeira
-- ---------------------------------------------------------------------------
alter table public.tarefas            add column if not exists deletado_em  timestamptz;
alter table public.tarefas            add column if not exists deletado_por uuid references public.profiles(id) on delete set null;
alter table public.documentos         add column if not exists deletado_em  timestamptz;
alter table public.documentos         add column if not exists deletado_por uuid references public.profiles(id) on delete set null;
alter table public.okrs               add column if not exists deletado     boolean not null default false;
alter table public.okrs               add column if not exists deletado_em  timestamptz;
alter table public.okrs               add column if not exists deletado_por uuid references public.profiles(id) on delete set null;
alter table public.tickets            add column if not exists deletado     boolean not null default false;
alter table public.tickets            add column if not exists deletado_em  timestamptz;
alter table public.tickets            add column if not exists deletado_por uuid references public.profiles(id) on delete set null;
alter table public.pipeline_parceiros add column if not exists deletado     boolean not null default false;
alter table public.pipeline_parceiros add column if not exists deletado_em  timestamptz;
alter table public.pipeline_parceiros add column if not exists deletado_por uuid references public.profiles(id) on delete set null;

create index if not exists tarefas_lixeira_idx    on public.tarefas (deletado_em desc)            where deletado;
create index if not exists documentos_lixeira_idx on public.documentos (deletado_em desc)         where deletado;
create index if not exists okrs_lixeira_idx       on public.okrs (deletado_em desc)               where deletado;
create index if not exists tickets_lixeira_idx    on public.tickets (deletado_em desc)            where deletado;
create index if not exists parceiros_lixeira_idx  on public.pipeline_parceiros (deletado_em desc) where deletado;

-- Quem/quando: preenchido sozinho ao entrar e limpo ao sair da lixeira
create or replace function public.fn_lixeira_marcar()
returns trigger
language plpgsql
as $$
begin
  if new.deletado and not coalesce(old.deletado, false) then
    new.deletado_em  := now();
    new.deletado_por := auth.uid();
  elsif not new.deletado and coalesce(old.deletado, false) then
    new.deletado_em  := null;
    new.deletado_por := null;
  else
    new.deletado_em  := old.deletado_em;
    new.deletado_por := old.deletado_por;
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['tarefas', 'documentos', 'okrs', 'tickets', 'pipeline_parceiros'] loop
    execute format('drop trigger if exists trg_%s_lixeira on public.%I', t, t);
    execute format('create trigger trg_%s_lixeira before update of deletado on public.%I
                    for each row execute function public.fn_lixeira_marcar()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Itens na lixeira somem das telas (RLS de leitura)
-- ---------------------------------------------------------------------------
drop policy if exists "okrs: leitura por departamento ou admin" on public.okrs;
create policy "okrs: leitura por departamento ou admin" on public.okrs
  for select to authenticated
  using (not deletado and (
    is_admin(auth.uid())
    or departamento_id in (select permissoes.departamento_id from permissoes
                            where permissoes.usuario_id = auth.uid() and permissoes.departamento_id is not null)
    or responsavel_id = auth.uid()
    or visibilidade = 'publica'));

drop policy if exists "okrs: leitura por visibilidade" on public.okrs;
create policy "okrs: leitura por visibilidade" on public.okrs
  for select to authenticated
  using (not deletado and (visibilidade = 'publica' or has_dept_access(auth.uid(), departamento_id) or is_admin(auth.uid())));

drop policy if exists "key_results: leitura por acesso ao OKR pai" on public.key_results;
create policy "key_results: leitura por acesso ao OKR pai" on public.key_results
  for select to authenticated
  using (exists (select 1 from okrs o
                  where o.id = key_results.okr_id and not o.deletado
                    and (o.visibilidade = 'publica' or has_dept_access(auth.uid(), o.departamento_id) or is_admin(auth.uid()))));

drop policy if exists tickets_select on public.tickets;
create policy tickets_select on public.tickets
  for select to authenticated
  using (not deletado);

drop policy if exists pipeline_parceiros_select on public.pipeline_parceiros;
create policy pipeline_parceiros_select on public.pipeline_parceiros
  for select to authenticated
  using (not deletado and has_dept_access(auth.uid(), 'comercial'));

-- OKR na lixeira: ninguém vê, comenta ou faz check-in
create or replace function public.pode_ver_okr(p_usuario uuid, p_okr uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from okrs o
    where o.id = p_okr
      and not o.deletado
      and (
        o.visibilidade = 'publica'
        or has_dept_access(p_usuario, o.departamento_id)
        or o.responsavel_id = p_usuario
        or is_admin(p_usuario)
      )
  );
$$;

create or replace function public.pode_fazer_checkin(p_usuario uuid, p_okr uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from okrs o
    where o.id = p_okr
      and not o.deletado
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

-- Exclusão definitiva pelo app deixa de existir: tudo passa pela lixeira
drop policy if exists tickets_delete on public.tickets;
drop policy if exists pipeline_parceiros_delete on public.pipeline_parceiros;

-- ---------------------------------------------------------------------------
-- Permissão de mandar para a lixeira / restaurar
-- ---------------------------------------------------------------------------
create or replace function public.pode_gerir_lixeira(p_usuario uuid, p_tipo text, p_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if p_usuario is null then return false; end if;
  if is_admin(p_usuario) then
    return true;
  end if;
  case p_tipo
    when 'tarefa' then
      return exists (select 1 from tarefas where id = p_id and criado_por = p_usuario);
    when 'okr' then
      return exists (select 1 from okrs where id = p_id and responsavel_id = p_usuario);
    when 'documento' then
      return exists (select 1 from documentos where id = p_id and autor_id = p_usuario);
    when 'ticket' then
      return exists (select 1 from tickets where id = p_id and departamento_id is not null
                       and pode_editar_departamento(p_usuario, departamento_id));
    when 'parceiro' then
      return exists (select 1 from permissoes where usuario_id = p_usuario
                       and departamento_id = 'comercial' and tipo = 'manager');
    else
      return false;
  end case;
end;
$$;
revoke all on function public.pode_gerir_lixeira(uuid, text, uuid) from public, anon;
grant execute on function public.pode_gerir_lixeira(uuid, text, uuid) to authenticated;

create or replace function public.fn_lixeira_definir(p_tipo text, p_id uuid, p_deletado boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n int;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  if not pode_gerir_lixeira(auth.uid(), p_tipo, p_id) then
    raise exception 'Você não tem permissão para %', case when p_deletado then 'excluir este item' else 'restaurar este item' end
      using errcode = '42501';
  end if;

  case p_tipo
    when 'tarefa'    then update tarefas            set deletado = p_deletado where id = p_id and deletado <> p_deletado;
    when 'okr'       then update okrs               set deletado = p_deletado where id = p_id and deletado <> p_deletado;
    when 'documento' then update documentos         set deletado = p_deletado where id = p_id and deletado <> p_deletado;
    when 'ticket'    then update tickets            set deletado = p_deletado where id = p_id and deletado <> p_deletado;
    when 'parceiro'  then update pipeline_parceiros set deletado = p_deletado where id = p_id and deletado <> p_deletado;
    else raise exception 'Tipo inválido' using errcode = '22023';
  end case;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception '%', case when p_deletado then 'Item não encontrado ou já está na lixeira' else 'Item não está na lixeira' end
      using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.fn_lixeira_definir(text, uuid, boolean) from public, anon, authenticated;

create or replace function public.mover_para_lixeira(p_tipo text, p_id uuid)
returns void language sql security definer set search_path = public as $$
  select fn_lixeira_definir(p_tipo, p_id, true);
$$;
revoke all on function public.mover_para_lixeira(text, uuid) from public, anon;
grant execute on function public.mover_para_lixeira(text, uuid) to authenticated;

create or replace function public.restaurar_da_lixeira(p_tipo text, p_id uuid)
returns void language sql security definer set search_path = public as $$
  select fn_lixeira_definir(p_tipo, p_id, false);
$$;
revoke all on function public.restaurar_da_lixeira(text, uuid) from public, anon;
grant execute on function public.restaurar_da_lixeira(text, uuid) to authenticated;

-- A exclusão de tarefa que já existia passa pela mesma regra
create or replace function public.excluir_tarefa(p_tarefa_id uuid)
returns void language sql security definer set search_path = public as $$
  select fn_lixeira_definir('tarefa', p_tarefa_id, true);
$$;

-- O que a pessoa vê na lixeira: só o que ela pode restaurar
create or replace function public.lixeira_listar()
returns table (tipo text, id uuid, titulo text, departamento_id text, deletado_em timestamptz, deletado_por text)
language sql
stable
security definer
set search_path = public
as $$
  select * from (
    select 'tarefa'::text, t.id, t.titulo, t.departamento_id, t.deletado_em, p.nome
      from tarefas t left join profiles p on p.id = t.deletado_por
     where t.deletado and pode_gerir_lixeira(auth.uid(), 'tarefa', t.id)
    union all
    select 'okr', o.id, o.titulo, o.departamento_id, o.deletado_em, p.nome
      from okrs o left join profiles p on p.id = o.deletado_por
     where o.deletado and pode_gerir_lixeira(auth.uid(), 'okr', o.id)
    union all
    select 'documento', d.id, d.titulo, d.departamento_id, d.deletado_em, p.nome
      from documentos d left join profiles p on p.id = d.deletado_por
     where d.deletado and pode_gerir_lixeira(auth.uid(), 'documento', d.id)
    union all
    select 'ticket', k.id, k.titulo, k.departamento_id, k.deletado_em, p.nome
      from tickets k left join profiles p on p.id = k.deletado_por
     where k.deletado and pode_gerir_lixeira(auth.uid(), 'ticket', k.id)
    union all
    select 'parceiro', x.id, x.parceiro, 'comercial', x.deletado_em, p.nome
      from pipeline_parceiros x left join profiles p on p.id = x.deletado_por
     where x.deletado and pode_gerir_lixeira(auth.uid(), 'parceiro', x.id)
  ) l
  where auth.uid() is not null
  order by 5 desc nulls last
  limit 1000;
$$;
revoke all on function public.lixeira_listar() from public, anon;
grant execute on function public.lixeira_listar() to authenticated;

-- ---------------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------------
create table if not exists public.auditoria (
  id              bigint generated always as identity primary key,
  tabela          text not null,
  registro_id     text not null,
  acao            text not null,
  usuario_id      uuid references public.profiles(id) on delete set null,
  departamento_id text,
  resumo          text,
  alteracoes      jsonb,
  criado_em       timestamptz not null default now(),
  constraint auditoria_acao_check check (acao in ('criou', 'alterou', 'lixeira', 'restaurou', 'excluiu'))
);
create index if not exists auditoria_data_idx     on public.auditoria (criado_em desc);
create index if not exists auditoria_registro_idx on public.auditoria (tabela, registro_id, criado_em desc);
create index if not exists auditoria_usuario_idx  on public.auditoria (usuario_id, criado_em desc);

create or replace function public.fn_auditar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Campos que mudam sozinhos ou só por arrastar/ordenar: não entram no "antes → depois"
  v_ignorar text[] := array['atualizado_em', 'criado_em', 'ordem', 'total_respostas', 'ultima_resposta_em',
                            'deletado_em', 'deletado_por', 'concluido_em', 'proxima_geracao',
                            'tema', 'avatar_url'];
  v_old   jsonb;
  v_new   jsonb;
  v_reg   jsonb;
  v_dif   jsonb := '{}'::jsonb;
  v_acao  text;
  v_resumo text;
  k text;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new); v_reg := v_new; v_acao := 'criou'; v_dif := null;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old); v_reg := v_old; v_acao := 'excluiu';
    v_dif := v_old - v_ignorar;           -- guarda como o registro estava
  else
    v_old := to_jsonb(old); v_new := to_jsonb(new); v_reg := v_new;
    for k in select jsonb_object_keys(v_new) loop
      continue when k = any(v_ignorar);
      if (v_new -> k) is distinct from (v_old -> k) then
        v_dif := v_dif || jsonb_build_object(k, jsonb_build_object('de', v_old -> k, 'para', v_new -> k));
      end if;
    end loop;
    if v_dif = '{}'::jsonb then return null; end if;
    if v_dif ? 'deletado' then
      v_acao := case when (v_new ->> 'deletado')::boolean then 'lixeira' else 'restaurou' end;
      v_dif := v_dif - 'deletado';
      if v_dif = '{}'::jsonb then v_dif := null; end if;
    else
      v_acao := 'alterou';
    end if;
  end if;

  v_resumo := case tg_table_name
    when 'permissoes' then
      coalesce((select nome from profiles where id = (v_reg ->> 'usuario_id')::uuid), 'Pessoa')
      || ' · ' || coalesce(v_reg ->> 'tipo', '') || coalesce(' em ' || (v_reg ->> 'departamento_id'), ' (geral)')
    when 'key_results' then v_reg ->> 'descricao'
    when 'pipeline_parceiros' then v_reg ->> 'parceiro'
    when 'status_config' then v_reg ->> 'label'
    else coalesce(v_reg ->> 'titulo', v_reg ->> 'nome', v_reg ->> 'label')
  end;

  insert into auditoria (tabela, registro_id, acao, usuario_id, departamento_id, resumo, alteracoes)
  values (
    tg_table_name,
    coalesce(v_reg ->> 'id', ''),
    v_acao,
    auth.uid(),
    coalesce(v_reg ->> 'departamento_id', v_reg ->> 'departamento_destino',
             case when tg_table_name = 'pipeline_parceiros' then 'comercial' end),
    left(v_resumo, 200),
    v_dif
  );
  return null;
end;
$$;
revoke all on function public.fn_auditar() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['tarefas', 'okrs', 'key_results', 'documentos', 'tickets', 'solicitacoes', 'formularios',
                           'pipeline_parceiros', 'hub_links', 'permissoes', 'departamentos', 'status_config',
                           'tarefa_recorrencias', 'profiles'] loop
    execute format('drop trigger if exists trg_%s_auditoria on public.%I', t, t);
    execute format('create trigger trg_%s_auditoria after insert or update or delete on public.%I
                    for each row execute function public.fn_auditar()', t, t);
  end loop;
end $$;

create or replace function public.fn_auditoria_imutavel()
returns trigger
language plpgsql
as $$
begin
  raise exception 'O registro de auditoria não pode ser alterado' using errcode = '42501';
end;
$$;

drop trigger if exists trg_auditoria_imutavel on public.auditoria;
create trigger trg_auditoria_imutavel
  before update or delete on public.auditoria
  for each row execute function public.fn_auditoria_imutavel();

alter table public.auditoria enable row level security;
revoke all on public.auditoria from anon, authenticated;
grant select on public.auditoria to authenticated;

drop policy if exists auditoria_select on public.auditoria;
create policy auditoria_select on public.auditoria
  for select to authenticated
  using (is_admin(auth.uid()));

commit;
