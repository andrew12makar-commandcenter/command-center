-- Command Center: Lead Intake call status + notes. PREPARED, NOT APPLIED. Apply ONCE, with owner
-- approval, after 0008, in the business Command Center Supabase.
-- Forward-only and additive: one new table; no existing table, row, policy or column is changed.
-- Leads themselves stay in docs/three-offer-leads/final/*-import.csv; this table only stores what
-- happened when Andrew called each one (keyed by offer + lead_id).

create table if not exists public.offer_lead_call_status (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 offer text not null check (offer in ('missed_call_recovery','customer_retention','event_promotion')),
 lead_id text not null check (lead_id ~ '^[A-Z]{2,6}-[0-9]{1,6}$'),
 status text not null default 'not_called' check (status in ('not_called','no_answer','left_voicemail','call_back','interested','demo_booked','not_interested','wrong_number','do_not_call')),
 notes text not null default '' check (char_length(notes) <= 2000),
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now(),
 primary key (organization_id, offer, lead_id)
);

alter table public.offer_lead_call_status enable row level security;
create policy "Members view lead call status" on public.offer_lead_call_status
for select to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()))
);
create policy "Editors record lead call status" on public.offer_lead_call_status
for insert to authenticated with check (
 updated_by=(select auth.uid())
 and organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin','editor'))
);
create policy "Editors update lead call status" on public.offer_lead_call_status
for update to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin','editor'))
) with check (
 updated_by=(select auth.uid())
 and organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin','editor'))
);
grant select, insert, update on public.offer_lead_call_status to authenticated;
