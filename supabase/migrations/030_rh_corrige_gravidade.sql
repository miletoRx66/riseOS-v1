-- =============================================================================
-- RiseOS — Migration 030: corrige a regra de gravidade do log de RH
--
-- Na 029 a checagem aceitava ocorrência SEM gravidade (comparação com valor
-- nulo resulta em "desconhecido", e o banco deixa passar). Agora: ocorrência
-- exige leve/moderada/grave; feedback e reconhecimento não têm gravidade.
-- =============================================================================

begin;

alter table public.rh_registros drop constraint if exists rh_reg_gravidade_check;
alter table public.rh_registros add constraint rh_reg_gravidade_check check (
  case when tipo = 'ocorrencia'
       then coalesce(gravidade in ('leve', 'moderada', 'grave'), false)
       else gravidade is null
  end);

commit;
