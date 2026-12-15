-- =============================================================================
-- RiseOS — Migration 011: Histórico de tarefas e evolução dos KRs
--
-- As tabelas atividades e kr_snapshots existiam, mas nada gravava nelas.
-- Esta migration passa a registrar automaticamente, pelo banco:
--   - atividades: criação, mudança de status, responsável, prazo, prioridade,
--     subtarefa concluída/reaberta e exclusão de tarefa;
--   - kr_snapshots: cada mudança de valor_atual de um key result;
--   - tarefas.concluido_em: quando a tarefa foi concluída (base da tendência
--     mensal dos relatórios).
-- Inclui backfill a partir dos dados existentes. Idempotente.
-- =============================================================================

begin;

-- ─── 1. Data de conclusão ───────────────────────────────────────────────────
alter table public.tarefas add column if not exists concluido_em timestamptz;

-- Backfill: sem histórico, a melhor aproximação é a última atualização.
update public.tarefas
set concluido_em = atualizado_em
where status = 'concluido' and concluido_em is null;

create or replace function public.fn_tarefas_concluido_em()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'concluido' and (tg_op = 'INSERT' or old.status is distinct from 'concluido') then
    new.concluido_em := coalesce(new.concluido_em, now());
  elsif new.status <> 'concluido' then
    new.concluido_em := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tarefas_concluido_em on public.tarefas;
create trigger trg_tarefas_concluido_em
  before insert or update of status on public.tarefas
  for each row execute function public.fn_tarefas_concluido_em();

-- ─── 2. Histórico de atividades das tarefas ─────────────────────────────────
-- SECURITY DEFINER: grava o histórico mesmo quando a política de INSERT de
-- atividades não permitiria (ex.: tarefa gerada por recorrência, sem usuário).
create or replace function public.fn_registrar_atividade_tarefa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario uuid := coalesce(auth.uid(), new.criado_por);
  v_nome_novo text;
  v_nome_antigo text;
begin
  if tg_op = 'INSERT' then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'criacao', 'criou a tarefa', v_usuario,
            jsonb_build_object('status', new.status));
    return new;
  end if;

  if new.deletado and not old.deletado then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id)
    values (new.id, 'exclusao', 'excluiu a tarefa', v_usuario);
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'status', 'alterou o status', v_usuario,
            jsonb_build_object('de', old.status, 'para', new.status));
  end if;

  if new.responsavel_id is distinct from old.responsavel_id then
    select nome into v_nome_novo from profiles where id = new.responsavel_id;
    select nome into v_nome_antigo from profiles where id = old.responsavel_id;
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'responsavel', 'alterou o responsável', v_usuario,
            jsonb_build_object('de', v_nome_antigo, 'para', v_nome_novo));
  end if;

  if new.prazo is distinct from old.prazo then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'prazo', 'alterou o prazo', v_usuario,
            jsonb_build_object('de', old.prazo, 'para', new.prazo));
  end if;

  if new.prioridade is distinct from old.prioridade then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'prioridade', 'alterou a prioridade', v_usuario,
            jsonb_build_object('de', old.prioridade, 'para', new.prioridade));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_registrar_atividade_tarefa on public.tarefas;
create trigger trg_registrar_atividade_tarefa
  after insert or update of status, responsavel_id, prazo, prioridade, deletado on public.tarefas
  for each row execute function public.fn_registrar_atividade_tarefa();

create or replace function public.fn_registrar_atividade_subtarefa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario uuid;
begin
  if new.concluida is not distinct from old.concluida then
    return new;
  end if;
  select coalesce(auth.uid(), t.criado_por) into v_usuario from tarefas t where t.id = new.tarefa_id;
  insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
  values (new.tarefa_id, 'subtarefa',
          case when new.concluida then 'concluiu uma subtarefa' else 'reabriu uma subtarefa' end,
          v_usuario, jsonb_build_object('titulo', new.titulo));
  return new;
end;
$$;

drop trigger if exists trg_registrar_atividade_subtarefa on public.subtarefas;
create trigger trg_registrar_atividade_subtarefa
  after update of concluida on public.subtarefas
  for each row execute function public.fn_registrar_atividade_subtarefa();

-- Backfill: registro de criação para tarefas que ainda não têm histórico.
insert into public.atividades (tarefa_id, tipo, descricao, usuario_id, metadata, criado_em)
select t.id, 'criacao', 'criou a tarefa', t.criado_por, '{}'::jsonb, t.criado_em
from public.tarefas t
where not exists (select 1 from public.atividades a where a.tarefa_id = t.id and a.tipo = 'criacao');

create index if not exists idx_atividades_tarefa_criado on public.atividades (tarefa_id, criado_em desc);

-- ─── 3. Evolução dos key results ────────────────────────────────────────────
create or replace function public.fn_registrar_kr_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario uuid;
begin
  if tg_op = 'UPDATE' and new.valor_atual is not distinct from old.valor_atual then
    return new;
  end if;
  select coalesce(auth.uid(), o.responsavel_id) into v_usuario from okrs o where o.id = new.okr_id;
  insert into kr_snapshots (kr_id, valor, registrado_por)
  values (new.id, coalesce(new.valor_atual, 0), v_usuario);
  return new;
end;
$$;

drop trigger if exists trg_registrar_kr_snapshot on public.key_results;
create trigger trg_registrar_kr_snapshot
  after insert or update of valor_atual on public.key_results
  for each row execute function public.fn_registrar_kr_snapshot();

-- Backfill: valor atual de cada KR como primeiro ponto da série.
insert into public.kr_snapshots (kr_id, valor, registrado_por, criado_em)
select kr.id, coalesce(kr.valor_atual, 0), o.responsavel_id, coalesce(kr.atualizado_em, kr.criado_em)
from public.key_results kr
join public.okrs o on o.id = kr.okr_id
where not exists (select 1 from public.kr_snapshots s where s.kr_id = kr.id);

create index if not exists idx_kr_snapshots_kr_criado on public.kr_snapshots (kr_id, criado_em);

-- Funções de trigger não devem ser chamadas pela API.
revoke execute on function public.fn_registrar_atividade_tarefa()    from public, anon, authenticated;
revoke execute on function public.fn_registrar_atividade_subtarefa() from public, anon, authenticated;
revoke execute on function public.fn_registrar_kr_snapshot()         from public, anon, authenticated;

commit;
