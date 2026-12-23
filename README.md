# Haardvuur 🔥

Een open haard op de tv. Met je smartphone swipe je blokken hout, takken of
dennenappels op het vuur. Op de tv vliegt het hout binnen, met vonken, een
oplaaiend vuur en knetterend geluid.

- **Tv**: open de site in de browser van de smart-tv (bijvoorbeeld de app "Internet" op een Samsung).
- **Telefoon**: scan de QR-code op de tv of surf naar de site en typ de code van 4 letters.
- Je hoeft niets te installeren. Meerdere telefoons kunnen tegelijk meedoen.

Op de telefoon kies je in zes tabbladen:

- **Hout**: eik, beuk, berk, den, es en kers, elk met een eigen brandduur, hitte en vonken
- **Aanmaak**: takken, dennenappel, europallet (planken vallen eraf), baseballbat, wc-rol (gloeiende snippers), blokfluit
  (de hete lucht speelt er Vader Jacob op, steeds valser; blaas mee en ze speelt luider en sneller)
- **Afval**: autoband (dikke zwarte rook), vuilzak, plastiek (blauwe vlammen), verfkan (deksel knalt eraf, gekleurd vuur), asbestplaat (knalt en barst), kerstboom
- **Boem!**: benzinekan, gasbus (steekvlam, dan ontploffing), dynamiet (blaast alles de kamer in), vuurpijl (schiet de schouw in en ontploft daar),
  cadeau (het papier brandt weg, dan een verrassing: confetti, een vuurwerkfontein of steenkool)
- **Blussen**: zak meel, emmer water (stoom, het vuur gaat bijna uit), ijsblok (sist, stoomt en smelt langzaam)
- **Lekker**: maïskolf (de korrels ploffen open en popcorn vliegt de kamer in), kastanjes (een handvol, die één voor één
  openspringen en op de haardplaat belanden), marshmallow en worstje aan een stok:
  die hou je boven het vuur en haal je eruit met **Haal eruit!** op je gsm. De tv zegt hoe goed het gelukt is.

Met **Blazen** blaas je in de microfoon van je gsm: het vuur laait op en er waait een vonkenregen uit het gloeibed
(werkt enkel via de https-link). Het geluid is enkel het geknetter van het hout (in stereo, met wat galm van de stenen haard), zonder constant geruis.
Je naam verschijnt op de tv.

Met **Inzoomen** brengt de tv het vuur dichterbij, met **Uitzoomen** zie je weer de hele haard. De knop geldt voor iedereen:
elke telefoon ziet of er ingezoomd is.

De tv toont een 3D-haard (WebGL2 met Three.js) met gloed, hittetrilling, schaduwen en roet.
Tv's draaien vast op 30 beeldjes per seconde; haalt een toestel dat niet, dan zakt de resolutie even. Kan het toestel geen
WebGL2, dan valt de pagina automatisch terug op de getekende 2D-versie (`tv.js`).

## Bediening op de tv

| Toets | Wat het doet |
| --- | --- |
| OK | geluid aan, volledig scherm, QR-code weer tonen |
| ↑ ← → ↓ | blok hout / takken / autoband / benzinekan gooien |
| 1 – 9, 0 | de eerste tien objecten rechtstreeks |
| p | de marshmallow of het worstje uit het vuur halen |
| z | in- of uitzoomen op het vuur (op een toetsenbord) |

Het vuur dooft vanzelf als niemand hout bijlegt: een blok brandt ongeveer 4 minuten.

## Hoe het werkt

```
telefoon ──swipe──▶ Cloudflare Worker ──▶ Durable Object "kamer ABCD" ──▶ tv
   ▲                                                                       │
   └──────────────────── vuurstand (hoe hard het brandt) ◀────────────────┘
```

- `public/index.html` + `public/tv3d.js` + `public/3d/`: de 3D-haard (scène, procedurele texturen, vlammen-, rook- en explosieshaders, objecten, geluid).
- `public/tv.js`: de getekende 2D-versie als reserve.
- `public/phone.html` + `public/phone.js`: de controller voor de telefoon.
- `src/worker.js`: de Worker en de Durable Object die per kamercode de WebSockets van tv en telefoons koppelt.

## Lokaal testen (zelfde wifi)

```bash
PATH="$PWD/.tools/node/bin:$PATH" npm run dev
```

Open daarna op de tv `http://<ip-van-je-mac>:8787` en scan de QR-code met je telefoon.

## Online (Cloudflare, gratis plan)

Deze repo is gekoppeld aan Cloudflare Workers. Elke nieuwe commit op `main` wordt
automatisch online gezet (deploy-commando: `npx wrangler deploy`). De Worker heet
`harveysfireplace` in Cloudflare; dat moet gelijk blijven aan `name` in `wrangler.jsonc`.

Met git werk je gewoon via `git push` naar `main`. Op een toestel zonder git kan het via de GitHub-API,
met de bestaande `gh`-login:

```bash
GH_TOKEN=$(gh auth token) node scripts/push-zonder-git.mjs "wat er veranderd is"
```

Dat script stuurt de volledige map als nieuwe versie en weigert als er intussen commits van iemand
anders op GitHub staan (zie `docs/OVERDRACHT.md`).

## Overnemen of meewerken

Alle context (geschiedenis, beslissingen, wensen van de eigenaar, open punten, valkuilen) staat in
[docs/OVERDRACHT.md](docs/OVERDRACHT.md). Werk je met Claude Code, dan leest die ook `CLAUDE.md`.

## Handig voor testen

- `?room=ABCD` vaste kamercode
- `?zoom=2` nog dichter op het vuur dan de zoomknop (voor testen)
- `?q=low|medium|high` vaste kwaliteit (anders automatisch)
- `?debug` toont kwaliteit en beelden per seconde
- `?fps=60` meer beeldjes per seconde (tv's draaien standaard vast op 30, andere toestellen op 60)
- `?r=2d` de getekende versie forceren
- `?throw=dynamite` gooit bij het laden meteen iets op het vuur

## Texturen en afbeeldingen

- `public/tex/`: gefotografeerde texturen van [Poly Haven](https://polyhaven.com) (CC0, publiek domein), verkleind voor de tv.
- `public/img/items/`: renders van elk object voor de telefoon. Opnieuw maken: start `npm run dev`, haal `public/.assetsignore`
  tijdelijk weg, start `node scripts/save-server.mjs` en open `http://127.0.0.1:8787/dev/studio.html`
  (met `?only=gift,ice` enkel die objecten).
