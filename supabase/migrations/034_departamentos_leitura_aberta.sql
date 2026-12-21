-- Departamentos públicos para todos os funcionários (todo usuário do RiseOS é da Rise).
-- Leitura: qualquer usuário logado vê tudo de qualquer departamento, inclusive
-- CRM, pipeline de parceiros e dados do Financeiro.
-- Edição: nada muda, continua só com a equipe de cada área e admins.
-- As regras abaixo são só de leitura (SELECT) e respeitam departamentos.leitura_aberta,
-- então dá para fechar uma área de novo só desligando a flag dela.
begin;

alter table public.departamentos alter column leitura_aberta set default true;
update public.departamentos set leitura_aberta = true where not leitura_aberta;

-- Comercial: CRM e pipeline
drop policy if exists "crm_clientes: leitura pública" on public.crm_clientes;
create policy "crm_clientes: leitura pública" on public.crm_clientes
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "crm_operacoes: leitura pública" on public.crm_operacoes;
create policy "crm_operacoes: leitura pública" on public.crm_operacoes
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "crm_cliente_notas: leitura pública" on public.crm_cliente_notas;
create policy "crm_cliente_notas: leitura pública" on public.crm_cliente_notas
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "crm_operacao_comentarios: leitura pública" on public.crm_operacao_comentarios;
create policy "crm_operacao_comentarios: leitura pública" on public.crm_operacao_comentarios
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "pipeline_parceiros: leitura pública" on public.pipeline_parceiros;
create policy "pipeline_parceiros: leitura pública" on public.pipeline_parceiros
  for select to authenticated using ((not deletado) and pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "pipeline_contatos: leitura pública" on public.pipeline_contatos;
create policy "pipeline_contatos: leitura pública" on public.pipeline_contatos
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "pipeline_comentarios: leitura pública" on public.pipeline_comentarios;
create policy "pipeline_comentarios: leitura pública" on public.pipeline_comentarios
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

drop policy if exists "pipeline_historico: leitura pública" on public.pipeline_historico_distribuicao;
create policy "pipeline_historico: leitura pública" on public.pipeline_historico_distribuicao
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'comercial'));

-- Financeiro
drop policy if exists "fin_produtos: leitura pública" on public.fin_produtos;
create policy "fin_produtos: leitura pública" on public.fin_produtos
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'financeiro'));

drop policy if exists "fin_snapshots: leitura pública" on public.fin_snapshots;
create policy "fin_snapshots: leitura pública" on public.fin_snapshots
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'financeiro'));

drop policy if exists "fin_transacoes: leitura pública" on public.fin_transacoes;
create policy "fin_transacoes: leitura pública" on public.fin_transacoes
  for select to authenticated using (pode_ler_departamento(auth.uid(), 'financeiro'));

-- Detalhes de tarefas: quem vê a tarefa vê subtarefas, anexos e links
drop policy if exists "subtarefas: leitura por quem vê a tarefa" on public.subtarefas;
create policy "subtarefas: leitura por quem vê a tarefa" on public.subtarefas
  for select to authenticated using (exists (select 1 from tarefas t where t.id = subtarefas.tarefa_id));

drop policy if exists "anexos: leitura por quem vê a tarefa" on public.anexos;
create policy "anexos: leitura por quem vê a tarefa" on public.anexos
  for select to authenticated using (exists (select 1 from tarefas t where t.id = anexos.tarefa_id));

drop policy if exists "tarefa_links: leitura por quem vê a tarefa" on public.tarefa_links;
create policy "tarefa_links: leitura por quem vê a tarefa" on public.tarefa_links
  for select to authenticated using (exists (select 1 from tarefas t where t.id = tarefa_links.tarefa_id));

commit;
