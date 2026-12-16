alter table public.platform_whatsapp_settings
  add column catalog_pilot_model text not null default 'spark',
  add constraint platform_whatsapp_settings_catalog_pilot_model_check
    check (catalog_pilot_model in ('off', 'luna', 'spark', 'gemini'));
