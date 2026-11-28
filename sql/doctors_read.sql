-- Let the website read doctors. The table editor can see them already;
-- the signed-in site cannot until this policy exists.

alter table public.doctors enable row level security;

drop policy if exists "Anyone can read doctors" on public.doctors;
create policy "Anyone can read doctors"
  on public.doctors
  for select
  to anon, authenticated
  using (true);
