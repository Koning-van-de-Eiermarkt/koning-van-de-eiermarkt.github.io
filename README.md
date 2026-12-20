# Koning van de Eiermarkt

Browserspel voor de Brugse studentenclubs: één nacht op de Eiermarkt, van 22u tot 4u, met duels tegen de andere clubs.

- `index.html`: het spel, accounts en klassement
- `supabase.js`: de Supabase-bibliotheek (v2), lokaal meegeleverd
- `supabase/setup.sql`: de databank (tabellen, regels, klassementen). Eén keer uitvoeren in de Supabase SQL Editor.

De website draait op GitHub Pages. De publishable key in `index.html` mag openbaar zijn: de databank laat alleen toe wat de regels in `setup.sql` toestaan.

## Personages

Elke club kiest in het startscherm een personage. Standaard is dat de getekende figuur van de club (in `chars/`), daarnaast zijn er vier eenvoudige stijlen (lint, studentenpet, sjaal, doopkiel). Nieuwe tekeningen zet je als PNG met transparante achtergrond in de map `chars/`, en je voegt per tekening één regel toe aan de lijst `CHARS` in `index.html`, bijvoorbeeld:

```js
{id:'kb-koning',name:'De Koning',club:'kb',img:'chars/kb-koning.png'}
```

`club` is `kb`, `zwo`, `bri`, `aet`, `ado`, `sda`, `melk`, of `null` voor alle clubs.

## Evenementen

Na elke drie nachten volgt een evenement (Student Welcome, Bruges Street Soccer, Galabal De Zwoane, Galabal KringBrugge, Beiaard Cantus). De teller staat per speler in de browser (`eiermarkt-cycle-…`). Scores van evenementen gaan naar `submit_score` met nacht 2 tot 6, zodat ze meetellen in het klassement (beste score per nummer).

## 3D

Het plein en vijf duels (bierpong, bierviltje flippen, pint over de toog, armworstelen en de Belfort-race) zijn in 3D gemaakt met [three.js](https://threejs.org). Alles staat in `game3d.js`, dat het spel pas laadt nadat de pagina klaar is. Een browser zonder WebGL krijgt automatisch het 2D-plein en de drie oude duels. In het startscherm kan een speler 3D ook zelf uitzetten.

Op het plein liggen elke nacht zes gouden bierdopjes (€2 en 5 bonuspunten per dopje), je kan met studenten praten, en drie uitdagingen met een ★ leveren elk 60 bonuspunten op als je wint.

De broncode van de 3D-module staat in `src3d/`. Na een wijziging bouw je `game3d.js` opnieuw:

```
npm install
npm run build3d
```
