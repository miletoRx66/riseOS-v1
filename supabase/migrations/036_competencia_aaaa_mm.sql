-- Competências sempre no formato AAAA-MM.
-- Remove o lançamento de AUM com competência "Julho" (Rise Fixed Yield Sênior, de 06/07/2026):
-- o produto já tem o lançamento correto de 2026-07, e esse texto fazia o BI tratar "Julho"
-- como o mês mais recente (AUM de R$ 14,7M com 1 produto e o gráfico caindo no fim).
begin;

delete from public.fin_snapshots where competencia !~ '^\d{4}-(0[1-9]|1[0-2])$';

alter table public.fin_snapshots drop constraint if exists fin_snapshots_competencia_check;
alter table public.fin_snapshots add constraint fin_snapshots_competencia_check
  check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$');

alter table public.fin_transacoes drop constraint if exists fin_transacoes_competencia_check;
alter table public.fin_transacoes add constraint fin_transacoes_competencia_check
  check (competencia ~ '^\d{4}-(0[1-9]|1[0-2])$');

commit;
