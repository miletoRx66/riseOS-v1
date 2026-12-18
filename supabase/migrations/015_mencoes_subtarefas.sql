-- =============================================================================
-- RiseOS — Migration 015: menções em comentários e subtarefas com prazo
--
-- - comentarios.departamentos_mencionados: @Departamento avisa os membros
--   daquele departamento (a lista de pessoas é montada no banco, não no app).
-- - Notificação de comentário passa a levar direto para a tarefa e a avisar
--   também quem foi mencionado e o autor do comentário respondido.
--   Ninguém é avisado de uma tarefa que não pode ver.
-- - subtarefas.prazo + aviso ao responsável quando é atribuído.
-- Idempotente.
-- =============================================================================

begin;

alter table public.comentarios
  add column if not exists departamentos_mencionados text[] not null default '{}';

alter table public.subtarefas
  add column if not exists prazo date;

-- Mesma regra da RLS de leitura de tarefas
create or replace function public.pode_ver_tarefa(p_usuario uuid, p_tarefa uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from tarefas t
    where t.id = p_tarefa
      and not t.deletado
      and (
        t.visibilidade = 'publica'
        or (t.visibilidade = 'departamento' and has_dept_access(p_usuario, t.departamento_id))
        or t.criado_por = p_usuario
        or t.responsavel_id = p_usuario
        or is_admin(p_usuario)
      )
  );
$$;
revoke all on function public.pode_ver_tarefa(uuid, uuid) from public, anon;

create or replace function public.fn_notificar_comentario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tarefa  tarefas%rowtype;
  v_autor   text;
  v_link    text;
  v_destino record;
begin
  select * into v_tarefa from tarefas where id = new.tarefa_id;
  if not found then return new; end if;

  select nome into v_autor from profiles where id = new.autor_id;
  v_link := '/tarefas/' || new.tarefa_id;

  for v_destino in
    with candidatos(usuario_id, mencionado) as (
      select v_tarefa.responsavel_id, false
      union all select v_tarefa.criado_por, false
      union all select c.autor_id, false from comentarios c where c.id = new.parent_id
      union all select unnest(coalesce(new.mencoes, '{}')), true
      union all
        select p.usuario_id, true
        from permissoes p
        where p.departamento_id = any(coalesce(new.departamentos_mencionados, '{}'))
      union all
        select pr.id, true
        from profiles pr
        where pr.departamento_id = any(coalesce(new.departamentos_mencionados, '{}'))
    )
    select usuario_id, bool_or(mencionado) as mencionado
    from candidatos
    where usuario_id is not null and usuario_id <> new.autor_id
    group by usuario_id
  loop
    continue when not exists (select 1 from profiles where id = v_destino.usuario_id);
    continue when not pode_ver_tarefa(v_destino.usuario_id, new.tarefa_id);

    insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
    values (
      v_destino.usuario_id,
      case when v_destino.mencionado then 'mencao' else 'novo_comentario' end,
      case when v_destino.mencionado
        then coalesce(v_autor, 'Alguém') || ' mencionou você'
        else 'Novo comentário de ' || coalesce(v_autor, 'alguém') end,
      v_tarefa.titulo || ': ' || left(new.conteudo, 140),
      new.tarefa_id, 'tarefa', v_link
    );
  end loop;

  return new;
end;
$$;

-- Aviso ao responsável de uma subtarefa
create or replace function public.fn_notificar_subtarefa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_titulo text;
begin
  if new.responsavel_id is null or new.responsavel_id = auth.uid() then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.responsavel_id is not distinct from old.responsavel_id then
      return new;
    end if;
  end if;
  if not pode_ver_tarefa(new.responsavel_id, new.tarefa_id) then return new; end if;

  select titulo into v_titulo from tarefas where id = new.tarefa_id;
  insert into notificacoes (usuario_id, tipo, titulo, corpo, entidade_id, entidade_tipo, link_interno)
  values (new.responsavel_id, 'subtarefa_atribuida', 'Nova subtarefa para você',
          new.titulo || ' (em ' || coalesce(v_titulo, 'tarefa') || ')',
          new.tarefa_id, 'tarefa', '/tarefas/' || new.tarefa_id);
  return new;
end;
$$;

drop trigger if exists trg_notificar_subtarefa on public.subtarefas;
create trigger trg_notificar_subtarefa
  after insert or update of responsavel_id on public.subtarefas
  for each row execute function public.fn_notificar_subtarefa();

commit;
