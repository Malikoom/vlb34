-- v20 (preprod) : résultats de chaque journée de la poule, lus sur volley34.fr par l'Edge Function « classement »
-- (action « journees »), gardés en cache dans la même table que le classement.
alter table public.classement_cache alter column donnees drop not null;
alter table public.classement_cache add column if not exists journees jsonb;
alter table public.classement_cache add column if not exists journees_maj timestamptz;
