# Haardvuur

Open haard op de tv (browser), bediend met smartphones. Cloudflare Worker + Durable Object koppelen tv en
telefoons via WebSockets. Lees `docs/OVERDRACHT.md` voor de geschiedenis, de wensen van de eigenaar, de open
punten en de valkuilen. `README.md` beschrijft de app en de testparameters.

## Werkwijze

- Taal: code-commentaar, teksten in de app, commitberichten en uitleg aan de eigenaar in het Nederlands
  (Vlaams), zonder vakjargon. De eigenaar is geen programmeur.
- Geen build-stap en geen bundler: gewone ES-modules in `public/`, Three.js r187 meegeleverd in `public/lib/three/`.
  Voeg geen frameworks of npm-afhankelijkheden voor de browser toe.
- Geen externe bestanden of diensten zonder akkoord van de eigenaar. Alles wat er nu is, is zelf berekend of
  CC0 (Poly Haven-texturen in `public/tex/`).
- Pushen naar `main` zet het meteen online (Cloudflare Workers Builds, Worker `harveysfireplace`). Controleer na
  een push de check "Workers Builds: harveysfireplace" op de commit en of de live bestanden overeenkomen.
- Test lokaal met `npm run dev` (poort 8787) en kijk naar de console. De echte doeltoestellen zijn een Samsung S95
  77" (Tizen) en een Apple TV (via AirPlay); daar kan je niet zelf op testen, zeg dat er dan eerlijk bij.

## Belangrijk om niet stuk te maken

- Tv's draaien vast op 30 fps. Deeltjes altijd per seconde rekenen met `perSec(rate, dt)`.
- Nooit het tekenvlak van grootte veranderen buiten `frame()`: gebruik `requestResize()` (anders één zwart beeldje).
- Geen wissel van kwaliteitsniveau (`applyTier`) tijdens het spelen: dat hercompileert alle shaders.
  De regeling past enkel de resolutie (`quality`) en het aantal deeltjes (`Q`) aan.
- Geluid (`public/3d/audio.js`): geen constant geruis of gebrul (uitdrukkelijke wens), geen vertraagd afgespeelde
  ruis en geen zuivere tonen voor knetters (klinkt digitaal). Alles via de limiter; plan op `ac.currentTime`.
- Telefoons enkel herkennen op user agent (`index.html`): een Samsung-tv meldt een klein aanraakscherm.
- `name` in `wrangler.jsonc` moet `harveysfireplace` blijven. Durable Objects enkel als SQLite-klasse (gratis plan).
- Een nieuw object raakt zes plekken; zie de checklist in `docs/OVERDRACHT.md`.

## Kaart

- `src/worker.js`: routes (`/ABCD` en `/join` → telefoon, `/ws/ABCD` → kamer), `KINDS`, rem op berichten.
- `public/tv3d.js`: hoofdscript van de tv, opgedeeld in secties (`// ---- ...`): kwaliteit, renderer en licht,
  effecten, toestand, gooien en landen, ontploffingen, blussen, vuurpijl, speciale gedragingen, ijsblok/popcorn/cadeau,
  roosteren, update, tekenen, verbinding, afstandsbediening, start.
- `public/3d/`: `items.js` (modellen + `DEFS`), `effects.js`, `scene.js`, `post.js`, `materials.js`, `textures.js`,
  `photo.js`, `audio.js`.
- `public/phone.js`: lijst `KINDS` met tabbladen, swipen, blazen, roosteren.
- `public/tv.js`: 2D-reserve zonder WebGL2 (oud geluid, wordt zelden gebruikt).
- `public/dev/` + `scripts/save-server.mjs`: renders van de objecten voor de telefoon (niet online).
- `scripts/push-zonder-git.mjs`: pushen via de GitHub-API op een toestel zonder git.
