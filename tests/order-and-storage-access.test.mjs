import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const migration = read("supabase/migrations/20261127195850_harden_order_storage_and_table_access.sql");

test("the migration limits order writes, QR keys and public billing fields in PostgreSQL", async () => {
  const db = new PGlite();
  const [branch, secondBranch, table, secondTable, cashier, waiter, order, secondOrder] = Array.from({ length: 8 }, () => randomUUID());
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema storage;
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('test.user_id', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      create type app_role as enum ('restaurant_admin','cashier','kitchen','waiter');
      create table storage.objects (id uuid, bucket_id text);
      alter table storage.objects enable row level security;
      create policy "authenticated deletes restaurant assets" on storage.objects for delete to authenticated using (true);
      create table restaurants(id uuid primary key, status text default 'active', deleted_at timestamptz);
      create table restaurant_memberships(restaurant_id uuid, user_id uuid, role app_role, is_active boolean default true);
      create table restaurant_settings(restaurant_id uuid, table_orders_enabled boolean);
      create table cash_sessions(restaurant_id uuid, status text);
      create table admin_audit_logs(id uuid primary key, restaurant_id uuid, entity_id uuid, actor_user_id uuid, action text, created_at timestamptz);
      create table table_visits(id uuid primary key, restaurant_id uuid, table_id uuid, status text);
      create function public.has_restaurant_role(branch_id uuid, roles app_role[]) returns boolean
        language sql stable security definer set search_path = ''
        as $$ select exists (select 1 from public.restaurant_memberships where restaurant_id = branch_id
          and user_id = auth.uid() and role = any(roles)) $$;
      create function public.is_superadmin() returns boolean language sql stable as $$ select false $$;
      create table tables(id uuid primary key, restaurant_id uuid, is_active boolean default true);
      alter table tables enable row level security;
      create policy "members read tables" on tables for select to authenticated using
        (has_restaurant_role(restaurant_id, array['restaurant_admin','cashier','waiter']::app_role[]));
      create policy "public reads active tables" on tables for select using (is_active);
      create table waiter_table_assignments(restaurant_id uuid, table_id uuid, waiter_user_id uuid);
      create table orders(id uuid primary key, restaurant_id uuid, table_id uuid, order_type text, status text, payment_status text,
        total int, table_visit_id uuid, created_at timestamptz default now(), customer_phone text, customer_phone_normalized text generated always as (replace(customer_phone, ' ', '')) stored,
        eta_adjusted_by uuid, eta_adjustment_minutes int default 0, invoice_issued_by uuid, ready_at timestamptz);
      create table order_items(id uuid primary key, order_id uuid);
      create table order_delivery_links(id uuid primary key, restaurant_id uuid);
      create table table_service_calls(id uuid primary key default gen_random_uuid(), restaurant_id uuid, table_id uuid,
        request_id uuid unique, tracking_token text default gen_random_uuid()::text, status text default 'pending', assigned_waiter_id uuid, created_at timestamptz default now());
      alter table orders enable row level security;
      alter table order_items enable row level security;
      alter table order_delivery_links enable row level security;
      grant select on tables to anon, authenticated;
      grant select, update on orders to authenticated;
      grant select on order_items to authenticated;
      grant select, insert, update, delete on order_delivery_links to authenticated;
      create function get_public_order(uuid, text) returns jsonb language sql
        as $$ select '{"status":"accepted","invoice_document_number":"private","customer_email":"private","payment_receipt_url":"private"}'::jsonb $$;
      create function get_public_order_lookup(uuid, text, text) returns jsonb language sql
        as $$ select '{}'::jsonb $$;
    `);
    await db.query("insert into restaurants (id) values ($1), ($2)", [branch, secondBranch]);
    await db.query("insert into tables (id, restaurant_id) values ($1,$2), ($3,$4)", [table, branch, secondTable, secondBranch]);
    await db.query("insert into restaurant_memberships (restaurant_id,user_id,role) values ($1,$2,'cashier'),($1,$3,'waiter')", [branch, cashier, waiter]);
    await db.query("insert into restaurant_settings values ($1,true)", [branch]);
    await db.query("insert into cash_sessions values ($1,'open')", [branch]);
    await db.query("insert into waiter_table_assignments values ($1,$2,$3)", [branch, table, waiter]);
    await db.query("insert into orders (id,restaurant_id,table_id,order_type,status,payment_status,total,customer_phone) values ($1,$2,$3,'table','accepted','pending',100,'700 00000'),($4,$5,$6,'delivery','accepted','pending',100,'700 00000')", [order, branch, table, secondOrder, secondBranch, secondTable]);

    await db.exec(migration);
    const privileges = await db.query(`select
      has_function_privilege('anon','get_public_order_lookup(uuid,text,text)','EXECUTE') as can_lookup,
      has_function_privilege('anon','get_public_order_unredacted(uuid,text)','EXECUTE') as can_read_raw,
      has_function_privilege('authenticated','request_table_service(uuid,uuid,uuid)','EXECUTE') as can_create_call_direct,
      has_table_privilege('authenticated','order_delivery_links','UPDATE') as can_edit_delivery,
      (select count(*)::int from pg_policies where schemaname='storage' and cmd='DELETE') as asset_delete_policies`);
    assert.deepEqual(privileges.rows[0], { can_lookup: false, can_read_raw: false, can_create_call_direct: false, can_edit_delivery: false, asset_delete_policies: 0 });

    const request = randomUUID();
    const requestCall = value => db.query("select request_table_service($1,$2,$3) as result", [branch, table, value]);
    const firstCall = (await requestCall(request)).rows[0].result;
    const repeatedCall = (await requestCall(request)).rows[0].result;
    assert.equal(firstCall.created, true);
    assert.equal(repeatedCall.created, false);
    assert.equal(repeatedCall.call.tracking_token, firstCall.call.tracking_token);
    await assert.rejects(requestCall(randomUUID()), /table-call-pending/);

    await db.exec("set role anon");
    assert.deepEqual((await db.query("select id from tables")).rows, []);
    const redacted = await db.query("select public.get_public_order($1, 'fixture-token') as order", [order]);
    assert.deepEqual(redacted.rows[0].order, { status: "accepted" });
    await db.exec("reset role");

    await db.query("select set_config('test.user_id',$1,false)", [cashier]);
    await db.exec("set role authenticated");
    assert.deepEqual((await db.query("select id from orders")).rows, [{ id: order }]);
    assert.deepEqual((await db.query("select table_id from table_qr_keys")).rows, []);
    assert.deepEqual((await db.query("update orders set status='ready' where id=$1 returning id", [order])).rows, [{ id: order }]);
    assert.equal((await db.query("select total from orders")).rows[0].total, 100);
    await db.exec("reset role");

    await db.query("select set_config('test.user_id',$1,false)", [waiter]);
    await db.exec("set role authenticated");
    assert.deepEqual((await db.query("select id from orders")).rows, [{ id: order }]);
    assert.deepEqual((await db.query("update orders set status='ready' where id=$1 returning id", [order])).rows, []);
  } finally {
    await db.close();
  }
});

test("a stored billing attachment is authorized by the linked owner's identity and its exact file", async () => {
  const source = ts.transpileModule(read("src/lib/services/private-file-access.service.ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const owner = randomUUID();
  const stranger = randomUUID();
  const path = `platform/owner-billing/${owner}/proofs/report.pdf`;
  const rows = { profiles: [], owner_platform_payment_cycles: [{ id: randomUUID(), owner_user_id: owner, proof_url: `/api/storage/private/${path}` }] };
  const admin = {
    from(table) {
      let matching = rows[table] ?? [];
      return {
        select() { return this; },
        eq(field, value) { matching = matching.filter(row => row[field] === value); return this; },
        limit() { return this; },
        async maybeSingle() { return { data: matching[0] ?? null }; },
      };
    },
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", source)(() => ({ getSiteUrl: () => "https://www.yopido.shop" }), mod, mod.exports);
  const { canReadPrivateFile } = mod.exports;
  assert.equal(await canReadPrivateFile(admin, owner, path, "private"), true);
  assert.equal(await canReadPrivateFile(admin, stranger, path, "private"), false);
  assert.equal(await canReadPrivateFile(admin, owner, path.replace("report.pdf", "unlinked.pdf"), "private"), false);
});
