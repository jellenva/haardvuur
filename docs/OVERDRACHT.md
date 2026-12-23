# Overdracht Haardvuur

Stand van zaken op 23 december 2026. Dit document bundelt alles wat er tijdens het bouwen besproken,
beslist en geleerd is (sessies met Claude Code sinds 4 december 2026), zodat iemand anders het
project kan overnemen. Lees eerst de [README](../README.md) voor wat de app doet en hoe je ze start.

## In het kort

- **Wat:** een open haard op de tv, in de browser. Telefoons verbinden via een QR-code of een kamercode
  van 4 letters en swipen dingen op het vuur. Meerdere telefoons tegelijk, elk met een naam.
- **Live:** `https://harveysfireplace.<subdomein>.workers.dev` (de tv-pagina; een telefoon wordt automatisch
  naar de bediening gestuurd). Het volledige adres krijg je van de eigenaar; het staat bewust niet in deze
  openbare repo.
- **Code:** deze repo (openbaar). Elke commit op `main` wordt automatisch online gezet door Cloudflare
  Workers Builds (Worker `harveysfireplace`, gratis plan). De status van een build zie je als check
  "Workers Builds: harveysfireplace" bij de commit op GitHub.
- **Toestellen van de eigenaar:** een Samsung S95 van 77 inch (OLED, Tizen, browser-app "Internet") en
  een Apple TV. Daarop moet het in de eerste plaats goed werken.
- **Geen build-stap:** gewone ES-modules in `public/`, Three.js (r187) zit erbij in `public/lib/three/`.
  Alle geluid en de meeste texturen worden in de browser berekend. De foto-texturen zijn CC0 (Poly Haven).

## Hoe het werkt

```
telefoon ──swipe──▶ Cloudflare Worker ──▶ Durable Object "kamer ABCD" ──▶ tv
   ▲                                                                       │
   └──────────────────── vuurstand (hoe hard het brandt) ◀────────────────┘
```

| Bestand | Wat |
| --- | --- |
| `src/worker.js` | Worker + Durable Object `Room` (één per kamercode). WebSockets met hibernation. Kamercodes: 4 letters zonder I en O. `/ABCD` en `/join` geven de telefoonpagina. |
| `public/index.html` | Tv-pagina. Stuurt een telefoon door naar `/join` (enkel op basis van de user agent: een Samsung meldt een klein aanraakscherm). `?tv` dwingt de tv-weergave af. Laadt `tv3d.js` als WebGL2 werkt, anders `tv.js`. |
| `public/tv3d.js` | De 3D-haard: toestand van het vuur, gooien/landen, speciale gedragingen per object, roosteren, update- en tekenlus, kwaliteitsregeling, verbinding, afstandsbediening. ±1200 regels, opgedeeld in secties (`// ---- ...`). |
| `public/3d/` | `scene.js` (kamer en schouw), `items.js` (alle objecten + `DEFS` met brandgedrag), `effects.js` (vlammen, rook, vonken, brokstukken), `post.js` (bloom, hittetrilling, schokgolf, ACES, vignet), `materials.js`, `textures.js` (procedurele texturen), `photo.js` (foto-texturen laden), `audio.js` (al het geluid). |
| `public/tv.js` | Oude getekende 2D-versie, enkel als reserve zonder WebGL2. Heeft nog het **oude** geluid. |
| `public/phone.html` + `phone.js` | Bediening: naam, zes tabbladen, swipen, blazen in de microfoon, "Haal eruit!" bij roosteren. |
| `public/dev/` | Fotostudio die de objecten rendert tot de afbeeldingen op de telefoon. Staat niet online (`public/.assetsignore`). |
| `scripts/` | `save-server.mjs` (ontvangt de renders van de studio), `push-zonder-git.mjs` (zie "Werken zonder git"). |

### Berichten (JSON over WebSocket)

| Van → naar | Bericht |
| --- | --- |
| telefoon → worker | `{t:'name', name}` · `{t:'throw', kind, aim, power, spin}` · `{t:'blow', s}` · `{t:'pull'}` · `{t:'zoom', on}` |
| worker → tv | `throw` (+ `name`, `pid`) · `blow` (+ `name`) · `pull` (`pid`, `name`) · `zoom` (`on`) · `status` |
| tv → worker → telefoons | `{t:'fire', level, zoom}` (hoe hard het brandt, voor de balk op de telefoon, en of er ingezoomd is, voor de zoomknop) |
| worker → iedereen | `{t:'status', tvs, phones, names}` |

De worker remt: `throw`, `pull` en `zoom` hoogstens om de 250 ms, `blow` om de 80 ms. Enkel soorten uit `KINDS`
worden doorgelaten. `pid` is een korte id per telefoon (door de worker gegeven), zodat de tv weet welke
stok eruit moet bij "Haal eruit!".

### Objecten (31)

Tabbladen op de telefoon: **Hout** (eik, beuk, berk, den, es, kers), **Aanmaak** (takken, dennenappel,
europallet, baseballbat, wc-rol, blokfluit), **Afval** (autoband, vuilzak, plastiek, verfkan, asbestplaat, kerstboom),
**Boem!** (benzinekan, gasbus, dynamiet, vuurpijl, cadeau), **Blussen** (zak meel, emmer water, ijsblok),
**Lekker** (maïskolf, kastanjes, marshmallow, worstje). Plus `log` (gewoon blok) voor de afstandsbediening.
Marshmallow en worstje zijn geen objecten in het vuur maar stokken (`ROAST` in `tv3d.js`, maximaal 3).
Eén worp kastanjes is een handvol van 2 tot 5 losse objecten (`batch`); ze tellen niet mee bij het maximum aantal blokken.

## Wat de eigenaar belangrijk vindt

Deze wensen zijn uitdrukkelijk gezegd; hou ze aan tenzij de eigenaar iets anders vraagt.

- **Het vuur is het belangrijkst.** Zo realistisch mogelijk. Objecten mogen niet "getekend" ogen.
- **Formaat behouden:** een webpagina op de tv plus de telefoon als bediening. Voorlopig geen app in een store.
- **30 beeldjes per seconde op de tv is prima** ("ik speel GTA 6 op 30 fps"). Liever rustig en scherp dan 60 en pixelig.
- **Geen constant geruis of gebrul.** Enkel het geknetter van het vuur. Bij blazen mag er geluid bij, alleen zolang je blaast.
- **Geen zwarte flitsen, geen pixels, geen vervormd geluid** op de 77"-tv.
- Het beeld mocht wat lichter (gedaan op 5 december, zie geschiedenis).
- Communicatie met de eigenaar: in het Nederlands (Vlaams), zonder vakjargon.

## Geschiedenis

| Datum | Commit | Wat |
| --- | --- | --- |
| 4 dec | `4d739d3` | Eerste versie: 2D-haard, telefoon, Worker met Durable Object |
| 4 dec | `573afdc`, `02bf5ef` | Worker-naam gelijk aan Cloudflare, workers.dev-adres aan |
| 4 dec | `6009d5d` | Samsung kwam op het invoerscherm terecht: doorsturen nu enkel op user agent |
| 4 dec | `d82a057` | 3D-haard (Three.js), autoband, benzinekan, kerstboom, vuurpijl, namen |
| 4 dec | `8b983b8` | Nabewerking (bloom e.d.), nieuwe vlammenshader, tien nieuwe objecten, blazen via de microfoon |
| 4 dec | `9281dd4` | Foto-texturen, houtsoorten, europallet, echte renders op de telefoon, 1080p + FXAA |
| 5 dec | `7b74e33` | Prestaties: geen sprong naar een lager niveau meer (dat hercompileerde alle shaders), resolutie zakt tijdelijk. Geluid: limiter, plafond op stemmen |
| 5 dec | `8fae93c` | Tv vast op 30 fps |
| 5 dec | `c9ec87b` | Wc-rol, ijsblok, maïs/popcorn, cadeau, marshmallow en worstje roosteren; enkel geknetter; nieuwe vuurpijl; blazen valt meer op |
| 5 dec | `2a2dd94` | Geknetter opnieuw opgebouwd (stereo, galm, geen zuivere tonen); meer licht in de kamer |
| 5 dec | `d09d9ad` | Geen zwarte beeldjes meer bij het aanpassen van de resolutie |
| 19 dec | `8e7ab11` | Dit overdrachtsdocument, `CLAUDE.md` en de scripts |
| 23 dec | | Blokfluit, kastanjes en de zoomknop |

## Open punten

In volgorde van belang.

### 1. Het geluid klinkt "bit-achtig"

De eigenaar vindt dat het geknetter kunstmatig klinkt, "als een oud computerspelletje".

- **Al gedaan:** het geknetter is volledig berekend (`public/3d/audio.js`). Op 5 december is het herbouwd:
  gefilterde ruisstootjes met twee houtresonanties, in groepjes, stereo verspreid, met een kleine galm
  (ConvolverNode), op voorhand berekend en op normale snelheid afgespeeld. Vroeger zat er vertraagd
  afgespeelde ruis en zuivere sinustonen in, wat echt digitaal klonk.
- **Analyse van twee tv-filmpjes van de eigenaar:** geen oversturing, geen haperingen. De gsm-opname
  (AAC 65 kbps, alles boven 10 kHz weg, stiltes gedempt) is te slecht om de klank te beoordelen.
- **Voorstel dat nog op antwoord wacht:** het berekende geknetter vervangen door een echte opname. Ploffen,
  explosies, sissen en de rest blijven berekend. Gevonden CC0-opnames op Freesound (mp3-voorbeelden van
  128 kbps, die zijn zonder login te downloaden):

  | Opname | Lengte | Grootte |
  | --- | --- | --- |
  | [Aachen_Burning Fireplace Crackling Fire Sounds](https://freesound.org/people/visionear/sounds/501417/) (visionear) | 12 min | 18,5 MB |
  | [The Fireplace 3](https://freesound.org/people/NoOneIsReal/sounds/387128/) (NoOneIsReal) | 1,5 min | 2,2 MB |
  | [crackling_fire_021012](https://freesound.org/people/moxobna/sounds/145774/) (moxobna) | 3 min | 4,8 MB |
  | [fire crackles](https://freesound.org/people/florianreichelt/sounds/563766/) (florianreichelt) | 51 s | 1,2 MB |

  Plan: de mooiste stukken kiezen (geen stemmen, wind of storend geruis), er twee naadloze lussen van
  ±40 en ±50 s van maken (verschillende lengte, zodat je de herhaling niet hoort), omzetten naar AAC of
  Opus (samen ±1 MB) in `public/audio/`, en het volume laten volgen met hoe hard het vuur brandt (zoals
  `crackBed` en `crackBed2` nu). De eigenaar heeft hier nog geen ja op gezegd.

### 2. Prestaties op de Samsung S95

In het eerste tv-filmpje zakte de resolutie stap voor stap (100% → 90% → 80%...). De tv haalt dus geen
vlotte 30 fps op de standaardkwaliteit (1080p, nabewerking, schaduwen). De zwarte flitsen die daarbij
hoorden zijn opgelost, maar het beeld wordt dan wel minder scherp.

- **Nog nodig:** echte cijfers van de tv. Open op de tv het adres met `?debug` erachter. Linksonder staat
  dan bijvoorbeeld `high · 80% resolutie · 27/30 fps (scherm 60 Hz) · 9.1 ms cpu · Q 1.00`. Daar was om
  gevraagd, maar het antwoord is nog niet binnen.
- **Hoe de regeling werkt** (`frame()` onderaan `tv3d.js`): op een tv vast 30 fps (`IS_TV`, aan te passen met
  `?fps=60`). Is het 2 seconden te traag, dan zakt de resolutie met 10% (min. 65%). Loopt het vlot, dan klimt
  ze terug; mislukt dat meteen, dan wacht ze telkens dubbel zo lang. "Te traag" hangt af van de gemeten
  schermverversing (50 Hz geeft hoogstens 25 fps). `Q` regelt apart het aantal deeltjes als de CPU het niet bijhoudt.
- **Ideeën als het GPU-werk te zwaar is:** minder overlappende doorzichtige vlakken (vlammen en rook zijn de
  grootste kost), bloom op lagere resolutie, schaduwen enkel bij weinig beweging, de "medium"-tier (900p).
  Een idee dat besproken maar niet gebouwd is: de tv stuurt haar prestatiecijfers via de WebSocket naar de
  worker, zodat je ze kan uitlezen zonder dat iemand foto's van het scherm moet nemen.

### 3. Kort adres voor de tv

De eigenaar koos voor een kort domein, zodat het intypen op de tv makkelijk is (en het als startpagina
van de Internet-app kan). Er is nog geen naam gekocht. Op 4 december waren vrij: **vuurke.be** (voorkeur:
9 tekens), haardje.be, harveysfire.be, harveysfire.com. Bezet: haardvuur.be, openhaard.be, vuurtje.be, harveys.be.

- Cloudflare verkoopt geen `.be`. Koop die bij een registrar (Combell, one.com, Versio...), voeg het domein
  toe in Cloudflare (gratis plan) en zet de twee nameservers van Cloudflare bij de registrar. Een `.com` kan
  rechtstreeks bij Cloudflare.
- Daarna in `wrangler.jsonc` een custom domain toevoegen, bijvoorbeeld
  `"routes": [{ "pattern": "vuurke.be", "custom_domain": true }]`, en pushen. Cloudflare regelt het certificaat.
- De QR-code gebruikt `location.origin`, die past zich dus vanzelf aan.

### 4. Apple TV

De Apple TV heeft geen browser. Afgesproken aanpak: het beeld via AirPlay sturen vanaf een iPhone, iPad
of Mac (de S95 ondersteunt AirPlay ook rechtstreeks). Open daarvoor op dat toestel het adres met `?tv`
erachter, anders stuurt de pagina een telefoon door naar de bediening. Een knop "Toon de haard op dit
toestel" op de telefoonpagina is voorgesteld maar nog niet gebouwd.

Andere opties die besproken zijn: een klein Android-tv-appje dat enkel de pagina opent (zonder Play Store),
of een HDMI-stick die bij het opstarten meteen de haard toont. Afgeraden: casten vanuit een website (enkel
Chromecast vanuit Chrome op Android) en het vuur als YouTube-stream (seconden vertraging, kost geld).

### 5. Nooit getest

- **Blazen in de microfoon op een echte gsm.** Werkt enkel via https (de live site, niet de lokale test),
  en de gsm vraagt eerst toestemming.
- Alles op de Samsung zelf: enkel via filmpjes van de eigenaar.
- Andere smart-tv's (LG, Philips, Sony) en de 2D-reserveversie op een echte tv.

### 6. Kleinere dingen

- `public/tv.js` (2D-reserve) heeft nog het oude, digitale geluid.
- De blauwige waas boven het vuur in de tv-filmpjes is rook die door de witbalans van de gsm-camera blauw
  lijkt. Op de tv zelf is dat geen fout.

## Testen en controleren

- **Lokaal:** `npm install`, dan `npm run dev` (wrangler op poort 8787, ook bereikbaar vanaf andere toestellen
  op hetzelfde wifi). Tv: `http://<ip>:8787`, telefoon: QR-code scannen.
- **Handige parameters:** `?room=ABCD` (vaste code), `?debug`, `?q=low|medium|high|ultra` (vaste kwaliteit),
  `?fps=60`, `?zoom=2`, `?r=2d`, `?throw=dynamite`, `?tv`. Toetsen: OK/Enter (geluid aan, volledig scherm),
  pijltjes en 1–9/0 (gooien), `b` (blazen), `p` (stok eruit halen), `z` (zoomen). In de console:
  `haardvuur.throwItem('gift', 0, 0.7, 0.3, 'Test')` `haardvuur.zoom(1)`, `haardvuur.state` en `haardvuur.items`.
- **Let op bij testen in een achtergrondtab:** de browser vertraagt dan `requestAnimationFrame`. Dan lijkt het
  traag en hangen gegooide dingen in de lucht. Dat is geen fout in de app.
- **Afbeeldingen voor de telefoon opnieuw renderen:** zie README (studio + `scripts/save-server.mjs`).
- **Tv-filmpjes van de eigenaar analyseren** (zo zijn de zwarte flitsen gevonden): het filmpje in een
  `<video>` laden, beeldje per beeldje (`currentTime` in stappen van 1/30 s) naar een klein canvas tekenen en
  per vakje de helderheid vergelijken met het beeldje ervoor en erna. Een plots donker vlak dat meteen weer
  weg is, is een glitch. Geluid: `decodeAudioData` op het mp4-bestand, dan niveau, pieken, stiltes en een
  spectrogram. Er staat geen ffmpeg op de Mac van de eigenaar, daarom ging het via de browser.

## Valkuilen (lessen uit het bouwen)

- **Het tekenvlak van grootte veranderen wist het.** Gebeurt dat na het tekenen, dan toont de tv één zwart
  beeldje. Daarom loopt elke resize via `requestResize()` en gebeurt ze vlak voor het volgende beeldje.
- **Geen sprongen tussen kwaliteitsniveaus tijdens het spelen:** `applyTier()` hercompileert alle shaders
  (haperen) en bleef daarna laag hangen. Enkel de resolutie wordt geregeld.
- **Deeltjes per seconde rekenen** (`perSec(rate, dt)`), anders geeft 30 fps minder vonken dan 60 fps.
- **Samsung meldt een klein aanraakscherm.** Telefoons herkennen enkel op user agent (`index.html`), anders
  belandt de tv op het invoerscherm.
- **Geluid:** nooit ruis vertraagd afspelen (`playbackRate` < 1 klinkt korrelig) en geen zuivere sinus- of
  driehoekstonen voor knetters. Alles via de limiter, met een plafond op gelijktijdige stemmen (24). Plan
  geluiden op de audioklok (`ac.currentTime`), niet met `setTimeout`.
- **Lampen kosten rekenwerk per pixel.** Er zijn bewust maar drie lampen (twee vuurlampen en een spot met
  schaduw) plus een goedkoop omgevingslicht (`bounce`, warm van onderen, flakkert mee met het vuur).
- **Durable Objects op het gratis plan:** enkel de SQLite-variant (`new_sqlite_classes` in `wrangler.jsonc`).
- **De Worker-naam** in `wrangler.jsonc` moet `harveysfireplace` blijven, gelijk aan die in Cloudflare.
- **Tegenlicht:** objecten vóór het vuur worden donkere silhouetten. Popcorn, eten aan de stok en het ijsblok
  krijgen daarom een beetje eigen licht (emissive), anders zie je ze niet. Bij `burnMaterial` kan dat met `uLit`
  (blokfluit en kastanjes): verkoold blijft het dan gewoon zwart.
- **Zoomen verandert enkel de camera** (`applyView()`), nooit het tekenvlak. Alles wat van de camera afhangt (grootte van de
  vonken, plek van de hittetrilling) staat in die functie. Ingezoomd kost een beeldje ongeveer 10% meer (gemeten op een Mac).
- **De lokale server herstart als je een bestand bewaart.** Herlaad je op dat moment de tv-pagina, dan kan ze op de 2D-reserve
  terugvallen. Gewoon nog eens herladen.

## Een nieuw object toevoegen

1. `public/3d/items.js`: een bouwfunctie voor het 3D-model en een regel in `DEFS` (brandduur, hitte, rook, vonken...).
2. `src/worker.js`: de soort toevoegen aan `KINDS`, anders laat de worker hem niet door.
3. `public/phone.js`: een regel in `KINDS` (label, tabblad, eventueel wachttijd `cool` en `info`).
4. `public/tv3d.js`: speciaal gedrag in `special()` of `land()` als het meer moet doen dan branden.
5. `public/tv.js`: een vervangsoort in `FALLBACK` voor de 2D-versie.
6. `public/dev/studio.js`: een pose, dan de afbeelding renderen naar `public/img/items/<soort>.webp` en `-s.webp`.
7. README bijwerken.

## Werken zonder git

Op de Mac van de eigenaar staat geen git. Alle commits tot nu toe zijn via de GitHub-API gemaakt met
`scripts/push-zonder-git.mjs`: dat stuurt de **volledige** projectmap als één nieuwe commit. Het controleert
eerst of er op GitHub niets nieuws staat sinds de vorige push vanaf die Mac, zodat het geen werk van
iemand anders overschrijft. Wie met gewone git werkt, heeft dat script niet nodig.

## Toegang voor een overnemer

- **GitHub:** de eigenaar voegt je toe als collaborator op `jellenva/haardvuur`. Pushen naar `main` zet het
  automatisch online.
- **Cloudflare:** enkel nodig voor het dashboard (builds, logs, domein koppelen). De eigenaar kan je
  toevoegen als lid van het account.
