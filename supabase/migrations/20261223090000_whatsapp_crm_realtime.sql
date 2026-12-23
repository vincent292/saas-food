-- Only the existing authorized staff can receive opaque invalidation signals.
create policy whatsapp_crm_staff_broadcast on realtime.messages
for select to authenticated using (
  extension = 'broadcast' and case
    when realtime.topic() ~ '^whatsapp-crm:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.live_checkout_staff(split_part(realtime.topic(), ':', 2)::uuid)
    else false end
);

create function public.signal_whatsapp_crm() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  restaurant uuid;
  previous_restaurant uuid;
begin
  if tg_table_name in ('whatsapp_messages', 'whatsapp_order_drafts') then
    if tg_op <> 'DELETE' then
      select c.restaurant_id into restaurant
        from public.whatsapp_conversations c where c.id = new.conversation_id;
    end if;
    if tg_op <> 'INSERT' then
      select c.restaurant_id into previous_restaurant
        from public.whatsapp_conversations c where c.id = old.conversation_id;
    end if;
  elsif tg_table_name = 'orders' then
    if tg_op <> 'DELETE' and new.customer_phone is not null then restaurant := new.restaurant_id; end if;
    if tg_op <> 'INSERT' and old.customer_phone is not null then previous_restaurant := old.restaurant_id; end if;
  else
    if tg_op <> 'DELETE' then restaurant := new.restaurant_id; end if;
    if tg_op <> 'INSERT' then previous_restaurant := old.restaurant_id; end if;
  end if;
  if restaurant is not null then
    perform realtime.send('{"changed":true}'::jsonb, 'changed', 'whatsapp-crm:' || restaurant, true);
  end if;
  if previous_restaurant is not null and previous_restaurant is distinct from restaurant then
    perform realtime.send('{"changed":true}'::jsonb, 'changed', 'whatsapp-crm:' || previous_restaurant, true);
  end if;
  return null;
exception when others then
  -- The message is still committed if realtime is temporarily unavailable.
  raise warning 'WhatsApp CRM signal failed: %', sqlstate;
  return null;
end;
$$;
revoke all on function public.signal_whatsapp_crm() from public, anon, authenticated;

create trigger whatsapp_crm_message_signal
after insert or update of conversation_id on public.whatsapp_messages
for each row execute function public.signal_whatsapp_crm();

create trigger whatsapp_crm_conversation_signal
after insert or update of restaurant_id, state, last_message_id, last_intent or delete
on public.whatsapp_conversations
for each row execute function public.signal_whatsapp_crm();

create trigger whatsapp_crm_draft_signal
after insert or update or delete on public.whatsapp_order_drafts
for each row execute function public.signal_whatsapp_crm();

create trigger whatsapp_crm_order_signal
after insert or update of status, payment_status, bank_payment_required, customer_phone, total or delete
on public.orders
for each row execute function public.signal_whatsapp_crm();

-- The index on (conversation_id, received_at) supports each bounded lookup.
-- Service role only: the caller has already validated restaurant access.
create function public.whatsapp_crm_month_acquisition(
  p_restaurant uuid, p_conversations uuid[], p_since timestamptz
) returns table(conversation_id uuid, received_at timestamptz, payload jsonb)
language sql stable security invoker set search_path = ''
as $$
  select c.id, first_message.received_at,
    jsonb_build_object('direction', 'inbound', 'referral', first_message.payload->'referral',
      'message', jsonb_build_object('referral', first_message.payload->'message'->'referral'))
  from public.whatsapp_conversations c
  cross join lateral (
    select m.received_at, m.payload
    from public.whatsapp_messages m
    where m.conversation_id = c.id and m.received_at >= p_since
      and coalesce(m.payload->>'direction', 'inbound') <> 'outbound'
    order by m.received_at, m.id
    limit 1
  ) first_message
  where c.restaurant_id = p_restaurant and c.id = any(p_conversations);
$$;
revoke all on function public.whatsapp_crm_month_acquisition(uuid, uuid[], timestamptz) from public, anon, authenticated;
grant execute on function public.whatsapp_crm_month_acquisition(uuid, uuid[], timestamptz) to service_role;
