-- =============================================================================
-- RiseOS — Migration 022: corrige o histórico de atividades das tarefas
--
-- A regra da tabela atividades só aceitava alguns tipos, mas o gatilho da
-- Fase 1 também grava "responsavel", "prazo", "prioridade" e "exclusao".
-- Resultado: mudar responsável, prazo ou prioridade de uma tarefa, ou
-- excluí-la, dava erro. Esta migration amplia a regra e passa a registrar
-- também a restauração (saída da lixeira).
-- Idempotente.
-- =============================================================================

begin;

alter table public.atividades drop constraint if exists atividades_tipo_check;
alter table public.atividades add constraint atividades_tipo_check
  check (tipo in ('criacao', 'status', 'comentario', 'anexo', 'subtarefa', 'edicao', 'aprovacao', 'papel', 'link',
                  'responsavel', 'prazo', 'prioridade', 'exclusao', 'restauracao'));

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
    values (new.id, 'criacao', 'criou a tarefa', v_usuario, jsonb_build_object('status', new.status));
    return new;
  end if;
  if new.deletado and not old.deletado then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id)
    values (new.id, 'exclusao', 'excluiu a tarefa', v_usuario);
    return new;
  end if;
  if not new.deletado and old.deletado then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id)
    values (new.id, 'restauracao', 'restaurou a tarefa', v_usuario);
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'status', 'alterou o status', v_usuario, jsonb_build_object('de', old.status, 'para', new.status));
  end if;
  if new.responsavel_id is distinct from old.responsavel_id then
    select nome into v_nome_novo from profiles where id = new.responsavel_id;
    select nome into v_nome_antigo from profiles where id = old.responsavel_id;
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'responsavel', 'alterou o responsável', v_usuario, jsonb_build_object('de', v_nome_antigo, 'para', v_nome_novo));
  end if;
  if new.prazo is distinct from old.prazo then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'prazo', 'alterou o prazo', v_usuario, jsonb_build_object('de', old.prazo, 'para', new.prazo));
  end if;
  if new.prioridade is distinct from old.prioridade then
    insert into atividades (tarefa_id, tipo, descricao, usuario_id, metadata)
    values (new.id, 'prioridade', 'alterou a prioridade', v_usuario, jsonb_build_object('de', old.prioridade, 'para', new.prioridade));
  end if;
  return new;
end;
$$;

commit;
