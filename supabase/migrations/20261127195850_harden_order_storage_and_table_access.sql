-- Phone and order number are display identifiers, not proof of ownership.
revoke execute on function public.get_public_order_lookup(uuid, text, text) from public, anon, authenticated;

-- Keep the existing tracking contract while removing billing documents and
-- information that neither guest tracking client needs.
alter function public.get_public_order(uuid, text) rename to get_public_order_unredacted;
revoke all on function public.get_public_order_unredacted(uuid, text) from public, anon, authenticated, service_role;

create function public.get_public_order(p_order_id uuid, p_tracking_token text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select public.get_public_order_unredacted(p_order_id, p_tracking_token)
    - array['customer_email', 'invoice_document_type', 'invoice_document_number', 'invoice_name', 'payment_receipt_url', 'payment_receipt_reference'];
$$;
revoke execute on function public.get_public_order(uuid, text) from public;
grant execute on function public.get_public_order(uuid, text) to anon, authenticated, service_role;

-- Public catalogue files are published through the authorized Next.js upload
-- paths. The bucket itself no longer grants cross-tenant writes.
drop policy if exists "authenticated uploads restaurant assets" on storage.objects;
drop policy if exists "authenticated updates restaurant assets" on storage.objects;
drop policy if exists "authenticated deletes restaurant assets" on storage.objects;

-- The printable code and the public QR capability have different lifetimes.
-- Keep the capability out of public catalogue data and table row broadcasts.
create table public.table_qr_keys (
  table_id uuid primary key references public.tables(id) on delete cascade,
  key text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
    check (key ~ '^[a-f0-9]{64}$')
);
alter table public.table_qr_keys enable row level security;
revoke all on public.table_qr_keys from public, anon, authenticated;
grant select on public.table_qr_keys to authenticated;
grant all on public.table_qr_keys to service_role;

create policy "managers read table QR keys" on public.table_qr_keys for select to authenticated
using (
  (select public.is_superadmin()) or exists (
    select 1 from public.tables t
    where t.id = table_id and public.has_restaurant_role(t.restaurant_id, array['restaurant_admin']::public.app_role[])
  )
);

insert into public.table_qr_keys (table_id) select id from public.tables;

create function public.ensure_table_qr_key()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.table_qr_keys (table_id) values (new.id);
  return new;
end;
$$;
revoke execute on function public.ensure_table_qr_key() from public, anon, authenticated;
create trigger ensure_table_qr_key after insert on public.tables
for each row execute function public.ensure_table_qr_key();

drop policy if exists "public reads active tables" on public.tables;
drop policy if exists "admins and waiters manage tables" on public.tables;
create policy "managers manage tables" on public.tables for all to authenticated
using (
  (select public.is_superadmin()) or public.has_restaurant_role(restaurant_id, array['restaurant_admin']::public.app_role[])
)
with check (
  (select public.is_superadmin()) or public.has_restaurant_role(restaurant_id, array['restaurant_admin']::public.app_role[])
);

-- Use the same assignment rule the waiter workspace uses to display tables.
create function public.can_read_waiter_table_order(p_restaurant uuid, p_table uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.tables t where t.id = p_table and t.restaurant_id = p_restaurant)
    and public.has_restaurant_role(p_restaurant, array['waiter']::public.app_role[])
    and (
      not exists (select 1 from public.waiter_table_assignments a where a.restaurant_id = p_restaurant)
      or exists (
        select 1 from public.waiter_table_assignments a
        where a.restaurant_id = p_restaurant and a.table_id = p_table and a.waiter_user_id = (select auth.uid())
      )
    );
$$;
revoke execute on function public.can_read_waiter_table_order(uuid, uuid) from public, anon;
grant execute on function public.can_read_waiter_table_order(uuid, uuid) to authenticated;

drop policy if exists "members read orders" on public.orders;
create policy "staff read orders by role" on public.orders for select to authenticated
using (
  (select public.is_superadmin())
  or public.has_restaurant_role(restaurant_id, array['restaurant_admin', 'cashier', 'kitchen']::public.app_role[])
  or (order_type = 'table' and public.can_read_waiter_table_order(restaurant_id, table_id))
);

drop policy if exists "members read order items" on public.order_items;
create policy "read lines of visible orders" on public.order_items for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_items.order_id));

drop policy if exists "members update orders" on public.orders;
create policy "order operators update orders" on public.orders for update to authenticated
using (
  (select public.is_superadmin())
  or public.has_restaurant_role(restaurant_id, array['restaurant_admin', 'cashier', 'kitchen']::public.app_role[])
)
with check (
  (select public.is_superadmin())
  or public.has_restaurant_role(restaurant_id, array['restaurant_admin', 'cashier', 'kitchen']::public.app_role[])
);

-- Authenticated direct writes are limited to the operational fields used by
-- the application. Financial changes and waiter settlement run via their RPCs.
create function public.guard_authorized_order_update()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  manager boolean;
  invoice_manager boolean;
  -- PostgreSQL recalculates stored generated columns after BEFORE triggers.
  allowed_fields text[] := array['customer_phone_normalized', 'status', 'preparing_at', 'ready_at', 'eta_adjustment_minutes', 'eta_adjusted_at', 'eta_adjusted_by'];
begin
  if current_user <> 'authenticated' then return new; end if;

  invoice_manager := public.is_superadmin() or public.has_restaurant_role(old.restaurant_id, array['restaurant_admin']::public.app_role[]);
  manager := invoice_manager or public.has_restaurant_role(old.restaurant_id, array['cashier']::public.app_role[]);
  if manager then
    allowed_fields := allowed_fields || array['accepted_at', 'delivered_at', 'cancelled_at', 'cancellation_reason', 'payment_status'];
  end if;
  if invoice_manager then
    allowed_fields := allowed_fields || array['invoice_issued_at', 'invoice_issued_by', 'invoice_number', 'invoice_notes'];
  end if;

  if (to_jsonb(new) - allowed_fields) is distinct from (to_jsonb(old) - allowed_fields)
    or (new.eta_adjusted_by is distinct from old.eta_adjusted_by and new.eta_adjusted_by is distinct from auth.uid())
    or (new.invoice_issued_by is distinct from old.invoice_issued_by and new.invoice_issued_by is distinct from auth.uid())
    or (new.eta_adjustment_minutes is distinct from old.eta_adjustment_minutes
      and (new.eta_adjustment_minutes not between 0 and 180 or old.status not in ('pending', 'accepted', 'preparing'))) then
    raise exception 'order-write-forbidden' using errcode = '42501';
  end if;

  if new.payment_status is distinct from old.payment_status
    and not (manager and old.payment_status = 'pending' and new.payment_status = 'cancelled' and new.status = 'cancelled') then
    raise exception 'order-write-forbidden' using errcode = '42501';
  end if;

  if new.status is distinct from old.status and not (
    (old.status = 'accepted' and new.status in ('preparing', 'ready'))
    or (old.status = 'preparing' and new.status = 'ready')
    or (manager and (
      (old.status = 'pending' and new.status = 'accepted')
      or (new.status = 'cancelled' and old.status in ('pending', 'accepted', 'preparing', 'ready') and old.payment_status <> 'paid')
      or (old.status = 'ready' and new.status = 'delivered' and old.order_type <> 'delivery')
      or (old.status = 'accepted' and new.status = 'delivered' and old.order_type = 'pos' and old.payment_status = 'paid')
    ))
  ) then
    raise exception 'invalid-order-transition' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_authorized_order_update() from public, anon, authenticated;
create trigger guard_authorized_order_update before update on public.orders
for each row execute function public.guard_authorized_order_update();

drop policy if exists "members manage delivery links" on public.order_delivery_links;
drop policy if exists "members read delivery links" on public.order_delivery_links;
create policy "dispatch staff read delivery links" on public.order_delivery_links for select to authenticated
using (
  (select public.is_superadmin()) or public.has_restaurant_role(restaurant_id, array['restaurant_admin', 'cashier']::public.app_role[])
);
revoke insert, update, delete on public.order_delivery_links from public, anon, authenticated;
grant select, insert, update, delete on public.order_delivery_links to service_role;

-- Return a call token only on creation or an exact idempotent retry.
create or replace function public.request_table_service(p_restaurant uuid,p_table uuid,p_request uuid) returns jsonb
language plpgsql security definer set search_path=public as $$
declare call table_service_calls%rowtype; waiter uuid; latest timestamptz;
begin
  if p_request is null or not exists(select 1 from tables t join restaurants r on r.id=t.restaurant_id
    join restaurant_settings s on s.restaurant_id=r.id where t.id=p_table and r.id=p_restaurant and t.is_active
    and r.status='active' and r.deleted_at is null and s.table_orders_enabled) then raise exception 'table-unavailable';end if;
  if not exists(select 1 from cash_sessions where restaurant_id=p_restaurant and status='open') then raise exception 'table-service-closed';end if;
  perform pg_advisory_xact_lock(hashtextextended('table-service:'||p_table::text,0));
  update table_service_calls set status='expired' where table_id=p_table and status='pending' and created_at<now()-interval '15 minutes';
  select * into call from table_service_calls where request_id=p_request;
  if found then
    if call.restaurant_id<>p_restaurant or call.table_id<>p_table then raise exception 'table-unavailable';end if;
    return jsonb_build_object('call',to_jsonb(call),'created',false);
  end if;
  select * into call from table_service_calls where table_id=p_table and status='pending';
  if found then raise exception 'table-call-pending';end if;
  select max(created_at) into latest from table_service_calls where table_id=p_table;
  if latest>now()-interval '2 minutes' then raise exception 'table-call-cooldown';end if;
  -- The first trusted waiter order owns this visit, even if a later waiter helps.
  select audit.actor_user_id into waiter from admin_audit_logs audit
    join orders o on o.id=audit.entity_id and o.restaurant_id=audit.restaurant_id
    join table_visits visit on visit.id=o.table_visit_id and visit.status='open'
      and visit.restaurant_id=o.restaurant_id and visit.table_id=o.table_id
    join restaurant_memberships m on m.user_id=audit.actor_user_id and m.restaurant_id=o.restaurant_id and m.is_active and m.role='waiter'
    where audit.action='waiter_order_created' and audit.restaurant_id=p_restaurant and o.table_id=p_table
    order by o.created_at,audit.created_at,audit.id limit 1;
  if waiter is null then
    select a.waiter_user_id into waiter from waiter_table_assignments a
      join restaurant_memberships m on m.user_id=a.waiter_user_id and m.restaurant_id=a.restaurant_id and m.is_active and m.role='waiter'
      where a.restaurant_id=p_restaurant and a.table_id=p_table;
  end if;
  insert into table_service_calls(restaurant_id,table_id,request_id,assigned_waiter_id)
    values(p_restaurant,p_table,p_request,waiter) returning * into call;
  return jsonb_build_object('call',to_jsonb(call),'created',true);
end $$;

revoke execute on function public.request_table_service(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.request_table_service(uuid, uuid, uuid) to service_role;
