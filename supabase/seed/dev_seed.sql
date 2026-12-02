-- Optioneel voorbeeld voor het eerste huishouden.
-- Draai dit pas nadat jij een account hebt gemaakt en het huishouden bestaat.
-- Opnieuw draaien voegt niets dubbel toe: de voorbeelden hebben note = 'Voorbeeld'.

insert into public.expenses (household_id, category_id, amount_cents, merchant, note, spent_on, created_by, fixed)
select p.household_id, c.id, v.amount_cents, v.merchant, 'Voorbeeld', current_date - v.days_ago, p.id, false
from public.profiles p
join (values
  ('boodschappen', 2240, 'Nettorama', 0),
  ('boodschappen', 1865, 'Jumbo', 1),
  ('eten', 1450, 'Cafetaria De Bult', 0),
  ('boodschappen', -415, 'Lidl', 0),
  ('vervoer', 5980, 'Tankstation', 1),
  ('kleding', 1695, 'Zeeman', 2)
) as v(slug, amount_cents, merchant, days_ago) on true
join public.categories c on c.household_id = p.household_id and c.slug = v.slug
where p.id = (select id from public.profiles order by created_at limit 1)
  and not exists (
    select 1 from public.expenses e
    where e.household_id = p.household_id
      and e.merchant = v.merchant
      and e.amount_cents = v.amount_cents
      and e.note = 'Voorbeeld'
      and e.spent_on = current_date - v.days_ago
  );
