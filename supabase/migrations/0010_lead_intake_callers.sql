-- Command Center: Lead Intake callers (for example a teammate who phones leads from her own login).
-- Apply ONCE, with owner approval, after 0009, in the business Command Center Supabase.
-- Forward-only and additive: one new table, one function, three new policies on
-- offer_lead_call_status. No existing table, row, policy or column is changed.
--
-- Safety model: a caller is NOT a row in organization_members. Every existing policy is
-- member-only, so a caller's login still reads nothing in the CRM, discovery, demos, roadmap or
-- any other table. The only thing a caller can read or write is offer_lead_call_status for her
-- organization, and only while her access is active. Owners and admins add, pause and remove callers.

create table if not exists public.lead_intake_callers (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 email text not null check (char_length(email) between 3 and 320),
 display_name text not null default '' check (char_length(display_name) <= 80),
 active boolean not null default true,
 added_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key (organization_id, user_id)
);

alter table public.lead_intake_callers enable row level security;

create policy "Callers see their own access" on public.lead_intake_callers
for select to authenticated using (user_id=(select auth.uid()));
create policy "Admins see callers" on public.lead_intake_callers
for select to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin'))
);
create policy "Admins change callers" on public.lead_intake_callers
for update to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin'))
) with check (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin'))
);
create policy "Admins remove callers" on public.lead_intake_callers
for delete to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role in ('owner','admin'))
);
-- Adding goes through grant_lead_intake_access() (it has to look up the login by email).
-- Admins may only change the name and the on/off switch.
grant select, delete on public.lead_intake_callers to authenticated;
grant update (display_name, active, updated_at) on public.lead_intake_callers to authenticated;

create or replace function public.grant_lead_intake_access(p_email text, p_name text)
returns void language plpgsql security definer set search_path='' as $$
declare v_org uuid;
declare v_user uuid;
declare v_email text := lower(trim(coalesce(p_email,'')));
declare v_name text := left(trim(coalesce(p_name,'')), 80);
begin
 select m.organization_id into v_org from public.organization_members m
  where m.user_id=auth.uid() and m.role in ('owner','admin') limit 1;
 if v_org is null then raise exception 'Only an owner or admin can give Lead Intake access.'; end if;
 if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address.'; end if;
 select u.id into v_user from auth.users u where lower(u.email)=v_email limit 1;
 if v_user is null then
   raise exception 'No Command Center login exists for % yet. Create it in Supabase (Authentication, Add user) first.', v_email;
 end if;
 if exists(select 1 from public.organization_members m where m.user_id=v_user and m.organization_id=v_org) then
   raise exception 'That login already has full Command Center access.';
 end if;
 insert into public.lead_intake_callers(organization_id,user_id,email,display_name,active,added_by)
 values(v_org,v_user,v_email,v_name,true,auth.uid())
 on conflict (organization_id,user_id) do update
  set email=excluded.email, display_name=excluded.display_name, active=true, updated_at=now();
end $$;
revoke all on function public.grant_lead_intake_access(text,text) from public, anon;
grant execute on function public.grant_lead_intake_access(text,text) to authenticated;

-- Active callers share the organization's call status and notes with the owner.
create policy "Callers view lead call status" on public.offer_lead_call_status
for select to authenticated using (
 organization_id in (select organization_id from public.lead_intake_callers where user_id=(select auth.uid()) and active)
);
create policy "Callers record lead call status" on public.offer_lead_call_status
for insert to authenticated with check (
 updated_by=(select auth.uid())
 and organization_id in (select organization_id from public.lead_intake_callers where user_id=(select auth.uid()) and active)
);
create policy "Callers update lead call status" on public.offer_lead_call_status
for update to authenticated using (
 organization_id in (select organization_id from public.lead_intake_callers where user_id=(select auth.uid()) and active)
) with check (
 updated_by=(select auth.uid())
 and organization_id in (select organization_id from public.lead_intake_callers where user_id=(select auth.uid()) and active)
);
