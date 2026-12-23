import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const chat = "33333333-3333-4333-8333-333333333333";
const otherChat = "44444444-4444-4444-8444-444444444444";
const migration = readFileSync(new URL("../supabase/migrations/20261223090000_whatsapp_crm_realtime.sql", import.meta.url), "utf8");

test("CRM migration sends opaque signals after linking, scopes reads to staff and preserves writes on realtime failure", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema realtime;
      create table realtime.messages (topic text, extension text, event text, payload jsonb, private boolean);
      alter table realtime.messages enable row level security;
      grant usage on schema realtime to authenticated, anon;
      grant select on realtime.messages to authenticated, anon;
      create function realtime.topic() returns text language sql stable as
        $$ select current_setting('test.topic', true) $$;
      create function realtime.send(p_payload jsonb, p_event text, p_topic text, p_private boolean)
      returns void language plpgsql as $$
      begin
        if current_setting('test.fail_send', true) = 'yes' then raise exception 'simulated failure'; end if;
        insert into realtime.messages values (p_topic, 'broadcast', p_event, p_payload, p_private);
      end $$;
      -- Mock the existing authorization predicate, using a selected active staff restaurant.
      create function public.live_checkout_staff(p_restaurant uuid) returns boolean language sql stable as
        $$ select p_restaurant::text = current_setting('test.staff_restaurant', true) $$;
      create table public.whatsapp_conversations (id uuid primary key, restaurant_id uuid, state text, last_message_id text, last_intent text);
      create table public.whatsapp_messages (id uuid primary key default gen_random_uuid(), conversation_id uuid, received_at timestamptz default now(), payload jsonb);
      create table public.whatsapp_order_drafts (id uuid primary key default gen_random_uuid(), conversation_id uuid);
      create table public.orders (id uuid primary key default gen_random_uuid(), restaurant_id uuid, status text, payment_status text, bank_payment_required boolean, customer_phone text, total numeric);
      grant select on public.whatsapp_conversations, public.whatsapp_messages to service_role;
    `);
    await db.exec(migration);
    await db.exec(`
      insert into public.whatsapp_conversations(id,restaurant_id) values ('${chat}','${a}'), ('${otherChat}','${b}');
      truncate realtime.messages;
      insert into public.whatsapp_messages(payload) values ('{"direction":"inbound","referral":{"source_id":"campaign"}}');
    `);
    assert.equal((await db.query("select * from realtime.messages")).rows.length, 0);
    await db.exec(`update public.whatsapp_messages set conversation_id = '${chat}'`);
    let signals = (await db.query("select topic,payload,private from realtime.messages")).rows;
    assert.deepEqual(signals, [{ topic: "whatsapp-crm:" + a, payload: { changed: true }, private: true }]);
    await db.exec(`insert into public.whatsapp_messages(conversation_id,payload) values ('${otherChat}','{"direction":"outbound"}')`);
    for (const [member, requested, expected] of [[a,a,1],[a,b,0],[b,b,1],["",a,0]]) {
      await db.exec(`set role authenticated; select set_config('test.staff_restaurant','${member}',false); select set_config('test.topic','whatsapp-crm:${requested}',false)`);
      assert.equal((await db.query("select * from realtime.messages where topic = realtime.topic()")).rows.length, expected);
      await db.exec("reset role");
    }
    await db.exec("set role anon");
    assert.equal((await db.query("select * from realtime.messages")).rows.length, 0);
    await db.exec("reset role");
    await db.exec(`
      set role service_role;
    `);
    const attribution = await db.query(`select * from public.whatsapp_crm_month_acquisition('${a}', array['${chat}'::uuid,'${otherChat}'::uuid], now() - interval '1 day')`);
    assert.equal(attribution.rows.length, 1);
    assert.equal(attribution.rows[0].conversation_id, chat);
    assert.equal(attribution.rows[0].payload.referral.source_id, "campaign");
    await db.exec("reset role; set role authenticated");
    await assert.rejects(db.query(`select * from public.whatsapp_crm_month_acquisition('${b}',array['${otherChat}'::uuid],now())`));
    await db.exec("reset role");
    await db.exec(`truncate realtime.messages; update public.whatsapp_conversations set restaurant_id='${b}' where id='${chat}'`);
    signals = (await db.query("select topic from realtime.messages order by topic")).rows;
    assert.deepEqual(signals.map(row => row.topic), ["whatsapp-crm:" + a, "whatsapp-crm:" + b]);
    await db.exec(`truncate realtime.messages; insert into public.orders(restaurant_id,customer_phone,status) values ('${a}','synthetic','pending'); update public.orders set status='accepted'; insert into public.whatsapp_order_drafts(conversation_id) values ('${chat}')`);
    assert.equal((await db.query("select * from realtime.messages")).rows.length, 3);
    await db.exec(`select set_config('test.fail_send','yes',false); update public.whatsapp_conversations set state='handoff' where id='${chat}'`);
    assert.equal((await db.query(`select state from public.whatsapp_conversations where id='${chat}'`)).rows[0].state, "handoff");
  } finally {
    await db.close();
  }
});
