# Haardvuur 🔥

Een open haard op de tv. Met je smartphone swipe je blokken hout, takken of
dennenappels op het vuur. Op de tv vliegt het hout binnen, met vonken, een
oplaaiend vuur en knetterend geluid.

- **Tv**: open de site in de browser van de smart-tv (bijvoorbeeld de app "Internet" op een Samsung).
- **Telefoon**: scan de QR-code op de tv of surf naar de site en typ de code van 4 letters.
- Je hoeft niets te installeren. Meerdere telefoons kunnen tegelijk meedoen.

Op de telefoon kies je: blok hout, takken, dennenappel, autoband (dikke zwarte rook),
benzinekan (ontploft), kerstboom (enorme steekvlam) of vuurpijl. Je naam verschijnt op de tv.

De tv toont een 3D-haard (WebGL2 met Three.js). Kan het toestel geen WebGL2, dan valt de
pagina automatisch terug op de getekende 2D-versie (`tv.js`).

## Bediening op de tv

| Toets | Wat het doet |
| --- | --- |
| OK | geluid aan, volledig scherm, QR-code weer tonen |
| ↑ ← → ↓ | blok hout / takken / autoband / benzinekan gooien |
| 1 – 7 | elk object rechtstreeks |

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

Op deze Mac staat geen git. Wijzigingen gaan naar GitHub via de GitHub-API, met de
bestaande `gh`-login:

```bash
GH_TOKEN=$(gh auth token) .tools/node/bin/node .tools/push.mjs "wat er veranderd is"
```

De map `.tools` (Node.js en dit script) staat niet in de repo.

## Handig voor testen

- `?room=ABCD` vaste kamercode
- `?zoom=2` inzoomen op het vuur
- `?q=hd` tekenen op 1080p in plaats van 720p
- `?r=2d` de getekende versie forceren
- `?throw=can` gooit bij het laden meteen iets op het vuur (log, sticks, cone, tire, can, tree, rocket)
