import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync(new URL("../supabase/migrations/20261130194934_restaurant_public_visibility.sql", import.meta.url), "utf8");
const catalogTables = [
  "categories", "products", "product_variants", "product_option_groups", "product_options",
  "business_hours", "restaurant_announcements", "restaurant_delivery_zones", "restaurant_public_visits",
];

test("a private restaurant and its catalog are visible only to authorized operators", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create type app_role as enum ('restaurant_admin', 'cashier', 'kitchen', 'waiter');
      create function is_superadmin() returns boolean language sql stable as $$
        select current_setting('test.actor', true) = 'superadmin'
      $$;
      create function has_restaurant_role(branch int, roles app_role[]) returns boolean language sql stable as $$
        select current_setting('test.actor', true) = 'owner' and branch = 1 and 'restaurant_admin' = any(roles)
      $$;
      create table restaurants (id int primary key, slug text unique, status text default 'active', deleted_at timestamptz);
      alter table restaurants enable row level security;
      create policy "public reads active restaurants" on restaurants for select using (status = 'active');
      create policy "superadmin manages restaurants" on restaurants for all using (is_superadmin()) with check (is_superadmin());
      grant select on restaurants to anon, authenticated;
      grant update on restaurants to authenticated;
      insert into restaurants (id, slug) values (1, 'prueba-1'), (2, 'brisa-urbana-demo'), (3, 'restaurante-comercial');
    `);
    for (const table of catalogTables) {
      await db.exec(`
        create table ${table} (restaurant_id int references restaurants);
        alter table ${table} enable row level security;
        create policy "existing catalog access" on ${table} for select using (true);
        grant select on ${table} to anon, authenticated;
        insert into ${table} values (1), (2), (3);
      `);
    }
    await db.exec(migration);

    await db.exec("set role anon");
    assert.deepEqual((await db.query("select id from restaurants order by id")).rows, [{ id: 3 }]);
    assert.deepEqual((await db.query("select id from restaurants where slug = 'prueba-1'")).rows, []);
    for (const table of catalogTables) {
      assert.deepEqual((await db.query(`select restaurant_id from ${table}`)).rows, [{ restaurant_id: 3 }]);
    }

    await db.exec("set role authenticated; set test.actor = 'customer'");
    assert.deepEqual((await db.query("select id from restaurants order by id")).rows, [{ id: 3 }]);

    await db.exec("set test.actor = 'owner'");
    assert.deepEqual((await db.query("select restaurant_id from products order by restaurant_id")).rows, [{ restaurant_id: 1 }, { restaurant_id: 3 }]);
    assert.deepEqual((await db.query("update restaurants set is_public = true where id = 1 returning id")).rows, []);

    await db.exec("set test.actor = 'superadmin'");
    assert.deepEqual((await db.query("update restaurants set is_public = true where id = 1 returning id, status")).rows, [{ id: 1, status: "active" }]);
    await db.exec("set role anon; set test.actor = 'customer'");
    assert.deepEqual((await db.query("select restaurant_id from products order by restaurant_id")).rows, [{ restaurant_id: 1 }, { restaurant_id: 3 }]);

    await db.exec("set role authenticated; set test.actor = 'superadmin'; update restaurants set is_public = false where id = 1");
    await db.exec("set role anon; set test.actor = 'customer'");
    assert.deepEqual((await db.query("select restaurant_id from products")).rows, [{ restaurant_id: 3 }]);
  } finally {
    await db.close();
  }
});
