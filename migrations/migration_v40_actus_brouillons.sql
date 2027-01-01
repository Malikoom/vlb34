-- ============================================================
-- Migration v40 : brouillons d'actus
--  - table à part (actus_brouillons) : un brouillon ne peut donc ni sortir par actus_liste(),
--    ni recevoir de réaction ou de vote, ni déclencher la notification « Nouvelle actu »
--  - un brouillon peut être incomplet (sans titre, sondage à un seul choix) ; les contrôles
--    habituels s'appliquent à la publication, qui passe par admin_publier_actu
--  - admins seulement (admin_ok dans chaque fonction)
-- N'en remplace aucune autre : l'ancien site reste compatible. À lancer avant de pousser le site.
-- ============================================================

create table if not exists actus_brouillons (
  id uuid primary key default gen_random_uuid(),
  titre text not null default '',
  texte text not null default '',
  url text,
  image text,
  date_evenement date,
  epingle boolean not null default false,
  sondage jsonb,
  created_at timestamptz not null default now(),
  maj_le timestamptz not null default now()
);
alter table actus_brouillons enable row level security;   -- aucune politique : accès par RPC uniquement
revoke all on actus_brouillons from anon, authenticated;

create or replace function admin_brouillons(p_code text) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  return (select coalesce(json_agg(b order by b.maj_le desc), '[]'::json)
          from (select id, titre, texte, url, image, date_evenement, epingle, sondage, maj_le from actus_brouillons) b);
end $$;

-- p_id null : nouveau brouillon ; renvoie l'id. p_sondage null ou {} : pas de sondage.
create or replace function admin_enregistrer_brouillon(p_code text, p_id uuid, p_titre text, p_texte text, p_url text, p_date date,
                                                       p_image text, p_epingle boolean, p_sondage jsonb default null) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare r uuid;
begin
  perform admin_ok(p_code);
  p_titre := btrim(coalesce(p_titre, ''));
  p_texte := coalesce(p_texte, '');
  p_url := nullif(btrim(coalesce(p_url, '')), '');
  p_image := nullif(btrim(coalesce(p_image, '')), '');
  if p_sondage = '{}'::jsonb then p_sondage := null; end if;
  if length(p_titre) > 120 then raise exception 'Titre trop long (120 caractères maximum)'; end if;
  if length(p_texte) > 4000 then raise exception 'Texte trop long (4000 caractères maximum)'; end if;
  if length(p_url) > 500 then raise exception 'Lien trop long (500 caractères maximum)'; end if;
  if p_image is not null and (length(p_image) > 1000 or p_image !~* '^https://[^[:space:]]+$') then p_image := null; end if;
  if p_sondage is not null and (jsonb_typeof(p_sondage) <> 'object' or jsonb_typeof(p_sondage -> 'choix') is distinct from 'array'
                                or length(p_sondage::text) > 2000) then
    raise exception 'Sondage invalide';
  end if;
  if p_titre = '' and btrim(p_texte) = '' and p_url is null and p_image is null and p_sondage is null then
    raise exception 'Le brouillon est vide';
  end if;
  if p_id is null then
    insert into actus_brouillons (titre, texte, url, image, date_evenement, epingle, sondage)
    values (p_titre, p_texte, p_url, p_image, p_date, coalesce(p_epingle, false), p_sondage) returning id into r;
  else
    update actus_brouillons set titre = p_titre, texte = p_texte, url = p_url, image = p_image, date_evenement = p_date,
                                epingle = coalesce(p_epingle, false), sondage = p_sondage, maj_le = now()
    where id = p_id returning id into r;
    if r is null then raise exception 'Brouillon introuvable (déjà publié ou supprimé ?)'; end if;
  end if;
  return r;
end $$;

-- Publie le contenu envoyé et retire le brouillon, ensemble : si un contrôle échoue, le brouillon reste ;
-- deux appuis ne publient (et ne notifient) qu'une fois.
create or replace function admin_publier_brouillon(p_code text, p_id uuid, p_titre text, p_texte text, p_url text, p_date date,
                                                   p_image text, p_epingle boolean, p_sondage jsonb default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  delete from actus_brouillons where id = p_id;
  if not found then raise exception 'Brouillon introuvable (déjà publié ou supprimé ?)'; end if;
  perform admin_publier_actu(p_code, p_titre, p_texte, p_url, p_date, p_image, p_epingle, p_sondage);
end $$;

create or replace function admin_supprimer_brouillon(p_code text, p_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform admin_ok(p_code);
  delete from actus_brouillons where id = p_id;
end $$;

revoke all on function admin_brouillons(text) from public;
revoke all on function admin_enregistrer_brouillon(text, uuid, text, text, text, date, text, boolean, jsonb) from public;
revoke all on function admin_publier_brouillon(text, uuid, text, text, text, date, text, boolean, jsonb) from public;
revoke all on function admin_supprimer_brouillon(text, uuid) from public;
grant execute on function admin_brouillons(text) to anon, authenticated;
grant execute on function admin_enregistrer_brouillon(text, uuid, text, text, text, date, text, boolean, jsonb) to anon, authenticated;
grant execute on function admin_publier_brouillon(text, uuid, text, text, text, date, text, boolean, jsonb) to anon, authenticated;
grant execute on function admin_supprimer_brouillon(text, uuid) to anon, authenticated;
