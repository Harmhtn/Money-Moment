# Voortgang

De app heet MoneyMoment.

## Klaar

- Database-schema, RLS per huishouden, uitnodigingscode en realtime-publicatie in `supabase/migrations/20261202120000_init.sql`.
- Startbudgetten uit het huishoudplan blijven in de demo (vast € 3.634,82, variabel € 2.240,00). Een nieuw huishouden start op € 0 met een neutrale lijst.
- Op Budget kan een huishouden een categorie hernoemen, verbergen, terugzetten, van soort wisselen of toevoegen.
- De eerste keer legt elke pagina uit wat je daar doet. Op Meer zet je die uitleg weer aan.
- Uitgaven invoeren op het startscherm: bedrag, categorie, bewaar. Teruggave, datum, winkel.
- Beide partners mogen elkaars uitgaven toevoegen, wijzigen en verwijderen, ook in een eerdere maand.
- Maandoverzicht en budgetten. Vaste lasten tellen vanzelf mee; alleen variabele uitgaven worden geboekt.
- Realtime via Supabase, plus een verversing elke 2 seconden zolang het scherm open is.
- Spaarpot, reeks, badges en maandafsluiting. Regels staan in de README en in `lib/gamification.ts`.
- Demomodus met voorbeeldboekingen, waaronder Nettorama € 22,40.
- PWA-manifest, Apple-touch-icon en service worker voor Zet op beginscherm.
- Tests voor geld, spaarpot, reeks, badges en de demo-opslag.

## Nog door jullie

- Gratis Supabase-project aanmaken en de SQL één keer draaien.
- De twee omgevingsvariabelen invullen.
- Op Vercel zetten (gratis).
- Accounts maken en de partner met de code uitnodigen.
- Op beide iPhones via Safari op het beginscherm zetten.

Geen bankkoppeling. Uitgaven gaan alleen met de hand.
