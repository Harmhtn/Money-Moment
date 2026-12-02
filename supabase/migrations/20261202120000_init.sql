-- MoneyMoment, het gezamenlijke huishoudboek.
-- Plak dit hele bestand in de Supabase SQL-editor en klik op Run.
-- Opnieuw uitvoeren kan: tabellen blijven staan, functies en regels worden ververst.

create extension if not exists pgcrypto;

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Ons huishouden',
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid references public.households (id) on delete set null,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_by uuid references public.profiles (id)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  slug text not null,
  name text not null,
  kind text not null check (kind in ('variabel', 'vast')),
  icon text not null,
  color text not null,
  sort_order int not null,
  quick boolean not null default false,
  archived boolean not null default false,
  default_budget_cents int not null check (default_budget_cents >= 0),
  unique (household_id, slug)
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  year int not null check (year between 2000 and 2100),
  month int not null check (month between 1 and 12),
  amount_cents int not null check (amount_cents >= 0),
  unique (category_id, year, month)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  category_id uuid not null references public.categories (id),
  amount_cents int not null check (amount_cents <> 0 and amount_cents between -10000000 and 10000000),
  merchant text not null default '',
  note text not null default '',
  spent_on date not null,
  created_by uuid not null references public.profiles (id),
  fixed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.month_closes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  year int not null check (year between 2000 and 2100),
  month int not null check (month between 1 and 12),
  closed_at timestamptz not null default now(),
  closed_by uuid not null references public.profiles (id),
  total_spent_cents int not null,
  total_budget_cents int not null,
  pot_added_cents int not null check (pot_added_cents >= 0),
  succeeded boolean not null,
  week_thuis boolean not null default false,
  ruim_onder boolean not null default false,
  boodschappen_gehaald boolean not null default false,
  netjes boolean not null default false,
  unbooked_fixed int not null default 0,
  empty_variable int not null default 0,
  results jsonb not null default '[]'::jsonb,
  new_badge_ids text[] not null default '{}',
  unique (household_id, year, month)
);

create table if not exists public.badge_defs (
  id text primary key,
  name text not null,
  description text not null
);

create table if not exists public.household_badges (
  household_id uuid not null references public.households (id) on delete cascade,
  badge_id text not null references public.badge_defs (id),
  earned_at timestamptz not null default now(),
  year int,
  month int,
  primary key (household_id, badge_id)
);

create index if not exists expenses_household_date_idx on public.expenses (household_id, spent_on);
create index if not exists budgets_household_month_idx on public.budgets (household_id, year, month);
create index if not exists categories_household_sort_idx on public.categories (household_id, sort_order);

insert into public.badge_defs (id, name, description) values
  ('eerste-boeking', 'Eerste boeking', 'Jullie hebben de eerste uitgave samen vastgelegd.'),
  ('samen', 'Samen', 'Jullie zijn allebei lid van het huishouden.'),
  ('eerste-maand', 'Eerste maand gelukt', 'Een afgesloten maand binnen het totaalbudget.'),
  ('reeks-3', 'Drie op een rij', 'Drie opeenvolgende maanden gelukt.'),
  ('reeks-6', 'Half jaar', 'Zes opeenvolgende maanden gelukt.'),
  ('reeks-12', 'Een jaar lang', 'Twaalf opeenvolgende maanden gelukt.'),
  ('ruim-onder', 'Ruim onder budget', 'Een categorie met minstens € 50 budget bleef op de helft of lager.'),
  ('boodschappen-gehaald', 'Boodschappen gehaald', 'Boodschappen bleven binnen het budget.'),
  ('week-thuis', 'Week zonder uit eten', 'Zeven dagen achter elkaar niets bij eten buiten de deur.'),
  ('netjes', 'Netjes bijgehouden', 'Uitgaven in minstens drie variabele categorieën.'),
  ('pot-100', 'Spaarpot € 100', 'De spaarpot kwam op € 100 of meer.'),
  ('pot-500', 'Spaarpot € 500', 'De spaarpot kwam op € 500 of meer.')
on conflict (id) do update set name = excluded.name, description = excluded.description;

create or replace function public.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select household_id from public.profiles where id = auth.uid()
$$;

create or replace function public.award_badge(hh uuid, badge text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.household_badges (household_id, badge_id)
  values (hh, badge)
  on conflict (household_id, badge_id) do nothing;
end;
$$;

create or replace function public.enforce_expense()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
begin
  hh := public.current_household_id();
  if hh is null then
    raise exception 'Geen huishouden';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  end if;
  new.household_id := hh;
  new.updated_at := now();
  new.merchant := coalesce(new.merchant, '');
  new.note := coalesce(new.note, '');
  if not exists (
    select 1 from public.categories c
    where c.id = new.category_id and c.household_id = hh
  ) then
    raise exception 'Categorie hoort niet bij dit huishouden';
  end if;
  return new;
end;
$$;

create or replace function public.enforce_member_row()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
begin
  hh := public.current_household_id();
  if hh is null then
    raise exception 'Geen huishouden';
  end if;
  new.household_id := hh;
  return new;
end;
$$;

create or replace function public.lock_profile_household()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.household_id is distinct from old.household_id then
    raise exception 'Huishouden wijzigen kan hier niet';
  end if;
  if char_length(trim(new.display_name)) < 1 or char_length(trim(new.display_name)) > 40 then
    raise exception 'Vul een naam in';
  end if;
  new.display_name := trim(new.display_name);
  return new;
end;
$$;

create or replace function public.after_expense_badge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.award_badge(new.household_id, 'eerste-boeking');
  return new;
end;
$$;

drop trigger if exists expenses_enforce on public.expenses;
create trigger expenses_enforce
before insert or update on public.expenses
for each row execute function public.enforce_expense();

drop trigger if exists expenses_badge on public.expenses;
create trigger expenses_badge
after insert on public.expenses
for each row execute function public.after_expense_badge();

drop trigger if exists budgets_enforce on public.budgets;
create trigger budgets_enforce
before insert or update on public.budgets
for each row execute function public.enforce_member_row();

drop trigger if exists closes_enforce on public.month_closes;
create trigger closes_enforce
before insert or update on public.month_closes
for each row execute function public.enforce_member_row();

drop trigger if exists badges_enforce on public.household_badges;
create trigger badges_enforce
before insert or update on public.household_badges
for each row execute function public.enforce_member_row();

drop trigger if exists profiles_lock on public.profiles;
create trigger profiles_lock
before update on public.profiles
for each row execute function public.lock_profile_household();

create or replace function public.create_household(display_name text, household_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
  clean_name text;
  clean_household text;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Je hoort al bij een huishouden';
  end if;
  clean_name := trim(coalesce(display_name, ''));
  if char_length(clean_name) < 1 or char_length(clean_name) > 40 then
    raise exception 'Vul je naam in';
  end if;
  clean_household := trim(coalesce(household_name, ''));
  if char_length(clean_household) < 1 then
    clean_household := 'Ons huishouden';
  end if;
  if char_length(clean_household) > 60 then
    raise exception 'De huishoudnaam is te lang';
  end if;

  insert into public.households (name) values (clean_household) returning id into hh;
  insert into public.profiles (id, household_id, display_name) values (auth.uid(), hh, clean_name);

  insert into public.categories (household_id, slug, name, kind, icon, color, sort_order, quick, default_budget_cents)
  select hh, v.slug, v.name, v.kind, v.icon, v.color, v.sort_order, v.quick, v.budget
  from (values
    ('boodschappen', 'Boodschappen', 'variabel', 'ShoppingCart', '#34C759', 10, true, 60000),
    ('eten', 'Eten buiten de deur', 'variabel', 'UtensilsCrossed', '#FF9500', 20, true, 18000),
    ('vervoer', 'Vervoer', 'variabel', 'Car', '#007AFF', 30, true, 20000),
    ('kleding', 'Kleding', 'variabel', 'Shirt', '#AF52DE', 40, true, 15000),
    ('verzorging', 'Verzorging en gezondheid', 'variabel', 'HeartPulse', '#FF2D55', 50, true, 16000),
    ('huishouden', 'Huishouden', 'variabel', 'House', '#5AC8FA', 60, true, 12000),
    ('cadeaus', 'Cadeaus', 'variabel', 'Gift', '#FF375F', 70, true, 3000),
    ('kinderen', 'Kinderen', 'variabel', 'Baby', '#64D2FF', 80, true, 2500),
    ('overig', 'Overig', 'variabel', 'Ellipsis', '#8E8E93', 90, true, 55000),
    ('vitamientje', 'Vitamientje', 'variabel', 'Pill', '#30B0C7', 100, false, 5000),
    ('vakantie', 'Vakantie', 'variabel', 'Palmtree', '#5856D6', 110, false, 8000),
    ('hobby', 'Hobby en vrije tijd', 'variabel', 'Sparkles', '#BF5AF2', 120, false, 2000),
    ('klussen', 'Klussen', 'variabel', 'Hammer', '#A2845E', 130, false, 3000),
    ('dier', 'Dier en tuin', 'variabel', 'Flower2', '#34C759', 140, false, 1500),
    ('contanten', 'Contanten', 'variabel', 'Banknote', '#8E8E93', 150, false, 2000),
    ('goede-doelen', 'Goede doelen', 'variabel', 'HandHeart', '#FF6482', 160, false, 1000),
    ('hypotheek', 'Hypotheek', 'vast', 'Landmark', '#007AFF', 200, false, 135609),
    ('kinderopvang', 'Kinderopvang', 'vast', 'School', '#5AC8FA', 210, false, 107544),
    ('zorg', 'Zorgverzekering', 'vast', 'Cross', '#FF2D55', 220, false, 32240),
    ('energie', 'Energie en water', 'vast', 'Zap', '#FF9500', 230, false, 19700),
    ('verzekeringen', 'Verzekeringen', 'vast', 'Shield', '#5856D6', 240, false, 14317),
    ('telecom', 'Telecom', 'vast', 'Smartphone', '#007AFF', 250, false, 8531),
    ('abonnementen', 'Abonnementen', 'vast', 'Repeat', '#AF52DE', 260, false, 6849),
    ('sport', 'Sport', 'vast', 'Dumbbell', '#FF3B30', 270, false, 10000),
    ('duo', 'DUO', 'vast', 'GraduationCap', '#5856D6', 280, false, 7362),
    ('belastingen', 'Belastingen', 'vast', 'Building2', '#8E8E93', 290, false, 16482),
    ('kerk', 'Kerk', 'vast', 'Church', '#A2845E', 300, false, 2000),
    ('zakgeld', 'Zakgeld', 'vast', 'Coins', '#FFCC00', 310, false, 2000),
    ('bankkosten', 'Bankkosten', 'vast', 'Wallet', '#8E8E93', 320, false, 848)
  ) as v(slug, name, kind, icon, color, sort_order, quick, budget);

  return hh;
end;
$$;

create or replace function public.join_household(invite_code text, display_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
  invite_id uuid;
  clean_name text;
begin
  if auth.uid() is null then
    raise exception 'Log eerst in';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Je hoort al bij een huishouden';
  end if;
  clean_name := trim(coalesce(display_name, ''));
  if char_length(clean_name) < 1 or char_length(clean_name) > 40 then
    raise exception 'Vul je naam in';
  end if;

  select id, household_id into invite_id, hh
  from public.invites
  where code = upper(trim(invite_code))
    and accepted_by is null
    and expires_at > now();

  if invite_id is null then
    raise exception 'Code niet gevonden of verlopen';
  end if;

  insert into public.profiles (id, household_id, display_name) values (auth.uid(), hh, clean_name);
  update public.invites set accepted_by = auth.uid() where id = invite_id;
  perform public.award_badge(hh, 'samen');
  return hh;
end;
$$;

create or replace function public.create_invite()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  generated text;
  tries int := 0;
begin
  hh := public.current_household_id();
  if hh is null then
    raise exception 'Geen huishouden';
  end if;
  loop
    generated := '';
    for i in 1..6 loop
      generated := generated || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    tries := tries + 1;
    exit when not exists (select 1 from public.invites where code = generated) or tries > 8;
  end loop;
  insert into public.invites (household_id, code, created_by)
  values (hh, generated, auth.uid());
  return generated;
end;
$$;

alter table public.households enable row level security;
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.categories enable row level security;
alter table public.budgets enable row level security;
alter table public.expenses enable row level security;
alter table public.month_closes enable row level security;
alter table public.badge_defs enable row level security;
alter table public.household_badges enable row level security;

drop policy if exists households_select on public.households;
create policy households_select on public.households
for select to authenticated
using (id = public.current_household_id());

drop policy if exists households_update on public.households;
create policy households_update on public.households
for update to authenticated
using (id = public.current_household_id())
with check (id = public.current_household_id());

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
for select to authenticated
using (id = auth.uid() or household_id = public.current_household_id());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites
for select to authenticated
using (household_id = public.current_household_id());

drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
for select to authenticated
using (household_id = public.current_household_id());

drop policy if exists categories_update on public.categories;
create policy categories_update on public.categories
for update to authenticated
using (household_id = public.current_household_id())
with check (household_id = public.current_household_id());

drop policy if exists budgets_all on public.budgets;
create policy budgets_all on public.budgets
for all to authenticated
using (household_id = public.current_household_id())
with check (household_id = public.current_household_id());

drop policy if exists expenses_all on public.expenses;
create policy expenses_all on public.expenses
for all to authenticated
using (household_id = public.current_household_id())
with check (household_id = public.current_household_id());

drop policy if exists closes_all on public.month_closes;
create policy closes_all on public.month_closes
for all to authenticated
using (household_id = public.current_household_id())
with check (household_id = public.current_household_id());

drop policy if exists badges_read on public.badge_defs;
create policy badges_read on public.badge_defs
for select to authenticated
using (true);

drop policy if exists household_badges_all on public.household_badges;
create policy household_badges_all on public.household_badges
for all to authenticated
using (household_id = public.current_household_id())
with check (household_id = public.current_household_id());

revoke all on public.households from anon;
revoke all on public.profiles from anon;
revoke all on public.invites from anon;
revoke all on public.categories from anon;
revoke all on public.budgets from anon;
revoke all on public.expenses from anon;
revoke all on public.month_closes from anon;
revoke all on public.badge_defs from anon;
revoke all on public.household_badges from anon;

grant select, update on public.households to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.invites to authenticated;
grant select, update on public.categories to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.month_closes to authenticated;
grant select on public.badge_defs to authenticated;
grant select, insert, update, delete on public.household_badges to authenticated;

revoke all on function public.create_household(text, text) from public;
revoke all on function public.join_household(text, text) from public;
revoke all on function public.create_invite() from public;
revoke all on function public.award_badge(uuid, text) from public;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.current_household_id() to authenticated;

alter table public.expenses replica identity full;
alter table public.budgets replica identity full;
alter table public.categories replica identity full;
alter table public.month_closes replica identity full;
alter table public.household_badges replica identity full;
alter table public.profiles replica identity full;
alter table public.households replica identity full;

do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array['expenses', 'budgets', 'categories', 'month_closes', 'household_badges', 'profiles', 'households']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      end if;
    end loop;
  end if;
end $$;
