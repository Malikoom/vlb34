-- ============================================================
-- Migration v14 : actus modifiables, épinglage en un clic, photos envoyées depuis le téléphone
--  - admin_modifier_actu : corrige une actu existante (mêmes contrôles que la publication)
--  - admin_epingler_actu : épingle ou désépingle sans republier
--  - bucket Storage public « actus » : les photos y sont déposées par l'Edge Function
--    « actus_image » (code admin vérifié, clé service_role). Aucune politique sur
--    storage.objects : la clé publique ne peut rien y écrire, seulement lire les URL publiques.
-- À lancer UNE FOIS dans Supabase > SQL Editor (preprod d'abord, puis prod),
-- puis déployer l'Edge Function actus_image (verify_jwt = false).
-- Poussez le nouvel index.html seulement APRÈS cette migration.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('actus', 'actus', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function admin_modifier_actu(p_code text, p_id uuid, p_titre text, p_texte text,
                                               p_url text, p_date date, p_image text, p_epingle boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform admin_ok(p_code);
  p_titre := btrim(coalesce(p_titre, ''));
  p_url := nullif(btrim(coalesce(p_url, '')), '');
  p_image := nullif(btrim(coalesce(p_image, '')), '');
  if length(p_titre) not between 1 and 120 then raise exception 'Titre invalide (1 à 120 caractères)'; end if;
  if length(coalesce(p_texte, '')) > 4000 then raise exception 'Texte trop long (4000 caractères maximum)'; end if;
  if p_url is not null and (length(p_url) > 500 or p_url !~* '^https?://[^[:space:]]+$') then
    raise exception 'Lien invalide : il doit commencer par https://';
  end if;
  if p_image is not null and (length(p_image) > 1000 or p_image !~* '^https://[^[:space:]]+$') then
    p_image := null;
  end if;
  update actus set titre = p_titre, texte = coalesce(p_texte, ''), url = p_url, image = p_image,
                   date_evenement = p_date, epingle = coalesce(p_epingle, false)
  where id = p_id;
  if not found then raise exception 'Actu introuvable (déjà supprimée ?)'; end if;
end $$;

create or replace function admin_epingler_actu(p_code text, p_id uuid, p_epingle boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform admin_ok(p_code);
  update actus set epingle = coalesce(p_epingle, false) where id = p_id;
  if not found then raise exception 'Actu introuvable (déjà supprimée ?)'; end if;
end $$;

revoke all on function admin_modifier_actu(text, uuid, text, text, text, date, text, boolean) from public;
revoke all on function admin_epingler_actu(text, uuid, boolean) from public;
grant execute on function admin_modifier_actu(text, uuid, text, text, text, date, text, boolean) to anon, authenticated;
grant execute on function admin_epingler_actu(text, uuid, boolean) to anon, authenticated;

-- ---------- « Ça m'intéresse » sur les actus ----------
-- Un joueur (identité choisie dans la liste, comme pour les réponses) marque son intérêt ;
-- tout le monde voit le nombre et les prénoms. Supprimer l'actu supprime les intérêts.
create table if not exists actus_interets (
  actu_id uuid not null references actus(id) on delete cascade,
  joueur_id uuid not null references joueurs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (actu_id, joueur_id)
);
alter table actus_interets enable row level security;   -- aucune politique : accès par RPC uniquement

create or replace function actu_interet(p_actu uuid, p_joueur uuid, p_oui boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from joueurs where id = p_joueur and actif) then raise exception 'Joueur inconnu'; end if;
  if not exists (select 1 from actus where id = p_actu) then raise exception 'Actu introuvable (supprimée ?)'; end if;
  if coalesce(p_oui, false) then
    insert into actus_interets (actu_id, joueur_id) values (p_actu, p_joueur) on conflict do nothing;
  else
    delete from actus_interets where actu_id = p_actu and joueur_id = p_joueur;
  end if;
end $$;
revoke all on function actu_interet(uuid, uuid, boolean) from public;
grant execute on function actu_interet(uuid, uuid, boolean) to anon, authenticated;

-- actus_liste renvoie en plus « interesses » : [{id, prenom}] dans l'ordre des clics
create or replace function actus_liste() returns json
language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(a order by a.epingle desc, a.created_at desc), '[]'::json)
  from (select x.id, x.titre, x.texte, x.url, x.image, x.date_evenement, x.epingle, x.created_at,
               (select coalesce(json_agg(json_build_object('id', j.id, 'prenom', j.prenom) order by i.created_at), '[]'::json)
                from actus_interets i join joueurs j on j.id = i.joueur_id
                where i.actu_id = x.id) as interesses
        from actus x order by x.epingle desc, x.created_at desc limit 30) a;
$$;
