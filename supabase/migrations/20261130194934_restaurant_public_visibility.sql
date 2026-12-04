alter table public.restaurants
  add column is_public boolean not null default true;

update public.restaurants
set is_public = false
where slug in ('prueba-1', 'brisa-urbana-demo');

drop policy "public reads active restaurants" on public.restaurants;
create policy "public reads active restaurants" on public.restaurants
for select using (
  (is_public and status = 'active' and deleted_at is null)
  or (select public.is_superadmin())
  or public.has_restaurant_role(id, array['restaurant_admin', 'cashier', 'kitchen', 'waiter']::public.app_role[])
);

-- Keep the existing catalog rules and require access to the parent restaurant.
do $$
declare
  catalog_table text;
begin
  foreach catalog_table in array array[
    'categories', 'products', 'product_variants', 'product_option_groups',
    'product_options', 'business_hours', 'restaurant_announcements',
    'restaurant_delivery_zones', 'restaurant_public_visits'
  ]
  loop
    execute format(
      'create policy "restaurant catalog visibility" on public.%I
       as restrictive for select to anon, authenticated
       using (exists (select 1 from public.restaurants where restaurants.id = %I.restaurant_id))',
      catalog_table, catalog_table
    );
  end loop;
end $$;
