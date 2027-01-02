-- ============================================================
-- Migration v42 : actus déjà vues, par joueur (pastille de l'onglet Actus)
--  - remplace le repère gardé dans le navigateur : suit le joueur d'un appareil à l'autre, et l'outil Incarner
--  - vu_le = date de la plus récente actu affichée au joueur ; sans ligne, sa date de création (nouveau joueur)
--  - au lancement, tout ce qui est déjà publié compte comme vu
-- N'en remplace aucune autre : l'ancien site reste compatible. À lancer avant de pousser le site.
-- ============================================================

create table if not exists actus_vues (
  joueur_id uuid primary key references joueurs(id) on delete cascade,
  vu_le timestamptz not null
);
alter table actus_vues enable row level security;   -- aucune politique : accès par RPC uniquement
revoke all on actus_vues from anon, authenticated;
insert into actus_vues (joueur_id, vu_le) select id, now() from joueurs on conflict do nothing;

-- Nombre de nouvelles actus pour le joueur de la session (0 sans session)
create or replace function actus_non_vues() returns integer
language sql stable security definer set search_path to 'public' as $$
  select count(*)::int from joueurs j left join actus_vues v on v.joueur_id = j.id
    join actus a on a.created_at > coalesce(v.vu_le, j.created_at)
  where j.id = moi_id();
$$;

-- p_jusque : date de la plus récente actu affichée (une actu publiée entre-temps reste nouvelle) ; ne recule jamais
create or replace function actus_marquer_vues(p_jusque timestamptz) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if moi_id() is null or p_jusque is null then return; end if;
  insert into actus_vues as v (joueur_id, vu_le) values (moi_id(), least(p_jusque, now()))
  on conflict (joueur_id) do update set vu_le = greatest(v.vu_le, excluded.vu_le);
end $$;

revoke all on function actus_non_vues() from public;
revoke all on function actus_marquer_vues(timestamptz) from public;
grant execute on function actus_non_vues() to anon, authenticated;
grant execute on function actus_marquer_vues(timestamptz) to anon, authenticated;
