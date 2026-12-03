# ICOM IC-M330GE – Online-Simulator

Interaktiver Nachbau des UKW-Seefunkgeräts **ICOM IC-M330GE** nach der mitgelieferten
Bedienungsanleitung (A7420D-1EX, IC-M330E/M330GE, 2017). Reines HTML/CSS/JavaScript,
keine Abhängigkeiten, keine Netzwerkzugriffe – es wird nichts gesendet.

**Live:** https://youri80.github.io/icom-m330-simulator/

## Starten

* **Einzeldatei:** `dist/icom-m330ge-simulator.html` – direkt im Browser öffnen
  (funktioniert auch per `file://`, als Widget oder auf jedem statischen Webspace).
* **Entwicklung:** `index.html` im Projektordner (lädt `assets/*`), z. B.
  `python3 -m http.server 8848`.
* **Bauen:** `python3 build.py` erzeugt die Einzeldatei aus `index.html` + `assets/`.

## Was simuliert wird

| Bereich | Umsetzung |
|---|---|
| Bedienung | Drehknopf (1 s = Ein/Aus, drehen = VOL, 2× drücken = SQL), [16/C] kurz/lang, [MENU], [CLR], [ENT], ◄/►, 4 Softkeys mit Seiten |
| Display | 7-Segment-Kanalanzeige, BUSY/TX, 25 W/1 W, INT, GPS-, Mail- und Umschalt-Icon, STBY/RT:, DW/TW, TAG-Stern, CALL/DUP, Positions- und UTC-Zeile, Softkey-Leiste |
| Kanäle | vollständige INT-Tabelle aus der Anleitung (01–28, 60–88, 19A/B, 20A/B, 78A/B, 79A/B, 31, M1/M2, CH 70), Duplex/Simplex, Niedrigleistungs- und Nur-Empfang-Kanäle, 3-/4-stellige Anzeige |
| Kanalgruppen | INT, ATIS und DSC (deutsche Version) über Radio Settings wählbar, Anzeige im Display, eigener Anrufkanal je Gruppe, CH 70 in der DSC-Gruppe anwählbar |
| Suchlauf | Normal- und Prioritätssuchlauf, TAG-Kanäle, Scan Timer, Pause auf Signal |
| Zweikanalwache | Dual- und Tri-Watch inkl. Blinken von „16“ und Umschalten |
| DSC | MMSI-Registrierung, Notalarm (einfach und mit Ursache), Storno, individuelle Anrufe, Gruppen-, All-Ships- und Testanrufe, Bestätigungen, DSC-Log (30/50 Einträge), Auto-ACK, CH Auto SW, CH-70-Squelch |
| Menü | Radio Settings, Configuration, DSC Settings, GPS, Radio Info mit allen in der Anleitung genannten Punkten |
| Audio | Tasten- und Fehlertöne, DSC-Alarm, Countdown vor dem Notalarm, AquaQuake, empfangenes „Sprachsignal“ |
| Funkverkehr | simulierte Stationen auf 06/09/10/13/16/67/72/77, ein-/ausschaltbar; Trigger für eingehende DSC-Anrufe |

## Bedienhinweise

* Ein-/Ausschalten: Drehknopf 1 s gedrückt halten.
* Drehen: Knopf mit der Maus nach oben/unten ziehen (oder Mausrad darüber) – Lautstärke;
  nach einem Klick auf den Knopf stellt das Ziehen den Squelch ein, ein zweiter Klick schließt.
* MMSI: beim ersten Einschalten tippen – oder oben **MMSI auto** drücken bzw. den Softkey
  **DEMO** im MMSI-Dialog; die manuelle Eingabe bleibt erhalten.
* Kanalgruppe: MENU → Radio Settings → Channel Group (INT / ATIS / DSC). Jede Gruppe hat einen
  eigenen Anrufkanal; in der DSC-Gruppe ist Kanal 70 wählbar.
* Vor dem Notalarm die rote Schutzkappe anklicken, dann [DISTRESS] 3 s halten.
* Tastatur: ↑/↓ Kanal bzw. Auswahl, ←/→ Cursor bzw. Softkey-Seite, Enter = [ENT],
  Esc = [CLR], M = [MENU], Leertaste/P = PTT (halten), Ziffern für die Direkteingabe.

## Lizenz

MIT – siehe [LICENSE](LICENSE). © 2026 Christian Lange.

Der Code ist frei verwendbar, veränderbar und weitergebbar, solange Copyright- und Lizenzhinweis
erhalten bleiben. Es gibt keine Gewährleistung, insbesondere nicht für den Einsatz an Bord.

Nicht von der Lizenz erfasst sind die Marken und das Gerätedesign von Icom: „ICOM", „IC-M330",
„AquaQuake" sind Marken der Icom Inc. Die Bedienungsanleitung selbst ist urheberrechtlich
geschützt, liegt nicht im Repository und wird hier nur als Spezifikation zitiert. Dieses Projekt
ist ein unabhängiger Nachbau zu Lern- und Demonstrationszwecken und steht in keiner Verbindung
zur Icom Inc.

## Dateien

```
index.html            Entwicklungsversion
assets/app.css        Gehäuse, LCD, Tastatur
assets/data.js        Kanaltabelle, Adressen, Texte
assets/audio.js       WebAudio-Engine
assets/radio.js       Zustandsmaschine: Kanäle, Scan/Watch, DSC, Menüs
assets/ui.js          7-Segment-Rendering, Screens, Ereignisse
build.py              Bundling zur Einzeldatei
dist/…                ausgelieferte Einzeldatei (generiert)
docs/index.html       Kopie für GitHub Pages (generiert)
LICENSE               MIT-Lizenz
AGENTS.md             Arbeitsanleitung für Agenten
```
