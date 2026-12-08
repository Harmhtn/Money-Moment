# MoneyMoment

Het gezamenlijke huishoudboek voor twee. Jullie boeken uitgaven met de hand, zien dezelfde maand, en sluiten die samen af. Er is geen wedstrijd tussen jullie: de reeks, de badges en de spaarpot zijn van het huishouden.

De app is een website die je op de iPhone op het beginscherm zet. Hij werkt in Safari en als app-icoon. Hosting is Vercel (gratis) en de gegevens staan in Supabase (gratis). Er is geen bankkoppeling, geen advertentie en geen meet-script.

## Schermen

- **Start.** Hier boek je een uitgave: bedrag, categorie, Bewaar. Winkel, datum en notitie zijn optioneel en vul je meteen in. Vandaag staat eronder, plus hoeveel van het variabele budget op is, de reeks en de spaarpot.
- **Maand.** Totaal, variabel en vast, per categorie een balk. Tik een boeking om hem te wijzigen of te verwijderen. Met de pijlen ga je naar een andere maand, ook een eerdere.
- **Budget.** Het bedrag per categorie. Alleen deze maand, of deze maand en daarna. Een nieuwe maand begint weer op dat startbedrag. Wat overbleef schuift niet mee.
- **Spaarpot.** Het opgespaarde restant, de reeks, alle badges met uitleg, en de afgesloten maanden.
- **Meer.** Jullie namen, de naam van het huishouden, de uitnodigingscode, een export van alle gegevens en uitloggen.
- **Maandafsluiting.** Het overzicht van de maand, wat er naar de spaarpot gaat, en nieuwe badges. Open je die vanuit Maand.

Inloggen en “huishouden starten of met een code meedoen” zie je alleen de eerste keer.

## Regels

Een maand is **gelukt** als alle uitgaven samen niet boven het totaalbudget uitkomen. Een teruggave is een negatief bedrag en telt dus mee als minder uitgaven. Precies op het budget is ook gelukt.

De **spaarpot** krijgt bij het afsluiten wat er per categorie over is. Geef je in een categorie te veel uit, dan gaat dat bedrag er niet af van de pot. Een teruggave die groter is dan de uitgaven in die categorie vult de pot nooit met meer dan het budget van die categorie.

Vaste lasten boek je niet. Het maandbedrag telt vanzelf, precies gelijk aan het budget, en gaat niet naar de spaarpot. Wat je zelf intoetst zijn de variabele uitgaven.

Het budget rolt niet door. December begint weer op de afgesproken bedragen, ook als november geld overhield.

De **reeks** telt opeenvolgende gelukte, afgesloten maanden. Een maand die niet gelukt is, of een maand die jullie overslaan, zet de reeks op nul. Een mislukte maand kan nog wel restanten naar de pot sturen.

Wijzig je later een afgesloten maand, dan rekent de app de spaarpot, de reeks en de badges opnieuw uit.

### Badges

Ze horen bij jullie samen. Een badge blijft staan zolang de boeken hem nog waarmaken.

| Badge | Wanneer |
| --- | --- |
| Eerste boeking | De eerste uitgave staat erin. |
| Samen | Jullie zijn allebei lid. |
| Eerste maand gelukt | De eerste afgesloten maand binnen het budget. |
| Drie op een rij | Drie gelukte maanden achter elkaar. |
| Half jaar | Zes achter elkaar. |
| Een jaar lang | Twaalf achter elkaar. |
| Ruim onder budget | Een categorie van minstens € 50 bleef op de helft of lager, en er was wel iets geboekt. |
| Boodschappen gehaald | Boodschappen bleven binnen het budget. |
| Week zonder uit eten | Zeven dagen achter elkaar niets bij eten buiten de deur. |
| Netjes bijgehouden | Minstens drie variabele categorieën met een boeking. |
| Spaarpot € 100 | De pot kwam op € 100 of meer uit. |
| Spaarpot € 500 | De pot kwam op € 500 of meer uit. |

### Startbudget

Vast € 3.634,82 en variabel € 2.240,00, samen € 5.874,82 per maand. Dat zijn de plafonds uit het huishoudplan, ingang december 2026. Onder variabel vallen onder meer boodschappen € 600, kleding € 150 en eten buiten de deur € 180. Jullie kunnen elk bedrag daarna zelf aanpassen.

## Eerst even kijken, zonder account

Op je computer:

1. Installeer [Node.js](https://nodejs.org) als dat er nog niet op staat.
2. Open een terminal in deze map.
3. Typ `npm install` en daarna `npm run dev`.
4. Open [http://localhost:43123](http://localhost:43123).
5. Kies **Doorgaan als Harm**. Er staan voorbeeldboekingen in, waaronder Nettorama voor € 22,40. Op Meer kun je wisselen naar Partner. Die ziet dezelfde boekingen.

Dit is alleen een demo op die computer. Voor twee iPhones volg je de stappen hieronder. De tests draai je met `npm test`.

## Supabase, gratis

1. Ga naar [supabase.com](https://supabase.com) en maak een account.
2. Kies **New project**. Naam bijvoorbeeld `moneymoment`. Kies een wachtwoord en bewaar dat ergens. Regio: Frankfurt, dat ligt het dichtst bij Nederland. Het project is even bezig met opstarten.
3. Open links **SQL Editor**, dan **New query**.
4. Open op je computer het bestand `supabase/migrations/20261202120000_init.sql`, selecteer alles, kopieer het, en plak het in die query.
5. Klik **Run**. Onderaan moet staan dat het gelukt is. Dit bestand mag je later nog een keer draaien; het maakt niets dubbel.
6. Heb je de SQL al eerder gedraaid, plak dan ook `supabase/migrations/20261208180000_eigen_categorieen.sql` en klik **Run**. Nieuwe huishoudens starten dan op € 0 met een neutrale lijst, en iedereen kan een categorie toevoegen. Jullie bestaande bedragen blijven staan.
7. Optioneel, pas nadat je zelf een account in de app hebt: plak `supabase/seed/dev_seed.sql` en klik Run. Dan komen er een paar voorbeelden bij, waaronder Nettorama € 22,40. Doe dit niet als je meteen echt wilt beginnen.

### Inloggen zonder mailtjes heen en weer

1. Open **Authentication**, dan **Sign In / Providers** (of Providers), dan **Email**.
2. Zet **Confirm email** uit en sla op.

Doen jullie dat niet, dan moet ieder eerst op een link in de mail klikken. Dat mag ook. Het gratis mailtje van Supabase is beperkt, dus uit zetten is rustiger.

### De twee sleutels

1. Open **Project Settings** (het tandwiel), dan **API** of **Data API**.
2. Kopieer de **Project URL**. Die begint met `https://` en eindigt op `.supabase.co`.
3. Kopieer de sleutel die **anon** of **public** heet. Niet de sleutel die `service_role` heet. Die laatste houd je geheim en komt niet in dit project.

## Op Vercel zetten, gratis

1. Zet deze map in een Git-repository als dat nog niet zo is, en koppel die aan [vercel.com](https://vercel.com). **Add New Project**, kies de repository.
2. Bij **Environment Variables** voeg je twee regels toe, voor Production:

   - `NEXT_PUBLIC_SUPABASE_URL` = de Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = de anon-sleutel

3. Klik **Deploy**. Als hij klaar is, opent Vercel een adres zoals `https://iets.vercel.app`.

Lokaal kun je dezelfde twee regels in een bestand `.env.local` zetten (er ligt een voorbeeld in `.env.example`). Daarna `npm run dev` opnieuw starten. De demo verdwijnt dan en je gebruikt jullie echte gegevens. Zet `.env.local` niet op internet. Het staat al in `.gitignore`.

## De partner erbij

1. Open het Vercel-adres op de ene iPhone, in Safari.
2. Maak een account met e-mail en een wachtwoord van minstens 6 tekens.
3. Vul je naam in en kies **Huishouden starten**. De budgetten staan er dan al in.
4. Ga naar **Meer** en tik **Maak een code**. Je ziet zes letters en cijfers.
5. De ander opent hetzelfde adres, maakt een eigen account, vult de eigen naam in en daaronder de code, en tikt **Deelnemen**.

Daarna zien jullie dezelfde uitgaven. Een nieuwe boeking op de ene telefoon staat binnen een paar seconden op de andere. Lukt dat niet, kijk dan in Supabase bij **Database → Publications** of de tabellen `expenses`, `budgets`, `categories`, `month_closes`, `household_badges`, `profiles` en `households` bij `supabase_realtime` staan. De SQL doet dat normaal zelf. Ook zonder die publicatie ververst het open scherm elke 2 seconden.

## Op het beginscherm van de iPhone

1. Open de site in Safari, niet in Chrome.
2. Tik op het deel-icoon (het vierkant met de pijl omhoog).
3. Tik **Zet op beginscherm** en dan **Voeg toe**.
4. Open MoneyMoment daarna via dat icoon. Je blijft ingelogd.

Doe dit op beide telefoons. Het icoon is blauw met een witte M.

## Controle voor de live site

Bij elke push naar GitHub draait een controle: de app bouwt, de rekenregels en de export kloppen, er staat geen geheime sleutel in de site, een boeking met notitie verschijnt in de lijst, en de schermen passen op een telefoon.

Vercel zet die versie pas op het live adres als die controle groen is. Een rode controle laat de vorige versie staan.

De eerste keer kies je die controle zelf:

1. Open het project in Vercel.
2. Ga naar **Settings**, dan **Deployment Checks**.
3. Kies **Add Checks**, dan **GitHub**.
4. Vink **Basiscontroles** aan en sla op.

Die naam verschijnt nadat de eerste push de controle heeft gedraaid. Bij **Production** moet automatische publicatie aan staan, anders houdt Vercel de nieuwe versie niet tegen.

## Wat de app bewust niet doet

Geen koppeling met de bank, geen CSV, geen advertenties, geen statistiek van bezoekers, en geen betaalde dienst. Twee mensen op het gratis plan van Supabase en Vercel is genoeg.
