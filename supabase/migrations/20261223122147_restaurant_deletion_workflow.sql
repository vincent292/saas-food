-- Server-mediated deletion. A request survives the restaurant and makes cleanup retryable.
revoke execute on function public.permanently_delete_restaurant(uuid,text) from public, anon, authenticated, service_role;
revoke delete on public.restaurants from public, anon, authenticated;

create table public.restaurant_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  requested_by uuid,
  owner_user_id uuid,
  include_owner boolean not null default false,
  slug text,
  name text,
  previous_status public.restaurant_status,
  previous_deleted_at timestamptz,
  previous_deleted_by uuid,
  previous_deactivated_at timestamptz,
  previous_deactivated_by uuid,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled','database_deleted','completed')),
  execute_after timestamptz not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  lease_until timestamptz,
  lease_token uuid,
  last_error text,
  attempts integer not null default 0,
  last_attempt_at timestamptz
);
create unique index restaurant_deletion_one_open on public.restaurant_deletion_requests(restaurant_id)
  where status in ('scheduled','database_deleted');
create index restaurant_deletion_due on public.restaurant_deletion_requests(execute_after)
  where status in ('scheduled','database_deleted');
alter table public.restaurant_deletion_requests enable row level security;
revoke all on public.restaurant_deletion_requests from public, anon, authenticated;
grant select, update on public.restaurant_deletion_requests to service_role;

-- Restricted fiscal ledger. Only enumerated fields are stored, with no CRM, credentials or contact data.
-- A retention deadline is assigned after the applicable accounting obligation is determined.
create table public.restaurant_deletion_financial_records (
  request_id uuid not null references public.restaurant_deletion_requests(id),
  source text not null,
  record_id uuid not null,
  record jsonb not null,
  retained_until timestamptz,
  primary key (request_id,source,record_id)
);
alter table public.restaurant_deletion_financial_records enable row level security;
revoke all on public.restaurant_deletion_financial_records from public, anon, authenticated;
grant select, update, delete on public.restaurant_deletion_financial_records to service_role;

create function public.restaurant_deletion_blockers(p_id uuid, p_owner uuid, p_include_owner boolean)
returns text[] language plpgsql stable set search_path = public, pg_catalog as $$
declare b text[] := '{}';
begin
  if exists(select 1 from orders where restaurant_id=p_id and
    (status::text not in ('delivered','cancelled') or (status::text='delivered' and payment_status::text='pending'))) then
    b:=array_append(b,'Pedidos o cobros pendientes');
  end if;
  if exists(select 1 from cash_sessions where restaurant_id=p_id and status='open') then b:=array_append(b,'Cajas abiertas'); end if;
  if exists(select 1 from table_visits where restaurant_id=p_id and status='open') then b:=array_append(b,'Mesas abiertas'); end if;
  if exists(select 1 from live_checkout_sessions where restaurant_id=p_id and status='awaiting_payment') then b:=array_append(b,'Checkout pendiente de pago'); end if;
  if exists(select 1 from bank_qr_test_requests where (restaurant_id=p_id or receiver_restaurant_id=p_id)
     and (status not in ('paid','cancelled','failed') or (status='paid' and application_state in ('pending','waiting_cash','review')) or operation_until>now())) then
    b:=array_append(b,'QR bancarios pendientes de conciliación');
  end if;
  if exists(select 1 from bank_collection_settings s join bank_qr_connections c on c.id=s.connection_id where c.restaurant_id=p_id)
     or exists(select 1 from bank_qr_test_requests q join bank_qr_connections c on c.id=q.connection_id where c.restaurant_id=p_id and q.restaurant_id<>p_id)
     or exists(select 1 from bank_collection_receivables where (restaurant_id=p_id or receiver_restaurant_id=p_id) and restaurant_id<>receiver_restaurant_id)
     or exists(select 1 from bank_qr_test_requests where receiver_restaurant_id=p_id and restaurant_id<>p_id) then
    b:=array_append(b,'Cuenta bancaria o liquidación compartida con otro comercio');
  end if;
  if exists(select 1 from order_cancellation_reviews where restaurant_id=p_id and owner_review_status='pending') then
    b:=array_append(b,'Cancelaciones pendientes de revisión');
  end if;
  if exists(select 1 from group_order_sessions where restaurant_id=p_id and status in ('open','locked','submitting') and expires_at>now()) then b:=array_append(b,'Pedidos grupales abiertos'); end if;
  if exists(select 1 from group_order_items i join group_order_sessions s on s.id=i.session_id where (i.restaurant_id=p_id or s.restaurant_id=p_id) and i.restaurant_id<>s.restaurant_id)
     or exists(select 1 from bank_group_bills i join group_order_sessions s on s.id=i.session_id where (i.restaurant_id=p_id or s.restaurant_id=p_id) and i.restaurant_id<>s.restaurant_id)
     or exists(select 1 from multisite_order_children a join multisite_order_children c using(multisite_order_id) where a.restaurant_id=p_id and c.restaurant_id<>p_id)
     or exists(select 1 from orders o join group_order_sessions s on s.id in (o.group_order_session_id,o.bank_group_session_id) where (o.restaurant_id=p_id or s.restaurant_id=p_id) and o.restaurant_id<>s.restaurant_id) then
    b:=array_append(b,'Historial de pedidos compartido con otro restaurante');
  end if;
  if exists(select 1 from inventory_branch_transfers where (from_restaurant_id=p_id or to_restaurant_id=p_id) and from_restaurant_id<>to_restaurant_id) then
    b:=array_append(b,'Transferencias de inventario compartidas');
  end if;
  if exists(select 1 from whatsapp_order_channels ch join whatsapp_conversations c on c.id=ch.conversation_id where (ch.restaurant_id=p_id or c.restaurant_id=p_id) and ch.restaurant_id is distinct from c.restaurant_id) then
    b:=array_append(b,'Conversaciones de WhatsApp vinculadas a otros pedidos');
  end if;
  if p_include_owner then
    if p_owner is null or exists(select 1 from profiles where id=p_owner and global_role='superadmin')
      or exists(select 1 from restaurants where owner_user_id=p_owner and id<>p_id)
      or exists(select 1 from restaurant_memberships where user_id=p_owner and restaurant_id<>p_id)
      or exists(select 1 from customer_profiles where id=p_owner) then
      b:=array_append(b,'La cuenta del titular está vinculada a otros negocios o está protegida');
    end if;
    if exists(select 1 from owner_platform_payment_cycles where owner_user_id=p_owner and is_billable and status not in ('paid','cancelled')) then
      b:=array_append(b,'Facturación de plataforma pendiente');
    end if;
  end if;
  return b;
end $$;

create function public.restaurant_deletion_preview(p_id uuid,p_actor uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_catalog as $$
declare r restaurants%rowtype; q restaurant_deletion_requests%rowtype; super boolean;
begin
  select * into r from restaurants where id=p_id;
  select * into q from restaurant_deletion_requests where restaurant_id=p_id order by created_at desc limit 1;
  select exists(select 1 from profiles where id=p_actor and global_role='superadmin') into super;
  if not super and (p_actor is null or coalesce(r.owner_user_id,q.owner_user_id) is distinct from p_actor) then raise exception 'deletion-forbidden'; end if;
  if r.id is null and q.id is null then raise exception 'restaurant-not-found'; end if;
  return jsonb_build_object('id',p_id,'name',coalesce(r.name,q.name),'slug',coalesce(r.slug,q.slug),'superadmin',super,
    'ownerAvailable',r.owner_user_id is not null,
    'members',(select count(*) from restaurant_memberships where restaurant_id=p_id),
    'orders',(select count(*) from orders where restaurant_id=p_id),
    'otherRestaurants',(select count(*) from restaurants where owner_user_id=r.owner_user_id and id<>p_id),
    'blockers',case when r.id is not null then restaurant_deletion_blockers(p_id,r.owner_user_id,false) else '{}'::text[] end,
    'ownerBlockers',case when r.id is not null then restaurant_deletion_blockers(p_id,r.owner_user_id,true) else '{}'::text[] end,
    'version',r.updated_at,'request',case when q.id is not null then jsonb_build_object('id',q.id,'status',q.status,'executeAfter',q.execute_after,'includeOwner',q.include_owner,'error',q.last_error,'completedAt',q.completed_at) end);
end $$;

create function public.request_restaurant_deletion(p_id uuid,p_actor uuid,p_slug text,p_version timestamptz,p_include_owner boolean,p_immediate boolean)
returns uuid language plpgsql security definer set search_path=public,pg_catalog as $$
declare r restaurants%rowtype; super boolean; q uuid; b text[];
begin
  select * into r from restaurants where id=p_id for update;
  if not found then raise exception 'restaurant-not-found'; end if;
  select exists(select 1 from profiles where id=p_actor and global_role='superadmin') into super;
  if p_actor is null or (not super and r.owner_user_id is distinct from p_actor) or (p_immediate and not super) then raise exception 'deletion-forbidden'; end if;
  if p_slug is distinct from r.slug or p_version is distinct from r.updated_at then raise exception 'confirmation-mismatch'; end if;
  if p_include_owner and (r.owner_user_id=p_actor and super) then raise exception 'deletion-forbidden'; end if;
  if exists(select 1 from restaurants where id<>p_id and (slug=p_id::text or id::text=r.slug)) then raise exception 'shared-storage-path'; end if;
  b:=restaurant_deletion_blockers(p_id,r.owner_user_id,p_include_owner);
  if cardinality(b)>0 then raise exception 'deletion-blocked'; end if;
  select id into q from restaurant_deletion_requests where restaurant_id=p_id and status='scheduled' for update;
  if found then
    if not super or not p_immediate or not exists(select 1 from restaurant_deletion_requests where id=q and include_owner=p_include_owner) then
      raise exception 'deletion-already-scheduled';
    end if;
    update restaurant_deletion_requests set execute_after=now(),last_error=null where id=q;
    return q;
  end if;
  insert into restaurant_deletion_requests(restaurant_id,requested_by,owner_user_id,include_owner,slug,name,previous_status,previous_deleted_at,previous_deleted_by,previous_deactivated_at,previous_deactivated_by,execute_after)
    values(p_id,p_actor,r.owner_user_id,p_include_owner,r.slug,r.name,r.status,r.deleted_at,r.deleted_by,r.deactivated_at,r.deactivated_by,case when p_immediate then now() else now()+interval '7 days' end)
    returning id into q;
  update restaurants set status='inactive',deleted_at=coalesce(deleted_at,now()),deleted_by=p_actor,deactivated_at=coalesce(deactivated_at,now()),deactivated_by=p_actor where id=p_id;
  update restaurant_access_sessions set status='released',released_at=now(),release_reason='Cierre solicitado' where restaurant_id=p_id and status='active';
  update support_impersonation_sessions set status='ended',ended_at=now(),ended_reason='Cierre solicitado' where restaurant_id=p_id and status='active';
  return q;
end $$;

create function public.cancel_restaurant_deletion(p_id uuid,p_actor uuid)
returns void language plpgsql security definer set search_path=public,pg_catalog as $$
declare q restaurant_deletion_requests%rowtype;
begin
  perform 1 from restaurants where id=p_id for update;
  select * into q from restaurant_deletion_requests where restaurant_id=p_id and status='scheduled' for update;
  if not found or (p_actor is distinct from q.owner_user_id and not exists(select 1 from profiles where id=p_actor and global_role='superadmin')) then raise exception 'deletion-forbidden'; end if;
  update restaurant_deletion_requests set status='cancelled',name=null,slug=null,owner_user_id=null,requested_by=null,last_error=null,previous_status=null,previous_deleted_at=null,previous_deleted_by=null,previous_deactivated_at=null,previous_deactivated_by=null where id=q.id;
  update restaurants set status=q.previous_status,deleted_at=q.previous_deleted_at,deleted_by=q.previous_deleted_by,
    deactivated_at=q.previous_deactivated_at,deactivated_by=q.previous_deactivated_by where id=p_id;
end $$;

-- Reserve names until all external objects have been removed. Prevent restore during a pending deletion.
create function public.guard_restaurant_deletion_state() returns trigger language plpgsql security definer set search_path=public,pg_catalog as $$
begin
  if tg_op='INSERT' and exists(select 1 from restaurant_deletion_requests q where q.restaurant_id=new.id and q.status in ('database_deleted','completed')) then
    raise exception 'restaurant-deletion-pending';
  end if;
  if exists(select 1 from restaurant_deletion_requests q where q.status in ('scheduled','database_deleted')
    and q.include_owner and q.owner_user_id=new.owner_user_id and q.restaurant_id<>new.id) then
    raise exception 'owner-deletion-pending';
  end if;
  if exists(select 1 from restaurant_deletion_requests q where q.status in ('scheduled','database_deleted')
    and ((q.restaurant_id=new.id and (new.status<>'inactive' or new.deleted_at is null or new.slug is distinct from q.slug or new.owner_user_id is distinct from q.owner_user_id))
      or (q.restaurant_id<>new.id and (q.slug=new.slug or q.restaurant_id::text=new.slug or q.slug=new.id::text)))) then
    raise exception 'restaurant-deletion-pending';
  end if;
  return new;
end $$;
create trigger guard_restaurant_deletion_state before insert or update on public.restaurants for each row execute function public.guard_restaurant_deletion_state();

-- Serialize new operational writes with scheduling. Existing settlements may still update records.
create function public.guard_restaurant_deletion_insert() returns trigger language plpgsql security definer set search_path=public,pg_catalog as $$
declare rid uuid;
begin
  rid:=(to_jsonb(new)->>tg_argv[0])::uuid;
  if tg_table_name='restaurant_memberships' then
    if exists(select 1 from restaurant_deletion_requests q where q.status in ('scheduled','database_deleted') and q.include_owner
      and q.owner_user_id=(to_jsonb(new)->>'user_id')::uuid and q.restaurant_id is distinct from rid) then
      raise exception 'owner-deletion-pending';
    end if;
  end if;
  if rid is null then return new; end if;
  perform 1 from restaurants where id=rid for key share;
  if tg_op='UPDATE' and (to_jsonb(old)->>tg_argv[0]) is not distinct from (to_jsonb(new)->>tg_argv[0]) then return new; end if;
  if exists(select 1 from restaurant_deletion_requests where restaurant_id=rid and status in ('scheduled','database_deleted','completed')) then
    raise exception 'restaurant-deletion-pending';
  end if;
  return new;
end $$;
do $$ declare t record; begin
  for t in select distinct c.conrelid::regclass as relation,a.attname as column_name
    from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1]
    where c.contype='f' and c.confrelid='public.restaurants'::regclass
      and c.conrelid::regclass::text not in ('admin_audit_logs','platform_incidents','mobile_push_notification_logs','bank_collection_receivables')
  loop
    if t.relation::text in ('orders','cash_sessions','table_visits','bank_qr_test_requests','bank_group_bills','group_order_sessions','group_order_items','live_checkout_sessions','restaurant_memberships','bank_qr_connections','multisite_order_children','order_cancellation_reviews','whatsapp_conversations','whatsapp_order_drafts') then
      execute format('create trigger %I before insert or update on %s for each row execute function public.guard_restaurant_deletion_insert(%L)',
        'guard_deletion_'||t.column_name,t.relation,t.column_name);
    else
      execute format('create trigger %I before insert or update of %I on %s for each row execute function public.guard_restaurant_deletion_insert(%L)',
        'guard_deletion_'||t.column_name,t.column_name,t.relation,t.column_name);
    end if;
  end loop;
end $$;

create function public.purge_restaurant_database(p_request uuid)
returns void language plpgsql security definer set search_path=public,pg_catalog as $$
declare q restaurant_deletion_requests%rowtype; rid uuid; b text[]; customer_ids uuid[];
begin
  select restaurant_id into rid from restaurant_deletion_requests where id=p_request;
  perform 1 from restaurants where id=rid for update;
  select * into q from restaurant_deletion_requests where id=p_request for update;
  if not found or q.status<>'scheduled' or q.execute_after>now() then return; end if;
  b:=restaurant_deletion_blockers(rid,q.owner_user_id,q.include_owner);
  if cardinality(b)>0 then update restaurant_deletion_requests set last_error=array_to_string(b,' · ') where id=q.id; return; end if;
  -- Retain only accounting fields, independent of active tenant and user accounts.
  insert into restaurant_deletion_financial_records(request_id,source,record_id,record)
  select q.id,'orders',id,jsonb_build_object('order_number',order_number,'status',status,'payment_status',payment_status,'payment_method',payment_method,'subtotal',subtotal,'discount_total',discount_total,'delivery_fee',delivery_fee,'total',total,'created_at',created_at,'invoice_number',invoice_number,'invoice_issued_at',invoice_issued_at,'invoice_document_type',invoice_document_type,'invoice_document_number',invoice_document_number,'invoice_name',invoice_name)
    from orders where restaurant_id=rid and (payment_status::text in ('paid','refunded') or invoice_issued_at is not null)
  union all select q.id,'order_items',i.id,jsonb_build_object('order_id',i.order_id,'product_name',i.product_name,'quantity',i.quantity,'unit_price',i.unit_price,'subtotal',i.subtotal)
    from order_items i join orders o on o.id=i.order_id where o.restaurant_id=rid and (o.payment_status::text in ('paid','refunded') or o.invoice_issued_at is not null)
  union all select q.id,'cash_sessions',id,jsonb_build_object('opening_amount',opening_amount,'expected_amount',expected_amount,'counted_amount',counted_amount,'difference_amount',difference_amount,'opened_at',opened_at,'closed_at',closed_at) from cash_sessions where restaurant_id=rid
  union all select q.id,'cash_movements',id,jsonb_build_object('cash_session_id',cash_session_id,'order_id',order_id,'type',type,'payment_method',payment_method,'amount',amount,'created_at',created_at,'bank_qr_request_id',bank_qr_request_id) from cash_movements where restaurant_id=rid
  union all select q.id,'bank_qr_test_requests',id,jsonb_build_object('transaction_id',transaction_id,'bank_transaction_id',bank_transaction_id,'amount',amount,'currency',currency,'status',status,'due_date',due_date,'verified_at',verified_at,'order_id',order_id) from bank_qr_test_requests where restaurant_id=rid and status='paid'
  union all select q.id,'restaurant_platform_payment_cycles',id,jsonb_build_object('due_date',due_date,'paid_at',paid_at,'proof_verified_at',proof_verified_at) from restaurant_platform_payment_cycles where restaurant_id=rid and paid_at is not null
  on conflict do nothing;
  if q.include_owner then
    insert into restaurant_deletion_financial_records(request_id,source,record_id,record)
      select q.id,'owner_platform_payment_cycles',id,jsonb_build_object('due_date',due_date,'paid_at',paid_at,'amount_due',amount_due,'currency',currency,'period_key',period_key)
      from owner_platform_payment_cycles where owner_user_id=q.owner_user_id and status='paid' on conflict do nothing;
  end if;
  delete from live_checkout_sessions where restaurant_id=rid;
  delete from cash_movements where restaurant_id=rid;
  delete from bank_collection_receivables where restaurant_id=rid and receiver_restaurant_id=rid;
  delete from bank_order_activations where request_id in (select id from bank_qr_test_requests where restaurant_id=rid);
  update bank_group_bills set paid_request_id=null where restaurant_id=rid;
  delete from bank_qr_test_requests where restaurant_id=rid;
  delete from bank_group_bills where restaurant_id=rid;
  delete from bank_qr_connections where restaurant_id=rid;
  delete from bank_legacy_static_qr_archive where restaurant_id=rid;
  delete from table_service_calls where restaurant_id=rid;
  delete from support_impersonation_sessions where restaurant_id=rid;
  delete from support_tickets where restaurant_id=rid;
  delete from multisite_orders where id in(select multisite_order_id from multisite_order_children where restaurant_id=rid);
  select array_agg(distinct customer_id) into customer_ids from whatsapp_conversations where restaurant_id=rid;
  delete from whatsapp_order_channels where restaurant_id=rid;
  delete from whatsapp_messages where conversation_id in(select id from whatsapp_conversations where restaurant_id=rid)
    or to_phone_number_id in(select phone_number_id from restaurant_whatsapp_connections where restaurant_id=rid);
  delete from whatsapp_order_drafts where conversation_id in(select id from whatsapp_conversations where restaurant_id=rid);
  delete from whatsapp_order_drafts where restaurant_id=rid;
  delete from whatsapp_conversations where restaurant_id=rid;
  delete from whatsapp_customers c where c.id=any(customer_ids)
    and not exists(select 1 from whatsapp_conversations where customer_id=c.id)
    and not exists(select 1 from whatsapp_order_drafts where customer_id=c.id);
  delete from mobile_push_notification_logs where restaurant_id=rid;
  update admin_audit_logs set restaurant_id=null,restaurant_name_snapshot=null,metadata='{}',actor_email=null,ip_address=null,user_agent=null where restaurant_id=rid;
  delete from platform_incidents where affected_restaurant_id=rid;
  delete from orders where restaurant_id=rid;
  delete from group_order_sessions where restaurant_id=rid;
  delete from restaurants where id=rid;
  update restaurant_deletion_requests set status='database_deleted',last_error=null where id=q.id;
end $$;

-- No caller can bypass the server's reauthentication and authorization.
revoke all on function public.restaurant_deletion_blockers(uuid,uuid,boolean), public.restaurant_deletion_preview(uuid,uuid),
  public.request_restaurant_deletion(uuid,uuid,text,timestamptz,boolean,boolean), public.cancel_restaurant_deletion(uuid,uuid),
  public.purge_restaurant_database(uuid),public.guard_restaurant_deletion_state(),public.guard_restaurant_deletion_insert() from public,anon,authenticated;
grant execute on function public.restaurant_deletion_preview(uuid,uuid),public.request_restaurant_deletion(uuid,uuid,text,timestamptz,boolean,boolean),
  public.cancel_restaurant_deletion(uuid,uuid),public.purge_restaurant_database(uuid) to service_role;

-- Branch cloning intentionally copies image URLs. Discover still-referenced assets in
-- other tenants before deleting a folder, including older slug-based paths.
create function public.restaurant_deletion_shared_assets(p_id uuid,p_slug text)
returns text[] language plpgsql security definer set search_path=public,pg_catalog as $$
declare t record; urls text[] := '{}'; found_urls text[];
begin
  for t in
    select c.oid::regclass as relation,a.attname as url_column,
      case when c.relname='restaurants' then 'id' else 'restaurant_id' end as tenant_column
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
      join pg_attribute a on a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
    where n.nspname='public' and c.relkind='r' and a.atttypid in ('text'::regtype,'varchar'::regtype)
      and a.attname like '%\_url' escape '\'
      and (c.relname='restaurants' or exists(select 1 from pg_attribute ra where ra.attrelid=c.oid and ra.attname='restaurant_id' and not ra.attisdropped and ra.atttypid='uuid'::regtype))
  loop
    execute format('select array_agg(distinct %I) from %s where %I is distinct from $1 and (strpos(%I,$2)>0 or strpos(%I,$3)>0)',
      t.url_column,t.relation,t.tenant_column,t.url_column,t.url_column)
      into found_urls using p_id,'restaurants/'||p_id::text||'/','restaurants/'||p_slug||'/';
    urls:=urls||coalesce(found_urls,'{}'::text[]);
  end loop;
  return urls;
end $$;
revoke all on function public.restaurant_deletion_shared_assets(uuid,text) from public,anon,authenticated;
grant execute on function public.restaurant_deletion_shared_assets(uuid,text) to service_role;
