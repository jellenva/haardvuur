# Haardvuur 🔥

Een open haard op de tv. Met je smartphone swipe je blokken hout, takken of
dennenappels op het vuur. Op de tv vliegt het hout binnen, met vonken, een
oplaaiend vuur en knetterend geluid.

- **Tv**: open de site in de browser van de smart-tv (bijvoorbeeld de app "Internet" op een Samsung).
- **Telefoon**: scan de QR-code op de tv of surf naar de site en typ de code van 4 letters.
- Je hoeft niets te installeren. Meerdere telefoons kunnen tegelijk meedoen.

## Bediening op de tv

| Toets | Wat het doet |
| --- | --- |
| OK | geluid aan, volledig scherm, QR-code weer tonen |
| ↑ | zelf een blok hout gooien |
| ← / → | takken / dennenappel gooien |

Het vuur dooft vanzelf als niemand hout bijlegt: een blok brandt ongeveer 4 minuten.

## Hoe het werkt

```
telefoon ──swipe──▶ Cloudflare Worker ──▶ Durable Object "kamer ABCD" ──▶ tv
   ▲                                                                       │
   └──────────────────── vuurstand (hoe hard het brandt) ◀────────────────┘
```

- `public/index.html` + `public/tv.js`: de haard (canvas-animatie, geluid gegenereerd met Web Audio).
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
- `?throw=log` gooit bij het laden meteen een blok op het vuur
