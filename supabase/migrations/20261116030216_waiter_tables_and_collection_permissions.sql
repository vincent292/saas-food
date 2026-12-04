-- Scans are scoped to a staff account and a table visit, never to its order cart.
create table public.waiter_table_scans (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  waiter_user_id uuid not null references public.profiles(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete cascade,
  visit_id uuid references public.table_visits(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  primary key (restaurant_id, waiter_user_id, table_id)
);
create index waiter_table_scans_visit on public.waiter_table_scans(visit_id);
alter table public.waiter_table_scans enable row level security;
create policy "staff read own table scans" on public.waiter_table_scans for select to authenticated
  using (waiter_user_id=(select auth.uid()) and has_restaurant_role(restaurant_id,array['waiter','cashier','restaurant_admin']::app_role[]));
revoke all on public.waiter_table_scans from anon,authenticated;
grant select on public.waiter_table_scans to authenticated;
grant all on public.waiter_table_scans to service_role;

create function public.can_collect_waiter_table(p_restaurant uuid,p_table uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select auth.uid() is not null
    and exists(select 1 from restaurants where id=p_restaurant and status='active' and deleted_at is null)
    and has_restaurant_role(p_restaurant,array['waiter']::app_role[])
    and exists(select 1 from tables where id=p_table and restaurant_id=p_restaurant and is_active)
    and exists(select 1 from module_settings where restaurant_id=p_restaurant and module_key='waiter_cash_collection' and is_enabled)
    and not exists(select 1 from support_impersonation_sessions where actor_user_id=auth.uid() and status='active' and expires_at>now())
    and (select action from admin_audit_logs where actor_user_id=auth.uid() and restaurant_id=p_restaurant
      and action in ('waiter_shift_opened','waiter_shift_closed') order by created_at desc,id desc limit 1)='waiter_shift_opened'
    and (not exists(select 1 from waiter_table_assignments where restaurant_id=p_restaurant)
      or exists(select 1 from waiter_table_assignments where restaurant_id=p_restaurant and table_id=p_table and waiter_user_id=auth.uid()));
$$;
revoke all on function public.can_collect_waiter_table(uuid,uuid) from public,anon;
grant execute on function public.can_collect_waiter_table(uuid,uuid) to authenticated;

create function public.scan_staff_table(p_restaurant uuid,p_table uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare visit uuid; manager boolean;
begin
  if auth.uid() is null then raise exception 'table-scan-forbidden' using errcode='42501';end if;
  if exists(select 1 from support_impersonation_sessions where actor_user_id=auth.uid() and status='active' and expires_at>now()) then raise exception 'table-scan-forbidden' using errcode='42501';end if;
  manager:=is_superadmin() or has_restaurant_role(p_restaurant,array['restaurant_admin','cashier']::app_role[]);
  if not manager and not has_restaurant_role(p_restaurant,array['waiter']::app_role[]) then
    raise exception 'table-scan-forbidden' using errcode='42501';end if;
  if not exists(select 1 from tables t join restaurants r on r.id=t.restaurant_id
    where t.id=p_table and t.restaurant_id=p_restaurant and t.is_active and r.status='active' and r.deleted_at is null) then
    raise exception 'table-not-found';end if;
  if not manager then
    if (select action from admin_audit_logs where actor_user_id=auth.uid() and restaurant_id=p_restaurant
      and action in ('waiter_shift_opened','waiter_shift_closed') order by created_at desc,id desc limit 1) is distinct from 'waiter_shift_opened'
      or (exists(select 1 from waiter_table_assignments where restaurant_id=p_restaurant)
        and not exists(select 1 from waiter_table_assignments where restaurant_id=p_restaurant and table_id=p_table and waiter_user_id=auth.uid())) then
      raise exception 'table-scan-forbidden' using errcode='42501';end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('table-visit:'||p_table::text,0));
  select id into visit from table_visits where restaurant_id=p_restaurant and table_id=p_table and status='open';
  insert into waiter_table_scans(restaurant_id,waiter_user_id,table_id,visit_id)
    values(p_restaurant,auth.uid(),p_table,visit)
    on conflict(restaurant_id,waiter_user_id,table_id) do update set visit_id=excluded.visit_id,scanned_at=now();
  return visit;
end $$;
revoke all on function public.scan_staff_table(uuid,uuid) from public,anon;
grant execute on function public.scan_staff_table(uuid,uuid) to authenticated;

create function public.sync_scanned_table_visit() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if new.status='open' then
    update waiter_table_scans set visit_id=new.id
      where restaurant_id=new.restaurant_id and table_id=new.table_id and visit_id is null;
  else
    delete from waiter_table_scans where visit_id=new.id;
  end if;
  return new;
end $$;
create trigger sync_scanned_table_visit after insert or update of status on public.table_visits
  for each row execute function public.sync_scanned_table_visit();
revoke all on function public.sync_scanned_table_visit() from public,anon,authenticated;

-- Delegate table settlement only. This never grants cashier/session access,
-- never manually confirms a bank payment, and rechecks shift/assignment each time.
do $migration$
declare signature text; definition text; patched text;
begin
  foreach signature in array array[
    'public.charge_order_with_cash_movement(uuid,uuid,payment_method_type,text,text)',
    'public.settle_table_with_cash_movements(uuid,uuid,payment_method_type,text,text)',
    'public.settle_table_with_tender(uuid,uuid,payment_method_type,numeric,text,text)',
    'public.close_table_account(uuid,uuid,uuid,payment_method_type,numeric)'
  ] loop
    definition:=pg_get_functiondef(signature::regprocedure);
    if signature like '%charge_order_with_cash_movement%' then
      patched:=regexp_replace(definition,
        'has_restaurant_role\(p_restaurant_id,\s*array\[''restaurant_admin'',''cashier''\]::app_role\[\]\)',
        'has_restaurant_role(p_restaurant_id,array[''restaurant_admin'',''cashier'']::app_role[]) or (p_payment_method=''cash'' and exists(select 1 from orders delegated where delegated.id=p_order_id and delegated.restaurant_id=p_restaurant_id and delegated.order_type=''table'' and can_collect_waiter_table(p_restaurant_id,delegated.table_id)))');
    else
      patched:=regexp_replace(definition,
        'has_restaurant_role\(p_restaurant_id,\s*array\[''restaurant_admin'',''cashier''\]::app_role\[\]\)',
        'has_restaurant_role(p_restaurant_id,array[''restaurant_admin'',''cashier'']::app_role[]) or (p_payment_method in (''cash'',''qr'') and can_collect_waiter_table(p_restaurant_id,p_table_id))');
    end if;
    if patched=definition then raise exception 'table-collection-definition-changed: %',signature;end if;
    execute patched;
  end loop;
end $migration$;

-- Even a delegated waiter must use the settlement RPC so the sale, cash tender
-- and account close remain atomic. Block direct Data API payment edits.
create function public.guard_direct_waiter_collection() returns trigger
language plpgsql security invoker set search_path=public as $$
begin
  if current_user='authenticated' and auth.uid() is not null
    and has_restaurant_role(old.restaurant_id,array['waiter']::app_role[])
    and not (is_superadmin() or has_restaurant_role(old.restaurant_id,array['restaurant_admin','cashier']::app_role[]))
    and (new.payment_status is distinct from old.payment_status or new.payment_method is distinct from old.payment_method
      or new.payment_verified_at is distinct from old.payment_verified_at or new.total is distinct from old.total) then
    raise exception 'cash access denied' using errcode='42501';
  end if;
  return new;
end $$;
create trigger guard_direct_waiter_collection before update on public.orders
  for each row execute function public.guard_direct_waiter_collection();
revoke all on function public.guard_direct_waiter_collection() from public,anon,authenticated;
