-- Command Center: allow Medical Services on Lead Intake call status.
-- PREPARED, NOT APPLIED. Apply ONCE, with owner approval, after 0011, in the
-- business Command Center Supabase. Do not run this from a deploy script.
--
-- Widens the offer check so medical_services can be saved. event_promotion stays
-- allowed. No table, row, note or history entry is updated or deleted.
-- Lead ids MED-0001 already match the existing lead_id check.

do $$
declare cname text;
begin
  select con.conname into cname
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'public'
    and rel.relname = 'offer_lead_call_status'
    and con.contype = 'c'
    and pg_get_constraintdef(con.oid) ilike '%event_promotion%';
  if cname is not null then
    execute format('alter table public.offer_lead_call_status drop constraint %I', cname);
  end if;
end $$;

alter table public.offer_lead_call_status
  add constraint offer_lead_call_status_offer_check
  check (offer in ('missed_call_recovery', 'customer_retention', 'event_promotion', 'medical_services'));
