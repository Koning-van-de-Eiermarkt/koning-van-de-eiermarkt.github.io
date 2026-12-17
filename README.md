# Koning van de Eiermarkt

Browserspel voor de Brugse studentenclubs: één nacht op de Eiermarkt, van 22u tot 4u, met duels tegen de andere clubs.

- `index.html`: het spel, accounts en klassement
- `supabase.js`: de Supabase-bibliotheek (v2), lokaal meegeleverd
- `supabase/setup.sql`: de databank (tabellen, regels, klassementen). Eén keer uitvoeren in de Supabase SQL Editor.

De website draait op GitHub Pages. De publishable key in `index.html` mag openbaar zijn: de databank laat alleen toe wat de regels in `setup.sql` toestaan.
