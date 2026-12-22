-- Recorrências pessoais: cada usuário cria, vê e gerencia só as próprias.
-- As tarefas geradas por uma recorrência aparecem só para o dono (e o responsável),
-- inclusive para admins, que antes viam todas.
begin;

-- 1) Regras de recorrência: só o dono
drop policy if exists "tarefa_recorrencias: leitura por acesso ao depto, dono ou admin" on public.tarefa_recorrencias;
drop policy if exists "tarefa_recorrencias: edição por criador ou admin" on public.tarefa_recorrencias;
drop policy if exists "tarefa_recorrencias: exclusão por criador ou admin" on public.tarefa_recorrencias;
drop policy if exists "tarefa_recorrencias: leitura pelo dono" on public.tarefa_recorrencias;
drop policy if exists "tarefa_recorrencias: edição pelo dono" on public.tarefa_recorrencias;
drop policy if exists "tarefa_recorrencias: exclusão pelo dono" on public.tarefa_recorrencias;

create policy "tarefa_recorrencias: leitura pelo dono" on public.tarefa_recorrencias
  for select to authenticated using (criado_por = auth.uid());
create policy "tarefa_recorrencias: edição pelo dono" on public.tarefa_recorrencias
  for update to authenticated using (criado_por = auth.uid()) with check (criado_por = auth.uid());
create policy "tarefa_recorrencias: exclusão pelo dono" on public.tarefa_recorrencias
  for delete to authenticated using (criado_por = auth.uid());

-- Responsável da recorrência é sempre quem criou
create or replace function public.fn_recorrencia_pessoal()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then new.criado_por := old.criado_por; end if;
  new.responsavel_id := new.criado_por;
  return new;
end;
$$;
drop trigger if exists trg_recorrencia_pessoal on public.tarefa_recorrencias;
create trigger trg_recorrencia_pessoal before insert or update on public.tarefa_recorrencias
  for each row execute function public.fn_recorrencia_pessoal();

-- 2) Tarefas geradas por recorrência: só o dono e o responsável veem
drop policy if exists "tarefas: leitura por visibilidade" on public.tarefas;
create policy "tarefas: leitura por visibilidade" on public.tarefas
  for select to authenticated
  using ((not deletado) and (
    case when recorrencia_id is not null
      then (criado_por = auth.uid() or responsavel_id = auth.uid())
      else (visibilidade = 'publica'
            or (visibilidade = 'departamento' and pode_ler_departamento(auth.uid(), departamento_id))
            or (visibilidade = 'pessoal' and criado_por = auth.uid())
            or is_admin(auth.uid()))
    end));

drop policy if exists "comentarios: leitura por acesso à tarefa" on public.comentarios;
create policy "comentarios: leitura por acesso à tarefa" on public.comentarios
  for select to authenticated
  using ((not deletado) and exists (select 1 from tarefas t where t.id = comentarios.tarefa_id));

commit;
