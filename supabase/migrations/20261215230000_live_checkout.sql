create table public.live_checkout_settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  enabled boolean not null default false,
  entry_code uuid not null default gen_random_uuid(),
  radius_m integer not null default 150 check (radius_m between 25 and 500),
  max_sessions integer not null default 50 check (max_sessions between 1 and 500),
  idle_minutes integer not null default 30 check (idle_minutes between 5 and 60),
  business_timezone text not null default 'America/La_Paz',
  daily_cutoff time not null default '00:00'
);

-- Bounded carts are stored together so a version always describes a whole cart.
create table public.live_checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  browser_hash text not null,
  broadcast_key uuid not null unique default gen_random_uuid(),
  code text not null,
  customer_name text not null default '' check (char_length(customer_name) <= 60),
  customer_email text check (char_length(customer_email) <= 254),
  status text not null default 'building' check (status in ('building','ready','reviewed','confirmed','awaiting_payment','completed','cancelled')),
  version integer not null default 1 check (version > 0),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  total numeric(12,2) not null check (total >= 0),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null,
  order_id uuid unique references public.orders(id) on delete restrict,
  check ((status in ('awaiting_payment','completed') and order_id is not null)
    or (status in ('building','ready','reviewed','confirmed') and order_id is null)
    or status = 'cancelled')
);

create unique index live_checkout_one_cart on public.live_checkout_sessions (restaurant_id, browser_hash)
  where status in ('building','ready','reviewed','confirmed','awaiting_payment');
create unique index live_checkout_branch_code on public.live_checkout_sessions (restaurant_id, code)
  where status in ('building','ready','reviewed','confirmed','awaiting_payment');
create index live_checkout_expiry on public.live_checkout_sessions (expires_at);
create index live_checkout_browser_lookup on public.live_checkout_sessions (restaurant_id, browser_hash, last_activity_at desc);

alter table public.live_checkout_settings enable row level security;
alter table public.live_checkout_sessions enable row level security;
revoke all on public.live_checkout_settings, public.live_checkout_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.live_checkout_settings, public.live_checkout_sessions to service_role;

create function public.live_checkout_staff(p_restaurant_id uuid, p_manage boolean default false)
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null
    and not exists (
      select 1 from public.support_impersonation_sessions
      where actor_user_id = auth.uid() and status = 'active' and expires_at > now()
    )
    and (
      public.is_superadmin()
      or public.has_restaurant_role(
        p_restaurant_id,
        case when p_manage then array['restaurant_admin']::public.app_role[]
        else array['restaurant_admin','cashier']::public.app_role[] end
      )
    )
$$;

create function public.live_checkout_expiry(p_settings public.live_checkout_settings, p_now timestamptz)
returns timestamptz language sql stable set search_path = ''
as $$
  select least(
    p_now + make_interval(mins => p_settings.idle_minutes),
    (local_date + p_settings.daily_cutoff
      + case when local_time >= p_settings.daily_cutoff then interval '1 day' else interval '0' end)
      at time zone p_settings.business_timezone
  )
  from (select (p_now at time zone p_settings.business_timezone)::date as local_date,
               (p_now at time zone p_settings.business_timezone)::time as local_time) local_clock
$$;

create function public.start_live_checkout(
  p_restaurant_id uuid, p_browser_hash text, p_items jsonb, p_total numeric, p_name text, p_code text
) returns jsonb
language plpgsql set search_path = ''
as $$
declare
  settings public.live_checkout_settings;
  cart public.live_checkout_sessions;
begin
  select * into settings from public.live_checkout_settings where restaurant_id = p_restaurant_id for update;
  if not coalesce(settings.enabled, false) then
    raise exception 'live-disabled';
  end if;
  delete from public.live_checkout_sessions
    where restaurant_id = p_restaurant_id and browser_hash = p_browser_hash and expires_at <= now() and status <> 'awaiting_payment';
  if exists (
    select 1 from public.live_checkout_sessions where restaurant_id = p_restaurant_id
      and browser_hash = p_browser_hash and status in ('building','ready','reviewed','confirmed','awaiting_payment')
  ) then
    raise exception 'live-version';
  end if;
  if (select count(*) from public.live_checkout_sessions where restaurant_id = p_restaurant_id
      and status in ('building','ready','reviewed','confirmed') and expires_at > now()) >= settings.max_sessions then
    raise exception 'live-capacity';
  end if;
  insert into public.live_checkout_sessions (restaurant_id, browser_hash, code, items, total, customer_name, expires_at)
    values (p_restaurant_id, p_browser_hash, p_code, p_items, p_total, p_name, public.live_checkout_expiry(settings, now()))
    returning * into cart;
  return to_jsonb(cart);
end
$$;

create function public.reserve_live_checkout_payment(
  p_restaurant_id uuid, p_session_id uuid, p_version integer
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  cart public.live_checkout_sessions;
  reservation_id uuid;
begin
  if not public.live_checkout_staff(p_restaurant_id) then
    raise exception 'live-forbidden' using errcode = '42501';
  end if;
  select * into cart from public.live_checkout_sessions
    where id = p_session_id and restaurant_id = p_restaurant_id for update;
  if cart.status in ('awaiting_payment','completed') then
    return cart.order_id;
  end if;
  if cart.id is null or cart.expires_at <= clock_timestamp() or cart.status <> 'confirmed'
      or cart.version is distinct from p_version then
    raise exception 'live-version';
  end if;
  if not exists (select 1 from public.live_checkout_settings where restaurant_id = p_restaurant_id and enabled) then
    raise exception 'live-disabled';
  end if;
  if cart.total < .01 or cart.total > 50000 then
    raise exception 'bank-order-ineligible';
  end if;
  reservation_id := public.create_pos_sale_with_tender(
    p_restaurant_id, 'POS-' || cart.id::text, cart.customer_name, null,
    'pos_counter', 'pos', 'qr', null, null, null, cart.items
  );
  if not exists (
    select 1 from public.orders where id = reservation_id and restaurant_id = p_restaurant_id
      and total = cart.total and payment_method = 'qr' and payment_status = 'pending' and bank_checkout_hold
  ) then
    raise exception 'live-price-changed';
  end if;
  update public.orders set customer_email = cart.customer_email where id = reservation_id;
  update public.live_checkout_sessions set status = 'awaiting_payment', order_id = reservation_id,
    version = version + 1, last_activity_at = now(), expires_at = 'infinity' where id = cart.id;
  return reservation_id;
end
$$;

-- The existing bank reconciler activates the order, including if both screens are closed.
-- An unresolved payment never enters the normal expiry queue.
create function public.sync_live_checkout_payment() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.payment_method = 'qr' and new.payment_status = 'paid' and not new.bank_checkout_hold
      and new.status in ('accepted','preparing','ready','delivered') then
    update public.live_checkout_sessions set status = 'completed', version = version + 1,
      last_activity_at = now(), expires_at = now() + interval '30 minutes'
      where order_id = new.id and status = 'awaiting_payment';
  elsif new.payment_status = 'cancelled' and new.status = 'cancelled' then
    update public.live_checkout_sessions set status = 'cancelled', version = version + 1,
      last_activity_at = now(), expires_at = now() + interval '1 minute'
      where order_id = new.id and status = 'awaiting_payment';
  end if;
  return null;
end
$$;

create trigger live_checkout_bank_state after update of bank_checkout_hold, payment_status, status on public.orders
  for each row when (new.payment_method = 'qr') execute function public.sync_live_checkout_payment();

create policy live_checkout_cash_signals on realtime.messages for select to authenticated using (
  extension = 'broadcast' and case
    when realtime.topic() ~ '^live-checkout-cash:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.live_checkout_staff(split_part(realtime.topic(), ':', 2)::uuid)
    else false end
);

create function public.signal_live_checkout() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare cart public.live_checkout_sessions;
begin
  cart := case when tg_op = 'DELETE' then old else new end;
  -- Guest topics have independent, unguessable keys and carry only invalidation signals.
  perform realtime.send('{"changed":true}'::jsonb, 'changed', 'live-checkout-guest:' || cart.broadcast_key, false);
  perform realtime.send('{"changed":true}'::jsonb, 'changed', 'live-checkout-cash:' || cart.restaurant_id, true);
  return null;
end
$$;
create trigger live_checkout_change after insert or update or delete on public.live_checkout_sessions
  for each row execute function public.signal_live_checkout();

create function public.signal_live_checkout_bank_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare cart public.live_checkout_sessions;
begin
  select * into cart from public.live_checkout_sessions where order_id = new.order_id and status = 'awaiting_payment';
  if found then
    perform realtime.send('{"changed":true}'::jsonb, 'changed', 'live-checkout-guest:' || cart.broadcast_key, false);
    perform realtime.send('{"changed":true}'::jsonb, 'changed', 'live-checkout-cash:' || cart.restaurant_id, true);
  end if;
  return null;
end
$$;
create trigger live_checkout_bank_qr_signal after update of status, application_state, qr_image on public.bank_qr_test_requests
  for each row when (
    new.order_id is not null and (old.status, old.application_state, old.qr_image)
      is distinct from (new.status, new.application_state, new.qr_image)
  ) execute function public.signal_live_checkout_bank_change();

revoke all on function public.live_checkout_staff(uuid,boolean),
  public.reserve_live_checkout_payment(uuid,uuid,integer),
  public.start_live_checkout(uuid,text,jsonb,numeric,text,text), public.signal_live_checkout(),
  public.sync_live_checkout_payment(), public.signal_live_checkout_bank_change(),
  public.live_checkout_expiry(public.live_checkout_settings,timestamptz) from public, anon, authenticated;
grant execute on function public.live_checkout_staff(uuid,boolean),
  public.reserve_live_checkout_payment(uuid,uuid,integer) to authenticated;
grant execute on function public.start_live_checkout(uuid,text,jsonb,numeric,text,text),
  public.live_checkout_expiry(public.live_checkout_settings,timestamptz) to service_role;

select cron.schedule('live-checkout-cleanup', '*/5 * * * *', $job$
  delete from public.live_checkout_sessions where id in (
    select id from public.live_checkout_sessions where expires_at <= now() and status <> 'awaiting_payment'
      order by expires_at limit 2000 for update skip locked
  );
$job$);

-- Release reservations that never reached the bank. The existing function locks the
-- order and refuses to abandon it if any payment request can still be reconciled.
select cron.schedule('live-checkout-unissued-qr-cleanup', '17 * * * *', $job$
  select public.abandon_baneco_checkout(o.id, o.tracking_token)
  from public.live_checkout_sessions c join public.orders o on o.id = c.order_id
  where c.status = 'awaiting_payment' and c.last_activity_at < now() - interval '1 day'
    and o.bank_checkout_hold and o.payment_status = 'pending' and o.status <> 'cancelled'
    and not exists (
      select 1 from public.bank_qr_test_requests r where r.order_id = o.id and r.status not in ('failed','cancelled')
    )
  order by c.last_activity_at limit 100;
$job$);
