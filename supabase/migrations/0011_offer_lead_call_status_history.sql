-- Command Center: permanent history of every Lead Intake call status and note change.
-- Apply ONCE, with owner approval, after 0010, in the business Command Center Supabase.
-- Forward-only and additive: one new table, one trigger function, one trigger. No existing
-- table, row, policy or column is changed.
--
-- Every insert, update or delete on offer_lead_call_status (by the owner or by a caller) writes
-- a copy of the row into offer_lead_call_status_history. The app can read the history but can
-- never change or delete it: there is no insert, update or delete grant or policy for app users,
-- and only the trigger (security definer) writes rows. A note that gets blanked or overwritten
-- can always be recovered from here.

create table if not exists public.offer_lead_call_status_history (
 id bigint generated always as identity primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 offer text not null,
 lead_id text not null,
 status text not null,
 notes text not null default '',
 action text not null check (action in ('saved','changed','deleted','snapshot')),
 changed_by uuid references auth.users(id) on delete set null,
 changed_at timestamptz not null default now()
);
create index if not exists offer_lead_call_status_history_lead
 on public.offer_lead_call_status_history (organization_id, offer, lead_id, changed_at desc);

alter table public.offer_lead_call_status_history enable row level security;

create policy "Members view call history" on public.offer_lead_call_status_history
for select to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()))
);
create policy "Callers view call history" on public.offer_lead_call_status_history
for select to authenticated using (
 organization_id in (select organization_id from public.lead_intake_callers where user_id=(select auth.uid()) and active)
);
grant select on public.offer_lead_call_status_history to authenticated;

create or replace function public.record_offer_lead_call_status_history()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op = 'DELETE' then
   insert into public.offer_lead_call_status_history(organization_id,offer,lead_id,status,notes,action,changed_by)
   values(old.organization_id,old.offer,old.lead_id,old.status,old.notes,'deleted',auth.uid());
   return old;
 end if;
 -- Skip saves that change nothing (same status and notes).
 if tg_op = 'UPDATE' and new.status is not distinct from old.status and new.notes is not distinct from old.notes then
   return new;
 end if;
 insert into public.offer_lead_call_status_history(organization_id,offer,lead_id,status,notes,action,changed_by,changed_at)
 values(new.organization_id,new.offer,new.lead_id,new.status,new.notes,
        case when tg_op='INSERT' then 'saved' else 'changed' end,
        coalesce(new.updated_by,auth.uid()), coalesce(new.updated_at,now()));
 return new;
end $$;
revoke all on function public.record_offer_lead_call_status_history() from public, anon, authenticated;

drop trigger if exists offer_lead_call_status_history on public.offer_lead_call_status;
create trigger offer_lead_call_status_history
after insert or update or delete on public.offer_lead_call_status
for each row execute function public.record_offer_lead_call_status_history();

-- Keep a copy of every status and note saved before this history existed.
insert into public.offer_lead_call_status_history(organization_id,offer,lead_id,status,notes,action,changed_by,changed_at)
select organization_id,offer,lead_id,status,notes,'snapshot',updated_by,updated_at from public.offer_lead_call_status;
