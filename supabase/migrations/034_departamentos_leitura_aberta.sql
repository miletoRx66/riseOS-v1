-- Todos os departamentos com leitura aberta: qualquer pessoa entra na página,
-- vê tarefas de departamento, OKRs e pede solicitações. Edição continua só da equipe.
-- CRM, AUM, transações e pipeline seguem com as regras próprias (só a equipe).
begin;
alter table public.departamentos alter column leitura_aberta set default true;
update public.departamentos set leitura_aberta = true where not leitura_aberta;
commit;
