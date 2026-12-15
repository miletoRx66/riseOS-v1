-- =============================================================================
-- RiseOS — Migration 014: notificações de ticket
--
-- A notificação de solicitação externa (migration 013) grava
-- entidade_tipo = 'ticket', mas a constraint de notificacoes só aceitava
-- tarefa/canal/aprovacao/okr — o INSERT do ticket público falhava inteiro.
-- Também limpa as tentativas que falharam por isso e contaram no limite.
-- Idempotente.
-- =============================================================================

begin;

alter table public.notificacoes drop constraint if exists notificacoes_entidade_tipo_check;
alter table public.notificacoes add constraint notificacoes_entidade_tipo_check
  check (entidade_tipo = any (array['tarefa', 'canal', 'aprovacao', 'okr', 'ticket']));

-- Tentativas registradas sem ticket criado (falharam pela constraint acima)
delete from public.tickets_envios_publicos e
where not exists (
  select 1 from public.tickets t
  where t.link_publico_id = e.link_id
    and t.criado_em between e.criado_em - interval '1 minute' and e.criado_em + interval '1 minute'
);

commit;
