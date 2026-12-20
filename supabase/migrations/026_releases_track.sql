-- =============================================================================
-- RiseOS — Migration 026: Releases no padrão do export do Hous3 Track
--
-- 1) Novo andamento "cancelada" (o Track tem releases canceladas; antes elas
--    virariam "adiada"). Canceladas ficam fora do calendário e dos números.
-- 2) id_externo: o "ID da release" do Track. A importação reconhece a release
--    por ele, mesmo quando o número ou o projeto mudam no Track.
-- =============================================================================

begin;

alter table public.departamento_releases drop constraint if exists departamento_releases_status_check;
alter table public.departamento_releases add constraint departamento_releases_status_check
  check (status in ('planejada', 'em_desenvolvimento', 'entregue', 'adiada', 'cancelada'));

alter table public.departamento_releases
  add column if not exists id_externo text;

alter table public.departamento_releases drop constraint if exists departamento_releases_id_externo_check;
alter table public.departamento_releases add constraint departamento_releases_id_externo_check
  check (id_externo is null or char_length(id_externo) between 1 and 120);

create unique index if not exists departamento_releases_id_externo_uk
  on public.departamento_releases (departamento_id, id_externo) where id_externo is not null;

commit;
