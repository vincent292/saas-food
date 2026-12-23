import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync(new URL("../supabase/migrations/20261223122147_restaurant_deletion_workflow.sql", import.meta.url), "utf8");
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const owner = "33333333-3333-4333-8333-333333333333";
const admin = "44444444-4444-4444-8444-444444444444";
const employee = "55555555-5555-4555-8555-555555555555";

test("restaurant deletion is confirmed, isolated, cancellable, and immediately available to superadmin", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create type restaurant_status as enum ('active','inactive','suspended');
      create function permanently_delete_restaurant(uuid,text) returns void language sql as $$select null::void$$;
      create table profiles(id uuid primary key,global_role text);
      create table customer_profiles(id uuid primary key);
      create table restaurants(id uuid primary key,name text,slug text unique,status restaurant_status,owner_user_id uuid,
        logo_url text,updated_at timestamptz,deleted_at timestamptz,deleted_by uuid,deactivated_at timestamptz,deactivated_by uuid);
      create table restaurant_memberships(id uuid primary key,restaurant_id uuid references restaurants on delete cascade,user_id uuid,role text,is_active boolean);
      create table orders(id uuid primary key,restaurant_id uuid references restaurants on delete cascade,status text,payment_status text,payment_method text,
        order_number text,subtotal numeric,discount_total numeric,delivery_fee numeric,total numeric,created_at timestamptz,
        invoice_number text,invoice_issued_at timestamptz,invoice_document_type text,invoice_document_number text,invoice_name text,
        customer_phone text,group_order_session_id uuid,bank_group_session_id uuid);
      create table order_items(id uuid primary key,order_id uuid references orders on delete cascade,product_name text,quantity numeric,unit_price numeric,subtotal numeric);
      create table cash_sessions(id uuid primary key,restaurant_id uuid references restaurants on delete cascade,status text,
        opening_amount numeric,expected_amount numeric,counted_amount numeric,difference_amount numeric,opened_at timestamptz,closed_at timestamptz);
      create table cash_movements(id uuid primary key,restaurant_id uuid references restaurants on delete cascade,cash_session_id uuid,
        order_id uuid,type text,payment_method text,amount numeric,created_at timestamptz,bank_qr_request_id uuid);
      create table table_visits(restaurant_id uuid references restaurants on delete cascade,status text);
      create table live_checkout_sessions(restaurant_id uuid references restaurants on delete cascade,status text);
      create table bank_qr_connections(id uuid primary key,restaurant_id uuid references restaurants on delete restrict);
      create table bank_qr_test_requests(id uuid primary key,restaurant_id uuid references restaurants on delete restrict,receiver_restaurant_id uuid,
        connection_id uuid,status text,application_state text,operation_until timestamptz,transaction_id text,bank_transaction_id text,amount numeric,currency text,
        due_date date,verified_at timestamptz,order_id uuid);
      create table bank_collection_settings(connection_id uuid);
      create table bank_collection_receivables(restaurant_id uuid,receiver_restaurant_id uuid);
      create table bank_order_activations(request_id uuid);
      create table bank_group_bills(restaurant_id uuid,session_id uuid,paid_request_id uuid);
      create table bank_legacy_static_qr_archive(restaurant_id uuid);
      create table restaurant_platform_payment_cycles(id uuid,restaurant_id uuid,due_date date,paid_at timestamptz,proof_verified_at timestamptz);
      create table owner_platform_payment_cycles(id uuid,owner_user_id uuid,is_billable boolean,status text,due_date date,paid_at timestamptz,amount_due numeric,currency text,period_key text);
      create table order_cancellation_reviews(restaurant_id uuid,owner_review_status text);
      create table group_order_sessions(id uuid primary key,restaurant_id uuid,status text,expires_at timestamptz);
      create table group_order_items(restaurant_id uuid,session_id uuid);
      create table multisite_orders(id uuid primary key);
      create table multisite_order_children(restaurant_id uuid,multisite_order_id uuid);
      create table inventory_branch_transfers(from_restaurant_id uuid,to_restaurant_id uuid);
      create table whatsapp_customers(id uuid primary key);
      create table whatsapp_conversations(id uuid primary key,restaurant_id uuid,customer_id uuid);
      create table whatsapp_order_channels(restaurant_id uuid,conversation_id uuid);
      create table whatsapp_messages(conversation_id uuid,to_phone_number_id text);
      create table whatsapp_order_drafts(restaurant_id uuid,conversation_id uuid,customer_id uuid);
      create table restaurant_whatsapp_connections(restaurant_id uuid,phone_number_id text);
      create table table_service_calls(restaurant_id uuid);
      create table support_impersonation_sessions(restaurant_id uuid,status text,ended_at timestamptz,ended_reason text);
      create table support_tickets(restaurant_id uuid);
      create table restaurant_access_sessions(restaurant_id uuid,status text,released_at timestamptz,release_reason text);
      create table mobile_push_notification_logs(restaurant_id uuid);
      create table admin_audit_logs(restaurant_id uuid,restaurant_name_snapshot text,metadata jsonb,actor_email text,ip_address text,user_agent text);
      create table platform_incidents(affected_restaurant_id uuid);
      insert into profiles values ('${owner}','restaurant_admin'),('${admin}','superadmin'),('${employee}','waiter');
      insert into restaurants(id,name,slug,status,owner_user_id,updated_at) values
        ('${a}','Test A','test-a','active','${owner}',now()),('${b}','Test B','test-a-norte','active','${owner}',now());
      insert into restaurant_memberships values (gen_random_uuid(),'${a}','${employee}','waiter',true),
        (gen_random_uuid(),'${b}','${employee}','waiter',true);
    `);
    await db.exec(migration);
    const value = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
    await db.query("update restaurants set logo_url=$1 where id=$2", [`https://assets.test/restaurants/${a}/identity/shared.webp`, b]);
    assert.deepEqual(await value("select restaurant_deletion_shared_assets($1,$2)", [a, "test-a"]), [`https://assets.test/restaurants/${a}/identity/shared.webp`]);
    const version = await value("select updated_at::text from restaurants where id=$1", [a]);
    const schedule = (actor, slug, include, immediate) => value("select request_restaurant_deletion($1,$2,$3,$4,$5,$6)", [a, actor, slug, version, include, immediate]);
    await assert.rejects(schedule(admin, "wrong", false, true), /confirmation-mismatch/);
    await assert.rejects(schedule(employee, "test-a", false, true), /deletion-forbidden/);
    await assert.rejects(schedule(owner, "test-a", false, true), /deletion-forbidden/);
    await assert.rejects(schedule(admin, "test-a", true, true), /deletion-blocked/);
    await db.query("insert into cash_sessions(id,restaurant_id,status) values(gen_random_uuid(),$1,'open')", [a]);
    await assert.rejects(schedule(admin, "test-a", false, true), /deletion-blocked/);
    await db.query("delete from cash_sessions where restaurant_id=$1", [a]);
    const pending = await schedule(owner, "test-a", false, false);
    assert.equal(await value("select status from restaurants where id=$1", [a]), "inactive");
    await assert.rejects(db.query("insert into orders(id,restaurant_id,status) values(gen_random_uuid(),$1,'pending')", [a]), /restaurant-deletion-pending/);
    await assert.rejects(db.query("update restaurants set status='active',deleted_at=null where id=$1", [a]), /restaurant-deletion-pending/);
    await db.query("select purge_restaurant_database($1)", [pending]);
    assert.equal(await value("select count(*)::int from restaurants where id=$1", [a]), 1);
    await db.query("select cancel_restaurant_deletion($1,$2)", [a, owner]);
    assert.equal(await value("select status from restaurants where id=$1", [a]), "active");
    await db.query("insert into orders(id,restaurant_id,status,payment_status,customer_phone,total) values(gen_random_uuid(),$1,'delivered','paid','synthetic',10)", [a]);
    const immediate = await schedule(admin, "test-a", false, true);
    await db.query("select purge_restaurant_database($1)", [immediate]);
    assert.equal(await value("select status from restaurant_deletion_requests where id=$1", [immediate]), "database_deleted");
    assert.equal(await value("select count(*)::int from restaurants where id=$1", [a]), 0);
    assert.equal(await value("select count(*)::int from restaurant_memberships where restaurant_id=$1", [b]), 1);
    assert.equal(await value("select count(*)::int from profiles where id=$1", [employee]), 1);
    const record = await value("select record from restaurant_deletion_financial_records where request_id=$1 and source='orders'", [immediate]);
    assert.equal(record.total, 10);
    assert.ok(!("customer_phone" in record));
    await assert.rejects(db.query("insert into restaurants(id,slug,status) values(gen_random_uuid(),'test-a','active')"), /restaurant-deletion-pending/);
    assert.equal(await value("select has_function_privilege('authenticated','public.permanently_delete_restaurant(uuid,text)','EXECUTE')"), false);
    assert.equal(await value("select has_function_privilege('authenticated','public.purge_restaurant_database(uuid)','EXECUTE')"), false);
  } finally {
    await db.close();
  }
});

test("scheduled deletion dispatch uses a dedicated signed request and only expires reviewed records", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema vault; create schema extensions; create schema cron; create schema net;
      create table vault.secrets(id uuid primary key, name text, secret text);
      create view vault.decrypted_secrets as select name,secret as decrypted_secret from vault.secrets;
      create function vault.create_secret(p_secret text,p_name text) returns uuid language sql as
        $$insert into vault.secrets values(gen_random_uuid(),p_name,p_secret) returning id$$;
      create function vault.update_secret(p_id uuid,p_secret text) returns void language sql as
        $$update vault.secrets set secret=p_secret where id=p_id$$;
      create function extensions.hmac(text,text,text) returns bytea language sql as $$select decode(repeat('ab',32),'hex')$$;
      create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
      create table requests(url text, headers jsonb);
      create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int) returns bigint language sql as
        $$insert into requests values(url,headers) returning 1::bigint$$;
      create table restaurant_deletion_requests(status text,execute_after timestamptz,lease_until timestamptz);
      create table restaurant_deletion_financial_records(retained_until timestamptz);
      insert into restaurant_deletion_financial_records values (null),(now()-interval '1 day'),(now()+interval '1 day');
    `);
    await db.exec(readFileSync(new URL("../supabase/migrations/20261223212431_restaurant_deletion_scheduler.sql", import.meta.url), "utf8"));
    const query = sql => db.query(sql);
    await query("select dispatch_restaurant_deletion_worker()");
    assert.equal((await query("select count(*)::int as n from restaurant_deletion_financial_records")).rows[0].n, 2);
    assert.equal((await query("select count(*)::int as n from requests")).rows[0].n, 0);
    await query("select configure_restaurant_deletion_worker(repeat('x',64))");
    await query("insert into restaurant_deletion_requests values('scheduled',now()-interval '1 minute',null)");
    await query("select dispatch_restaurant_deletion_worker()");
    const { url, headers } = (await query("select * from requests")).rows[0];
    assert.equal(url, "https://www.yopido.shop/api/cron/restaurant-deletions");
    assert.match(headers["X-Deletion-Time"], /^\d+$/);
    assert.equal(headers["X-Deletion-Signature"], "ab".repeat(32));
    assert.ok(!JSON.stringify(headers).includes("x".repeat(64)));
    assert.equal((await query("select has_function_privilege('authenticated','public.configure_restaurant_deletion_worker(text)','EXECUTE') as allowed")).rows[0].allowed, false);
  } finally {
    await db.close();
  }
});
