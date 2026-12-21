"""
AntSelect.py  -  numpad (0-9 en punt)  ->  UDP  ->  Node-RED Antenna Manager

Verschil met de vorige versie:
  * De numpad-cijfers 0-9 worden NIET meer doorgegeven aan N1MM (of een ander
    programma): ze komen dus niet in het call-veld terecht. Alle andere
    toetsen werken gewoon.
  * Toets ingedrukt houden (toetsherhaling) stuurt maar een keer.
  * NumLock uit = numpad werkt weer normaal (handig om het script even
    "uit" te zetten zonder het af te sluiten).
  * Adres en poort via de opdrachtregel; geen foutmeldingen meer bij
    modifiertoetsen (Shift, Ctrl, ...).

Alleen Windows.   Installeren:  pip install pynput
Starten:          python AntSelect.py
                  python AntSelect.py --host 192.168.178.234 --port 12081
Zonder venster:   pythonw AntSelect.py   (snelkoppeling in de map Opstarten)
"""

import argparse
import socket

# Windows virtual-key codes van het numpad (NumLock aan)  ->  cijfer naar Node-RED
KEYMAP = {96: "0", 97: "1", 98: "2", 99: "3",
          100: "4", 101: "5", 102: "6", 103: "7",
          104: "8", 105: "9",          # 8 en 9: ontvangstantenne (RX)
          110: "."}                    # punt: RX-keuze voor focusradio of andere radio

WM_KEYDOWN, WM_KEYUP, WM_SYSKEYDOWN, WM_SYSKEYUP = 0x100, 0x101, 0x104, 0x105
KEY_DOWN = (WM_KEYDOWN, WM_SYSKEYDOWN)
KEY_UP = (WM_KEYUP, WM_SYSKEYUP)


class NumpadFilter:
    """Beslist per toetsgebeurtenis: wat sturen we en moet de toets onderdrukt worden?"""

    def __init__(self, keymap=KEYMAP):
        self.keymap = keymap
        self.held = set()

    def handle(self, msg, vk):
        """Geeft (cijfer of None, onderdrukken ja/nee) terug."""
        if vk not in self.keymap:
            return None, False                 # andere toets: ongemoeid laten

        if msg in KEY_DOWN:
            if vk in self.held:                # toetsherhaling: niet nog eens sturen
                return None, True
            self.held.add(vk)
            return self.keymap[vk], True

        if msg in KEY_UP:
            self.held.discard(vk)

        return None, True


def main():
    parser = argparse.ArgumentParser(description="Numpad -> UDP -> Node-RED")
    parser.add_argument("--host", default="192.168.178.234")
    parser.add_argument("--port", type=int, default=12081)
    args = parser.parse_args()

    from pynput import keyboard            # pas hier: alleen nodig bij echt gebruik

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    numpad = NumpadFilter()

    def win32_event_filter(msg, data):
        digit, suppress = numpad.handle(msg, data.vkCode)

        if digit is not None:
            try:
                sock.sendto(digit.encode(), (args.host, args.port))
                print(f"Ant {digit} verzonden")
            except OSError as e:
                print(f"Verzenden mislukt: {e}")

        if suppress:
            listener.suppress_event()      # niet doorgeven aan N1MM e.d.

        return True

    print(f"Keyboard antenna controller actief -> {args.host}:{args.port}")
    print("NumLock uit = numpad werkt weer normaal.")

    with keyboard.Listener(win32_event_filter=win32_event_filter) as listener:
        listener.join()


if __name__ == "__main__":
    main()
