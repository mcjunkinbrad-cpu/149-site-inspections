-- APAI Front Office public intake: insert-only access.
-- Public visitors may create a new job request but cannot read, update, or delete jobs.
alter table public.apai_jobs enable row level security;

drop policy if exists "APAI public can submit job requests" on public.apai_jobs;
create policy "APAI public can submit job requests"
on public.apai_jobs
for insert
to anon
with check (
  status = 'New Lead'
  and customer_name is not null
  and phone is not null
  and email is not null
  and property_address is not null
);
