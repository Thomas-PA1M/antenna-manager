# PA1M Station - Stream Deck-plugin

Broncode van de plugin "PA1M Station" (versie 1.3).

## Inhoud
- `src/plugin.js`  hoofdprogramma: verbinding met de Stream Deck, Antenna Manager-knoppen, tekenen
- `src/flex.js`    verbinding met de FlexRadio (TCP 4992) en de Flex-knoppen
- `com.pa1m.station.sdPlugin/`  de plugin zelf: manifest, instellingenschermen (pi.html, pi_flex.html), pictogrammen
- `harness.mjs`, `harness2.mjs`, `fakeflex.mjs`  tests met een nagebootste Stream Deck en Flex

## Opnieuw bouwen
Nodig: Node.js 20 of nieuwer.

    npm install
    npx esbuild src/plugin.js --bundle --platform=node --target=node20 --format=esm --outfile=com.pa1m.station.sdPlugin/bin/plugin.js --banner:js="import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);"

Daarna de map `com.pa1m.station.sdPlugin` inpakken als zip met de map zelf bovenaan
en de naam `PA1M_Station.streamDeckPlugin` geven. Dubbelklikken installeert hem.

## Standaardadressen
- Node-RED: http://192.168.178.234:1880 (in te stellen bij een Antenna Manager-knop)
- FlexRadio: 192.168.178.210 (in te stellen bij een Flex-knop)

Logboek: `pa1m-station.log` in de pluginmap
(%APPDATA%\Elgato\StreamDeck\Plugins\com.pa1m.station.sdPlugin).
