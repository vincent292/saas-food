-- Dedicated scheduler so deploying account deletion does not change billing automation.
create function public.configure_restaurant_deletion_worker(p_secret text)
returns void language plpgsql security definer set search_path=public,pg_catalog as $$
declare secret_id uuid;
begin
  if p_secret is null or length(p_secret)<32 or length(p_secret)>256 then raise exception 'invalid-worker-secret'; end if;
  select id into secret_id from vault.secrets where name='restaurant_deletion_worker_secret';
  if secret_id is null then perform vault.create_secret(p_secret,'restaurant_deletion_worker_secret');
  else perform vault.update_secret(secret_id,p_secret); end if;
end $$;

create function public.dispatch_restaurant_deletion_worker()
returns bigint language plpgsql security definer set search_path=public,pg_catalog as $$
declare worker_secret text; issued_at text; signature text; request_id bigint;
begin
  -- Only records with a reviewed expiration may be removed by this scheduled task.
  delete from restaurant_deletion_financial_records where retained_until is not null and retained_until<=now();
  if not exists(select 1 from restaurant_deletion_requests where status in ('scheduled','database_deleted')
    and execute_after<=now() and (lease_until is null or lease_until<now())) then return null; end if;
  select decrypted_secret into worker_secret from vault.decrypted_secrets where name='restaurant_deletion_worker_secret';
  if worker_secret is null then return null; end if;
  issued_at:=floor(extract(epoch from clock_timestamp()))::bigint::text;
  signature:=encode(extensions.hmac('restaurant-deletion-v1:'||issued_at,worker_secret,'sha256'),'hex');
  select net.http_post(url:='https://www.yopido.shop/api/cron/restaurant-deletions',
    headers:=jsonb_build_object('Content-Type','application/json','X-Deletion-Time',issued_at,'X-Deletion-Signature',signature),
    body:='{}'::jsonb,timeout_milliseconds:=60000) into request_id;
  return request_id;
end $$;

revoke all on function public.configure_restaurant_deletion_worker(text), public.dispatch_restaurant_deletion_worker() from public,anon,authenticated;
grant execute on function public.configure_restaurant_deletion_worker(text) to service_role;
select cron.schedule('restaurant-deletion-worker','*/15 * * * *','select public.dispatch_restaurant_deletion_worker()');
