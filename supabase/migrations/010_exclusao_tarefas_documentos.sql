-- =============================================================================
-- RiseOS — Migration 010: Exclusão (soft delete) de tarefas e documentos
--
-- Problema: tarefas e documentos são excluídos com UPDATE deletado = true,
-- mas a política de SELECT dessas tabelas exige "NOT deletado". O Postgres
-- exige que a linha atualizada continue visível pelas políticas de SELECT,
-- então o UPDATE falha com "new row violates row-level security policy"
-- para qualquer usuário que não seja admin (documentos: nem admin).
--
-- Solução: funções SECURITY DEFINER que validam a permissão e fazem o soft
-- delete. O UPDATE direto continua bloqueado, então excluir só é possível
-- por estas funções, com a regra explícita abaixo.
--
-- Regra: tarefa → criador ou admin; documento → autor ou admin.
-- Idempotente.
-- =============================================================================

begin;

create or replace function public.excluir_tarefa(p_tarefa_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_criado_por uuid;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;

  select criado_por into v_criado_por
  from tarefas where id = p_tarefa_id and not deletado;

  if not found then
    raise exception 'Tarefa não encontrada' using errcode = 'P0002';
  end if;

  if v_criado_por <> auth.uid() and not is_admin(auth.uid()) then
    raise exception 'Apenas o criador da tarefa ou um administrador pode excluí-la'
      using errcode = '42501';
  end if;

  update tarefas set deletado = true where id = p_tarefa_id;
end;
$$;

create or replace function public.excluir_documento(p_documento_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_autor uuid;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;

  select autor_id into v_autor
  from documentos where id = p_documento_id and not deletado;

  if not found then
    raise exception 'Documento não encontrado' using errcode = 'P0002';
  end if;

  if v_autor <> auth.uid() and not is_admin(auth.uid()) then
    raise exception 'Apenas o autor do documento ou um administrador pode excluí-lo'
      using errcode = '42501';
  end if;

  update documentos set deletado = true where id = p_documento_id;
end;
$$;

revoke execute on function public.excluir_tarefa(uuid)    from public, anon;
revoke execute on function public.excluir_documento(uuid) from public, anon;
grant  execute on function public.excluir_tarefa(uuid)    to authenticated;
grant  execute on function public.excluir_documento(uuid) to authenticated;

commit;
