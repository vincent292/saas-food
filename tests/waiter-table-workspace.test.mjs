import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const owner = randomUUID(), waiter = randomUUID(), otherWaiter = randomUUID(), restaurant = randomUUID(), otherRestaurant = randomUUID(), table = randomUUID();
async function fixture() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create type app_role as enum ('superadmin','restaurant_admin','cashier','waiter');
    create type payment_method_type as enum ('cash','qr','bank_transfer','card','other');
    create type order_status as enum ('pending','accepted','preparing','ready','delivered','cancelled');
    create table profiles(id uuid primary key); insert into profiles values('${owner}'),('${waiter}'),('${otherWaiter}');
    create table restaurants(id uuid primary key,status text default 'active',deleted_at timestamptz); insert into restaurants(id) values('${restaurant}'),('${otherRestaurant}');
    create table restaurant_memberships(restaurant_id uuid,user_id uuid,role app_role,is_active boolean default true);
    insert into restaurant_memberships values('${restaurant}','${owner}','restaurant_admin',true),('${restaurant}','${waiter}','waiter',true),('${restaurant}','${otherWaiter}','waiter',true);
    create function has_restaurant_role(r uuid,roles app_role[]) returns boolean language sql stable security definer as $$select exists(select 1 from restaurant_memberships where restaurant_id=r and user_id=auth.uid() and role=any(roles) and is_active)$$;
    create function is_superadmin() returns boolean language sql stable as $$select false$$;
    create table tables(id uuid primary key,restaurant_id uuid,name text,is_active boolean default true,status text default 'occupied'); insert into tables(id,restaurant_id,name) values('${table}','${restaurant}','Mesa 1');
    create table table_visits(id uuid primary key,restaurant_id uuid,table_id uuid,status text default 'open',opened_at timestamptz default now(),closed_at timestamptz,closed_by uuid);
    create table waiter_table_assignments(restaurant_id uuid,table_id uuid,waiter_user_id uuid);
    create table module_settings(restaurant_id uuid,module_key text,is_enabled boolean);
    create table admin_audit_logs(id uuid default gen_random_uuid(),actor_user_id uuid,restaurant_id uuid,action text,created_at timestamptz default now());
    insert into admin_audit_logs(actor_user_id,restaurant_id,action) values('${waiter}','${restaurant}','waiter_shift_opened'),('${otherWaiter}','${restaurant}','waiter_shift_opened');
    create table support_impersonation_sessions(actor_user_id uuid,status text,expires_at timestamptz);
    create table cash_sessions(id uuid default gen_random_uuid(),restaurant_id uuid,status text,opened_at timestamptz default now());
    insert into cash_sessions(restaurant_id,status) values('${restaurant}','open');
    create table orders(id uuid primary key,restaurant_id uuid,table_id uuid,table_visit_id uuid,order_number text,order_type text,status order_status,payment_status text,payment_method payment_method_type,total numeric,
      payment_receipt_url text,payment_receipt_reference text,payment_receipt_uploaded_at timestamptz,payment_verified_at timestamptz,accepted_at timestamptz,ready_at timestamptz,delivered_at timestamptz,cancellation_reason text,
      created_at timestamptz default now(),bank_checkout_hold boolean default false,bank_schedule_hold boolean default false);
    create table cash_movements(id uuid default gen_random_uuid(),restaurant_id uuid,cash_session_id uuid,order_id uuid,type text,payment_method payment_method_type,amount numeric,description text,created_by uuid,created_at timestamptz default now());
    create table cash_payment_tenders(restaurant_id uuid,cash_session_id uuid,table_id uuid,payment_method payment_method_type,amount_due numeric,amount_received numeric,change_given numeric,created_by uuid);
    create function apply_order_inventory_usage(uuid) returns void language sql as $$select$$;
    create function write_admin_audit(p_action text,p_entity_type text,p_entity_id uuid,p_restaurant_id uuid,p_metadata jsonb default '{}') returns void language sql as $$select$$;
    grant usage on schema auth to authenticated;`);
  const previous = read('supabase/migrations/0144_table_accounts_and_first_waiter.sql');
  for (const name of ['charge_order_with_cash_movement','settle_table_with_cash_movements','settle_table_with_tender','close_table_account']) {
    const source = previous.match(new RegExp(`create (?:or replace )?function (?:public\\.)?${name}\\([\\s\\S]*?\\$\\$;`))?.[0];
    assert.ok(source, name); await db.exec(source);
  }
  await db.exec(read('supabase/migrations/20261116030216_waiter_tables_and_collection_permissions.sql'));
  await db.query("select set_config('test.uid',$1,false)",[waiter]);
  return { db, uid: id => db.query("select set_config('test.uid',$1,false)",[id]),
    async visit(paid=false, method='cash') {
      const visit=randomUUID(), order=randomUUID();
      await db.query('insert into table_visits(id,restaurant_id,table_id) values($1,$2,$3)',[visit,restaurant,table]);
      await db.query("insert into orders(id,restaurant_id,table_id,table_visit_id,order_number,order_type,status,payment_status,payment_method,total) values($1,$2,$3,$4,'M-QA','table','delivered',$5,$6,30)",[order,restaurant,table,visit,paid?'paid':'pending',method]);
      return { visit, order };
    },
  };
}
test('scans bind to a new visit, survive serving and payment, and disappear only when that account closes', async () => {
  const f=await fixture(); try {
    await f.db.query('select scan_staff_table($1,$2)',[restaurant,table]);
    assert.equal((await f.db.query('select visit_id from waiter_table_scans')).rows[0].visit_id,null);
    const {visit,order}=await f.visit();
    assert.equal((await f.db.query('select visit_id from waiter_table_scans')).rows[0].visit_id,visit);
    await f.db.query("update orders set payment_status='paid' where id=$1",[order]);
    assert.equal((await f.db.query('select count(*)::int n from waiter_table_scans')).rows[0].n,1);
    await f.uid(owner);
    await f.db.query("select * from close_table_account($1,$2,$3,'qr',null)",[restaurant,table,visit]);
    assert.equal((await f.db.query('select count(*)::int n from waiter_table_scans')).rows[0].n,0);
    assert.equal((await f.db.query('select count(*)::int n from cash_movements')).rows[0].n,0);
    const next=await f.visit();
    assert.notEqual(next.visit,visit);
    assert.equal((await f.db.query('select count(*)::int n from waiter_table_scans')).rows[0].n,0);
  } finally {await f.db.close();}
});
test('waiter defaults deny collection; owner grant permits only table collection and revocation is immediate', async () => {
  const f=await fixture(); try {
    const {visit}=await f.visit();
    await assert.rejects(f.db.query("select * from close_table_account($1,$2,$3,'cash',30)",[restaurant,table,visit]),/cash access denied/);
    await f.db.query("insert into module_settings values($1,'waiter_cash_collection',true)",[restaurant]);
    await assert.rejects(f.db.query("select charge_order_with_cash_movement($1,(select id from orders limit 1),'qr',null,null)",[restaurant]),/cash access denied/);
    await f.db.query("select * from close_table_account($1,$2,$3,'cash',30)",[restaurant,table,visit]);
    assert.equal((await f.db.query('select amount from cash_movements')).rows[0].amount,'30');
    assert.equal((await f.db.query('select created_by from cash_movements')).rows[0].created_by,waiter);
    const next=await f.visit();
    await f.db.exec('update module_settings set is_enabled=false');
    await assert.rejects(f.db.query("select * from close_table_account($1,$2,$3,'cash',30)",[restaurant,table,next.visit]),/cash access denied/);
  } finally {await f.db.close();}
});
test('scanning enforces membership, active shift, branch and table assignment, with own-only RLS', async () => {
  const f=await fixture(); try {
    await assert.rejects(f.db.query('select scan_staff_table($1,$2)',[otherRestaurant,table]),/table-scan-forbidden/);
    await f.db.query('insert into waiter_table_assignments values($1,$2,$3)',[restaurant,table,otherWaiter]);
    await assert.rejects(f.db.query('select scan_staff_table($1,$2)',[restaurant,table]),/table-scan-forbidden/);
    await f.uid(otherWaiter); await f.db.query('select scan_staff_table($1,$2)',[restaurant,table]);
    await f.uid(waiter); await f.db.exec('set role authenticated');
    assert.equal((await f.db.query('select count(*)::int n from waiter_table_scans')).rows[0].n,0);
    await assert.rejects(f.db.query('insert into waiter_table_scans(restaurant_id,waiter_user_id,table_id) values($1,$2,$3)',[restaurant,waiter,table]),/permission denied/);
    await f.db.exec('reset role');
    await f.db.exec('delete from waiter_table_assignments');
    await f.db.query("insert into admin_audit_logs(actor_user_id,restaurant_id,action,created_at) values($1,$2,'waiter_shift_closed',now()+interval '1 minute')",[waiter,restaurant]);
    await assert.rejects(f.db.query('select scan_staff_table($1,$2)',[restaurant,table]),/table-scan-forbidden/);
  } finally {await f.db.close();}
});

test('direct waiter payment edits cannot bypass collection RPCs even after delegation', async () => {
  const f=await fixture();try{
    const {visit,order}=await f.visit();
    await f.db.query("insert into module_settings values($1,'waiter_cash_collection',true)",[restaurant]);
    await f.db.exec('grant select,update on orders to authenticated;grant execute on function close_table_account(uuid,uuid,uuid,payment_method_type,numeric) to authenticated;set role authenticated');
    await assert.rejects(f.db.query("update orders set payment_status='paid' where id=$1",[order]),/cash access denied/);
    await f.db.query("select * from close_table_account($1,$2,$3,'cash',30)",[restaurant,table,visit]);
    await f.db.exec('reset role');
    assert.equal((await f.db.query('select count(*)::int n from cash_movements')).rows[0].n,1);
  }finally{await f.db.close();}
});
