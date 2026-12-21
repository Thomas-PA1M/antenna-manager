# Antenna Manager for Node-RED

Automatic antenna switching for a two-radio (SO2R) amateur radio station with a FlexRadio, running in Node-RED on a Raspberry Pi with I2C relay boards.

The Antenna Manager follows the frequency of both radios. On every band change it chooses an antenna per radio, avoids conflicts (an antenna can be exclusive to one radio at a time), and switches the stack matches, 1x4 switches and baluns through relays. The operator can override the choice from a numpad, the Node-RED dashboard or a Stream Deck.

Developed and used at PA1M with a FLEX-6600, N1MM+, SmartSDR and AetherSDR. The dashboard and the code comments are in Dutch.

## Features

- **Automatic antenna per band and per radio**, with a preference order and profiles (for example winter, summer, contest).
- **SO2R conflict handling**: an exclusive antenna is never given to both radios; the radio that did not change band keeps its antenna.
- **Manual choice from the numpad**: 0 = AUTO, 1–3 = single antenna, 4–7 = combinations (two or three antennas in parallel; the balun for that band switches on automatically).
- **Receive antennas** per radio on numpad keys 8 and 9 (for example a loop on RX_A), set on the radio with `slice set <n> rxant=…`. The numpad `.` key chooses whether 8 and 9 act on the focus radio or the other radio.
- **Extra relays per frequency range**, for example a matching relay on 3650 kHz or 1865 kHz.
- **Flex USB cables follow the antenna**: for antennas with a CAT USB cable (Ultrabeam, SteppIR) the cable's `source_slice` follows the radio that uses the antenna. It never changes while transmitting.
- **Frequency source**: N1MM+ RadioInfo (UDP). When the logger is silent for 10 s, the frequencies of the Flex slices are used instead.
- **Dashboard**: radio cards, antenna status, buttons, relay overview, and an editor for the configuration file that checks it before saving (and keeps a backup).
- **Stream Deck**: HTTP endpoints under `/am/*` for buttons with live status (see the "Stream Deck (HTTP)" node for all addresses).

## Screenshots

| Antenna dashboard | Relay overview |
|---|---|
| <img src="docs/dashboard.png" width="300" alt="Antenna dashboard with two radios, antenna status, USB cables and buttons"> | <img src="docs/relays.png" width="480" alt="Relay overview per band and antenna"> |

The configuration editor on the dashboard checks the file before it saves it:

<img src="docs/config-editor.png" width="480" alt="Configuration editor">

## Hardware

- Raspberry Pi 4B with Node-RED.
- Up to four XL9535 16-channel relay modules (5 V, I2C), addresses 0x20, 0x21, 0x22 and 0x23 (set with the A0–A2 jumpers on each module).
- I2C bus 1 of the Pi: SDA on GPIO2 (pin 3), SCL on GPIO3 (pin 5), and GND. Enable I2C with `sudo raspi-config` → Interface Options → I2C. `i2cdetect -y 1` should list the boards.
- The Pi's I2C pins work at 3.3 V. Check the logic level of your relay board before you connect it.
- FlexRadio 6000 series on the same network (TCP port 4992).

Relays are named `board-relay`, for example `0x20-13` = board 0x20, relay 13.

## Software

- Node-RED with these palette modules:
  - `node-red-dashboard` (Dashboard 1, tested with 3.6.6)
  - `@isky04/node-red-xl9535` (tested with 0.0.3)
- N1MM+ (or another logger) sending RadioInfo UDP packets to the Pi on port 12063.
- Optional: `AntSelect-Python/AntSelect.py` on the operating PC (Windows only, `pip install pynput`). It sends the numpad keys as UDP packets (one character per packet: `0`–`9` or `.`) to port 12081 and keeps them out of N1MM. Start it with `pythonw AntSelect.py --host <IP of the Pi>`; with NumLock off the numpad works normally again.

## Installation

1. Install the two palette modules above in Node-RED (Menu → Manage palette → Install).
2. Import both flows (Menu → Import):
   - `flows/antenna-manager-flow.json`
   - `flows/i2c-relays-flow.json`
3. Copy `config/antenna-manager.example.json` to the Pi as `/home/pi/.node-red/antenna-manager.json` and adapt it to your antennas and relays.
4. Adapt two values in the flow:
   - node **Standaardconfiguratie**: `CONFIG_PATH`, the path of the configuration file;
   - node **Flex slices (reserve)**: `HOST`, the IP address of your FlexRadio, and `SLICE_RADIO` if your slices are not A = radio 1, B = radio 2.
5. Deploy. The dashboard has the tabs **Antenne**, **Relais** and **Instellingen**.

## Configuration

All station-specific settings are in `antenna-manager.json`: bands, antennas with their relays per band, profiles, baluns and receive antennas. Keys that start with `_` are comments. The example file explains every field. The configuration is checked when it is loaded; on an error the previous configuration stays active and the dashboard shows what is wrong.

## Planned

- **KiwiSDR receive source with AetherSDR.** AetherSDR can use a KiwiSDR as a receive-only antenna for a slice, but the radio does not know it, so the Antenna Manager cannot select it through the Flex API. When AetherSDR offers this over TCI, a KiwiSDR can be added to the `rx` list on the same numpad keys.

## License

MIT, see [LICENSE](LICENSE). Use at your own risk: check your relay wiring before you transmit.

---

## In het kort (Nederlands)

Automatische antenneschakeling voor een SO2R-station met een FlexRadio, in Node-RED op een Raspberry Pi met I2C-relaiskaarten. De Antenna Manager volgt de frequentie van beide radio's via N1MM+ (of anders via de Flex), kiest per band en per radio een antenne, voorkomt dat een exclusieve antenne aan twee radio's tegelijk wordt gegeven, en schakelt de relais. Met de numpad, het dashboard of een Stream Deck kies je zelf. Alle instellingen staan in `antenna-manager.json`.
