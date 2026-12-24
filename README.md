# Antenna Manager for Node-RED

Automatic antenna switching for a two-radio (SO2R) amateur radio station with a FlexRadio, running in Node-RED on a Raspberry Pi with I2C relay boards. With two optional relay antenna tuners.

The Antenna Manager follows the frequency of both radios. On every band change it chooses an antenna per radio, avoids conflicts (an antenna can be exclusive to one radio at a time), and switches the stack matches, 1x4 switches and baluns through relays. The operator can override the choice from a numpad, the Node-RED dashboard or a Stream Deck.

Developed and used at PA1M with a FLEX-6600, N1MM+, SmartSDR and AetherSDR. The dashboards, the manuals and the code comments are in Dutch.

## What is in this repository

| Folder | Contents |
|---|---|
| `flows/` | Node-RED flows: Antenna Manager, I2C relays, and the two antenna tuners |
| `config/` | Example configuration for the Antenna Manager and example tuner presets |
| `docs/` | Manuals (PDF, Dutch) and screenshots |
| `AntSelect-Python/` | Numpad-to-UDP script for the operating PC (Windows) |

The Stream Deck plugin "PA1M Station" has its own repository: [pa1m-station-streamdeck](https://github.com/Thomas-PA1M/pa1m-station-streamdeck). The rotor control is in [alfaspid-rotor-control](https://github.com/Thomas-PA1M/alfaspid-rotor-control).

## Features

- **Automatic antenna per band and per radio**, with a preference order and profiles (for example winter, summer, contest).
- **SO2R conflict handling**: an exclusive antenna is never given to both radios; the radio that did not change band keeps its antenna.
- **Manual choice from the numpad**: 0 = AUTO, 1–3 = single antenna, 4–7 = combinations (two or three antennas in parallel; the balun for that band switches on automatically).
- **Receive antennas** per radio on numpad keys 8 and 9 (for example a loop on RX_A), set on the radio with `slice set <n> rxant=…`. The numpad `.` key chooses whether 8 and 9 act on the focus radio or the other radio.
- **Extra relays per frequency range**, for example a matching relay on 3650 kHz or 1865 kHz.
- **Flex USB cables follow the antenna**: for antennas with a CAT USB cable (Ultrabeam, SteppIR) the cable's `source_slice` follows the radio that uses the antenna. It never changes while transmitting.
- **Frequency source**: N1MM+ RadioInfo (UDP). When the logger is silent for 10 s, the frequencies of the Flex slices are used instead.
- **SWR and power while transmitting**: forward power, reflected power and SWR from the Flex meters, on the card of the transmitting radio. If the reported SWR contradicts the forward and reflected power (for example 1.0 with a disconnected antenna), the SWR calculated from those two is shown. With an amplifier in line this is the SWR between the Flex and the amplifier.
- **TX selection**: a TX button per radio card selects the transmit slice (`slice set <n> tx=1`). It is refused while transmitting.
- **Dashboard**: radio cards, antenna status, buttons, relay overview, and an editor for the configuration file that checks it before saving (and keeps a backup).
- **Stream Deck**: HTTP endpoints under `/am/*` for buttons with live status, used by the PA1M Station plugin.

## Screenshots

| Antenna dashboard | Relay overview |
|---|---|
| <img src="docs/dashboard.png" width="300" alt="Antenna dashboard with two radios, antenna status, USB cables and buttons"> | <img src="docs/relays.png" width="480" alt="Relay overview per band and antenna"> |

The configuration editor on the dashboard checks the file before it saves it:

<img src="docs/config-editor.png" width="480" alt="Configuration editor">

## Antenna tuners (optional)

Two relay tuners, each with its own flow, its own KinCony KC868-A16 relay board (controlled over MQTT) and its own dashboard page: an asymmetric tuner for a vertical and a symmetric S-match tuner for an open-wire dipole. SWR and power come from the FLEX-6600's own meters (UDP 4995 and 4996). Features: manual C/L control, presets per frequency, a band map, and an automatic search for the best match.

| Tuner vertical | Tuner open line |
|---|---|
| <img src="docs/tuner-vertical.png" width="380" alt="Tuner Vertical dashboard with relays and presets"> | <img src="docs/tuner-open-line.png" width="380" alt="Tuner Open line dashboard with SWR, TUNE and search"> |

**The automatic search transmits** a low-power carrier (5 W by default) to measure the SWR. Read the tuner manual before you use it.

With the Antenna Manager connected (link nodes "Toestand naar tuners" → "Toestand Antenna Manager"), a tuner follows the radio that the Manager gives its antenna to. Without the tuner flows that link has no target; it does no harm.

## Stream Deck

The Antenna Manager has HTTP endpoints under `/am/*` for Stream Deck buttons with live status. The plugin that uses them, "PA1M Station", is in its own repository: [pa1m-station-streamdeck](https://github.com/Thomas-PA1M/pa1m-station-streamdeck). It also has Flex buttons that work without the Antenna Manager.

## Hardware

- Raspberry Pi 4B with Node-RED.
- Up to four XL9535 16-channel relay modules (5 V, I2C), addresses 0x20, 0x21, 0x22 and 0x23 (set with the A0–A2 jumpers on each module).
- I2C bus 1 of the Pi: SDA on GPIO2 (pin 3), SCL on GPIO3 (pin 5), and GND. Enable I2C with `sudo raspi-config` → Interface Options → I2C. `i2cdetect -y 1` should list the boards.
- The Pi's I2C pins work at 3.3 V. Check the logic level of your relay board before you connect it.
- FlexRadio 6000 series on the same network (TCP port 4992). The Antenna Manager receives the Flex meters on UDP port 4997 of the Pi.
- For the tuners: two KinCony KC868-A16 boards and an MQTT broker (Mosquitto on the Pi).

Relays are named `board-relay`, for example `0x20-13` = board 0x20, relay 13.

## Software

- Node-RED with these palette modules:
  - `node-red-dashboard` (Dashboard 1, tested with 3.6.6)
  - `@isky04/node-red-xl9535` (tested with 0.0.3)
- N1MM+ (or another logger) sending RadioInfo UDP packets to the Pi on port 12063.
- Optional: `AntSelect-Python/AntSelect.py` on the operating PC (Windows only, `pip install pynput`). It sends the numpad keys as UDP packets (one character per packet: `0`–`9` or `.`) to port 12081 and keeps them out of N1MM. Start it with `pythonw AntSelect.py --host <IP of the Pi>`; with NumLock off the numpad works normally again.

## Installation

1. Install the two palette modules above in Node-RED (Menu → Manage palette → Install).
2. Import the flows (Menu → Import):
   - `flows/antenna-manager-flow.json` and `flows/i2c-relays-flow.json`
   - optional: `flows/tuner-vertical-flow.json` and `flows/tuner-open-line-flow.json`
3. Copy `config/antenna-manager.example.json` to the Pi as `antenna-manager.json` and adapt it to your antennas and relays.
4. Adapt the station-specific values (see below).
5. Deploy. The Antenna Manager dashboard has the tabs **Antenne**, **Relais** and **Instellingen**.

The manuals mention one file `Antenna_Manager_compleet_v3.3.json`; here that file is split into `antenna-manager-flow.json` and `i2c-relays-flow.json`. The files `Tuner_Vertical_v3.3.json` and `Tuner_Open_lijn_v3.3.json` in the manuals are `tuner-vertical-flow.json` and `tuner-open-line-flow.json` here.

## Station-specific values

The files are exactly as used at PA1M. Change these values for your own station:

| Where | Value at PA1M |
|---|---|
| Antenna Manager, node **Standaardconfiguratie**: `CONFIG_PATH` | `/home/thomas/.node-red/antenna-manager.json` |
| `antenna-manager.json`: `flex.ip` | Flex `192.168.178.210` |
| Antenna Manager, node **Flex slices (reserve)**: `SLICE_RADIO` | slice A = radio 1, B = radio 2 |
| `antenna-manager.json`: `kabel` | serial numbers of the Flex USB cables |
| Tuner panel, **Instellingen**: IP address of the Flex | Flex `192.168.178.210` |
| Tuner flows: MQTT broker, KC868 UID, preset file paths | broker `192.168.178.234`; UIDs `2805A54F4EA0` (vertical) and `D4E9F46F8A70` (open line) |
| `AntSelect.py`: `--host` | Pi `192.168.178.234` |

## Documentation

All manuals are in Dutch.

- [Antenna Manager – Gebruikershandleiding v3.3](docs/Antenna-Manager-Gebruikershandleiding-v3.3.pdf) (user manual, includes the Stream Deck)
- [Antenna Manager – Technische handleiding v3.3](docs/Antenna-Manager-Technische-Handleiding-v3.3.pdf) (technical manual, includes the plugin)
- [Antennetuners – Gebruikershandleiding v3.3](docs/Antennetuners-Gebruikershandleiding.pdf)
- [Antennetuners – Technische beschrijving v3.3](docs/Antennetuners-Technische-Beschrijving.pdf)

## Changes in v3.3

- SWR, forward and reflected power per radio while transmitting; TX button per radio.
- The IP address of the Flex is now a setting (`flex.ip` in `antenna-manager.json`, and a field on each tuner panel).
- Fixed: clicking the radio that already had the focus emptied the dashboard until the next change.
- Fixed: a slice that was closed and reopened on the same frequency left the radio without band and antenna (only without a logger).
- Tuners: an SWR that contradicts forward and reflected power no longer counts as a good match; version number on the panel.

## Planned

- **KiwiSDR receive source with AetherSDR.** AetherSDR can use a KiwiSDR as a receive-only antenna for a slice, but the radio does not know it, so the Antenna Manager cannot select it through the Flex API. When AetherSDR offers this over TCI, a KiwiSDR can be added to the `rx` list on the same numpad keys. Proposed in AetherSDR [RFC #8085](https://github.com/aethersdr/AetherSDR/issues/8085).

## License

MIT, see [LICENSE](LICENSE). Use at your own risk: check your relay wiring before you transmit.

---

## In het kort (Nederlands)

Automatische antenneschakeling voor een SO2R-station met een FlexRadio, in Node-RED op een Raspberry Pi met I2C-relaiskaarten. De Antenna Manager volgt de frequentie van beide radio's via N1MM+ (of anders via de Flex), kiest per band en per radio een antenne, voorkomt dat een exclusieve antenne aan twee radio's tegelijk wordt gegeven, en schakelt de relais. Met de numpad, het dashboard of een Stream Deck kies je zelf. Daarnaast twee relaistuners met KC868-A16. De Stream Deck-plugin en de rotorbesturing staan in eigen repositories. De handleidingen staan in `docs/`.
