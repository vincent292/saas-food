import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync(new URL("../supabase/migrations/20261215230000_live_checkout.sql", import.meta.url), "utf8");

async function fixture(t) {
  const db = new PGlite();
  t.after(() => db.close());
  const restaurant = randomUUID();
  const staff = randomUUID();
  const other = randomUUID();
  // The dependencies are replaced with local implementations. The Live Checkout migration runs verbatim.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema realtime; create schema cron;
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('test.uid', true), '')::uuid $$;
    create type app_role as enum ('restaurant_admin','cashier');
    create function is_superadmin() returns boolean language sql as $$ select false $$;
    create function has_restaurant_role(uuid, app_role[]) returns boolean language sql as $$
      select $1 = '${restaurant}'::uuid and auth.uid() = '${staff}'::uuid and 'cashier' = any($2) $$;
    create table support_impersonation_sessions(actor_user_id uuid, status text, expires_at timestamptz);
    create table restaurants(id uuid primary key, business_type text default 'food');
    create table restaurant_settings(restaurant_id uuid primary key, kitchen_enabled boolean);
    create table orders(
      id uuid primary key default gen_random_uuid(), restaurant_id uuid,
      order_number text unique, total numeric, status text default 'pending',
      payment_method text, payment_status text default 'pending', bank_checkout_hold boolean default true,
      tracking_token text default gen_random_uuid()::text, customer_email text
    );
    create table bank_qr_test_requests(order_id uuid, status text, application_state text, qr_image text);
    create function public.abandon_baneco_checkout(uuid,text) returns boolean language sql as $$
      select false $$;
    create function create_pos_sale_with_tender(uuid,text,text,text,text,text,text,numeric,text,text,jsonb)
    returns uuid language sql as $$
      insert into public.orders(restaurant_id,order_number,payment_method,total)
      select $1,$2,$7,coalesce(nullif(current_setting('test.total',true),'')::numeric,25)
      returning id $$;
    create table realtime.messages(extension text);
    create table realtime.emitted(payload jsonb, topic text, private boolean);
    create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
      insert into realtime.emitted values($1,$3,$4) $$;
    create function realtime.topic() returns text language sql as $$
      select current_setting('test.topic', true) $$;
    create table cron.jobs(job text);
    create function cron.schedule(text,text,text) returns bigint language sql as $$
      insert into cron.jobs values($3) returning 1::bigint $$;
  `);
  await db.exec(migration);
  await db.query("insert into restaurants(id) values ($1),($2)", [restaurant, other]);
  await db.query("insert into live_checkout_settings(restaurant_id, enabled, max_sessions) values($1,true,1)", [restaurant]);
  await db.query("select set_config('test.uid',$1,false)", [staff]);

  const start = async (token = "browser", code = "ABC123") => (await db.query(
    "select start_live_checkout($1,$2,$3,25,'Ana',$4) as session", [restaurant, token, JSON.stringify([{ quantity: 1 }]), code],
  )).rows[0].session;
  const reserve = (id, version = 1, branch = restaurant) =>
    db.query("select reserve_live_checkout_payment($1,$2,$3) as id", [branch, id, version]);
  return { db, restaurant, staff, other, start, reserve };
}

test("a draft creates no order, respects branch capacity and emits only change signals", async (t) => {
  const { db, start } = await fixture(t);
  const cart = await start();
  assert.equal(cart.status, "building");
  assert.equal((await db.query("select * from orders")).rows.length, 0);
  await assert.rejects(start(), /live-version/);
  await assert.rejects(start("another-browser", "XYZ987"), /live-capacity/);
  const signals = (await db.query("select * from realtime.emitted")).rows;
  assert.equal(signals.length, 2);
  assert.deepEqual(signals.map((signal) => signal.payload), [{ changed: true }, { changed: true }]);
  assert.equal(signals.filter((signal) => signal.private).length, 1);
});

test("QR reservation is private and idempotent, and a paid order completes only after activation", async (t) => {
  const { db, start, reserve } = await fixture(t);
  const cart = await start();
  await assert.rejects(reserve(cart.id), /live-version/);
  await db.query("update live_checkout_sessions set status='confirmed', version=2, customer_email='guest@example.com' where id=$1", [cart.id]);
  await assert.rejects(reserve(cart.id), /live-version/);
  await assert.rejects(reserve(cart.id, null), /live-version/);

  const first = await reserve(cart.id, 2);
  const retry = await reserve(cart.id, 2);
  assert.equal(first.rows[0].id, retry.rows[0].id);
  const [order] = (await db.query("select * from orders")).rows;
  assert.equal(order.status, "pending");
  assert.equal(order.bank_checkout_hold, true);
  assert.equal(order.payment_method, "qr");
  assert.equal(order.customer_email, "guest@example.com");

  const sessionStatus = async () => (await db.query("select status from live_checkout_sessions where id=$1", [cart.id])).rows[0].status;
  assert.equal(await sessionStatus(), "awaiting_payment");
  const normalCleanup = (await db.query("select job from cron.jobs where job like '%delete from%'")).rows[0].job;
  await db.exec(normalCleanup);
  assert.equal(await sessionStatus(), "awaiting_payment");
  await db.query("update orders set payment_status='paid' where id=$1", [order.id]);
  assert.equal(await sessionStatus(), "awaiting_payment");
  await db.query("update orders set bank_checkout_hold=false,status='accepted' where id=$1", [order.id]);
  assert.equal(await sessionStatus(), "completed");
});

test("a changed price rolls back the QR reservation, and authorization stays scoped to a branch", async (t) => {
  const { db, start, other, reserve } = await fixture(t);
  const cart = await start();
  await db.query("update live_checkout_sessions set status='confirmed' where id=$1", [cart.id]);
  await assert.rejects(reserve(cart.id, 1, other), /live-forbidden/);
  await db.query("select set_config('test.total','20',false)");
  await assert.rejects(reserve(cart.id), /live-price-changed/);
  assert.equal((await db.query("select * from orders")).rows.length, 0);
  await db.exec("set role anon");
  await assert.rejects(reserve(cart.id), /permission denied/);
  await assert.rejects(db.query("select * from live_checkout_sessions"), /permission denied/);
  await db.exec("reset role");
  await db.exec("set role authenticated");
  await assert.rejects(db.query("select * from live_checkout_sessions"), /permission denied/);
});

test("skipping email still allows the QR and bank changes signal without payment or guest data", async (t) => {
  const { db, start, reserve } = await fixture(t);
  const cart = await start();
  await db.query("update live_checkout_sessions set status='confirmed' where id=$1", [cart.id]);
  const orderId = (await reserve(cart.id)).rows[0].id;
  assert.equal((await db.query("select customer_email from orders where id=$1", [orderId])).rows[0].customer_email, null);
  await db.query("insert into bank_qr_test_requests values($1,'generating',null,null)", [orderId]);
  await db.exec("truncate realtime.emitted");
  await db.query("update bank_qr_test_requests set qr_image='mock image',status='pending' where order_id=$1", [orderId]);
  assert.deepEqual((await db.query("select payload from realtime.emitted")).rows.map((row) => row.payload), [{ changed: true }, { changed: true }]);
});

test("read activity cannot extend expiry and the daily cutoff follows branch time", async (t) => {
  const { db, restaurant, start, reserve } = await fixture(t);
  const cart = await start();
  await db.query("update live_checkout_settings set daily_cutoff='03:00' where restaurant_id=$1", [restaurant]);
  const result = await db.query(
    "select live_checkout_expiry(s,'2026-12-15T06:50:00Z'::timestamptz) as expires from live_checkout_settings s where restaurant_id=$1", [restaurant],
  );
  assert.equal(result.rows[0].expires.toISOString(), "2026-12-15T07:00:00.000Z");
  await db.query("update live_checkout_sessions set status='confirmed',expires_at=now()-interval '1 second' where id=$1", [cart.id]);
  await assert.rejects(reserve(cart.id), /live-version/);
  await db.exec((await db.query("select job from cron.jobs where job like '%delete from%'")).rows[0].job);
  assert.equal((await db.query("select * from live_checkout_sessions")).rows.length, 0);
});
