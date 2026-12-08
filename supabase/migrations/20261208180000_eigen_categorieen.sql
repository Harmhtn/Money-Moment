-- Draai dit één keer als 20261202120000_init.sql al gedraaid is.
-- Nieuwe huishoudens starten op € 0 met een neutrale lijst.
-- Een huishouden mag zelf een categorie toevoegen.
-- Bestaande huishoudens en hun bedragen blijven staan.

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
    ('boodschappen', 'Boodschappen', 'variabel', 'ShoppingCart', '#34C759', 10, true, 0),
    ('eten', 'Eten buiten de deur', 'variabel', 'UtensilsCrossed', '#FF9500', 20, true, 0),
    ('vervoer', 'Vervoer', 'variabel', 'Car', '#007AFF', 30, true, 0),
    ('kleding', 'Kleding', 'variabel', 'Shirt', '#AF52DE', 40, true, 0),
    ('verzorging', 'Verzorging', 'variabel', 'HeartPulse', '#FF2D55', 50, true, 0),
    ('huishouden', 'Huishouden', 'variabel', 'House', '#5AC8FA', 60, true, 0),
    ('cadeaus', 'Cadeaus', 'variabel', 'Gift', '#FF375F', 70, true, 0),
    ('overig', 'Overig', 'variabel', 'Ellipsis', '#8E8E93', 80, true, 0),
    ('wonen', 'Huur of hypotheek', 'vast', 'Landmark', '#007AFF', 200, false, 0),
    ('energie', 'Energie', 'vast', 'Zap', '#FF9500', 210, false, 0),
    ('zorg', 'Zorgverzekering', 'vast', 'Cross', '#FF2D55', 220, false, 0),
    ('verzekeringen', 'Verzekeringen', 'vast', 'Shield', '#5856D6', 230, false, 0),
    ('telecom', 'Telecom', 'vast', 'Smartphone', '#007AFF', 240, false, 0),
    ('abonnementen', 'Abonnementen', 'vast', 'Repeat', '#AF52DE', 250, false, 0)
  ) as v(slug, name, kind, icon, color, sort_order, quick, budget);

  return hh;
end;
$$;

drop policy if exists categories_insert on public.categories;
create policy categories_insert on public.categories
for insert to authenticated
with check (household_id = public.current_household_id());

grant select, insert, update on public.categories to authenticated;
