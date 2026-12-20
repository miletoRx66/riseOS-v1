-- =============================================================================
-- RiseOS — Migration 031: remove o RH (Fase E descontinuada)
--
-- As migrations 029_rh e 030_rh_corrige_gravidade foram aplicadas no banco de
-- produção em 20/12/2026, mas a Fase E foi descontinuada antes de publicar
-- (branch fase-e-rh, fora do main). Esta migration remove tudo o que elas
-- criaram. Usa "if exists" para funcionar também em bancos que nunca as rodaram.
-- Os registros já gravados na auditoria permanecem (auditoria é imutável).
-- =============================================================================

begin;

drop table if exists public.rh_registros;
drop table if exists public.rh_ausencias;
drop table if exists public.rh_colaboradores;

drop function if exists public.rh_importar_usuarios();
drop function if exists public.fn_rh_colaboradores_regras();
drop function if exists public.fn_rh_ausencias_regras();
drop function if exists public.fn_rh_ausencias_avisos();
drop function if exists public.fn_rh_registros_insert();
drop function if exists public.fn_rh_registro_imutavel();

-- Volta a lista de tipos de aviso para antes do RH (sem 'ausencia')
alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket', 'solicitacao', 'formulario', 'lead', 'social']));

commit;
