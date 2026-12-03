# AGENTS.md

Hinweise für KI-Agenten und Menschen, die an diesem Projekt arbeiten.

## Was das ist

Ein funktionaler Nachbau des UKW-Seefunkgeräts **ICOM IC-M330GE** als einzelne HTML-Seite:
Gerät einschalten, MMSI programmieren, Kanäle wählen, Suchlauf/Wachen, DSC-Anrufe senden und
empfangen, Menüs bedienen. Die Bedienungsanleitung `A7420D-1EX` ist die Spezifikation — jedes
dort beschriebene Bedienelement muss etwas tun.

Kein Mockup, kein Framework, kein Backend: reines HTML/CSS/JavaScript ohne Abhängigkeiten,
ohne Netzwerkzugriffe. Es wird nichts gesendet.

## Kommandos

```bash
python3 -m http.server 8848      # Entwicklung: http://127.0.0.1:8848/index.html
python3 build.py                 # baut dist/…html und docs/index.html (GitHub Pages)
```

`dist/` und `docs/` sind **generiert** — niemals direkt bearbeiten, immer `build.py` laufen lassen.
Pages-Quelle im Repo: Branch `main`, Ordner `/docs`.

## Struktur

| Datei | Inhalt |
|---|---|
| `index.html` | Gehäuse-Markup (Gerät, Mikrofon, Karten), lädt `assets/*`; Init-Block mit `id="init"` |
| `assets/data.js` | `CHANNELS`, `CH_ORDER`, `DEFAULT_TAGS`, `ADDRESS_BOOK`, `GROUP_BOOK`, `DISTRESS_NATURES`, `CHARSET`, `TRAFFIC_SOURCES` |
| `assets/audio.js` | `Audio2` – WebAudio: Töne, Rausch-/Sprachsimulation, Alarm, AquaQuake |
| `assets/radio.js` | Zustand `S`, Kanäle, Suchlauf/Wachen, DSC, Menübaum, Szenarien, `tick()` |
| `assets/ui.js` | 7-Segment-Rendering, `viewStby()`/`viewPanel()`, `render()`, Ereignisse, `handleKey()` |
| `assets/app.css` | Gehäuse, LCD, Tasten, Karten |
| `build.py` | Inlining zur Einzeldatei |

Alle Skripte laufen als klassische Skripte im globalen Scope (keine Module, kein Bundler);
`ui.js` darf alles aus `radio.js` aufrufen und umgekehrt.

## Architektur

Ein Zustandsobjekt `S` (in `radio.js`) ist die einzige Wahrheit. **Bildschirme sind Daten**, kein
Markup: `scr({title, rows, sk, sel})` mit Zeilen `{l, r, act, cls, val, edit, rid}` und Softkeys
`{l, fn}`. `viewPanel()` zeichnet alle Bildschirme (Menü, DSC, Editor, Log) mit demselben Renderer;
`viewStby()` ist der einzige Sonderfall, weil das Display dort Felder statt Listen zeigt.

Ablauf einer Tastung: DOM-Ereignis → `handleKey()`/Softkey-`fn` → mutiert `S` → `render()`.
Eingaben im Display laufen über `inputScreen()` (`cs` = erlaubter Zeichensatz, `cur` = Cursor) und
`typeDigit()`/`nav()`/`navH()`.

Timer: `tick()` alle 200 ms (Uhr, GPS-Fix, Verkehr, Suchlauf, PTT-Timeout) aktualisiert nur, wenn
`dynKey()` sich ändert — sonst würde jeder Neuaufbau CSS-Animationen (Blinken) neu starten.

## Rezepte

**Menüpunkt ergänzen** – Zeile in `menuMain()`/`radioSettings()`/`dscSettings()` anhängen:

```js
row('Scan Timer', () => pick('SCAN TIMER', ['Off', 'On'], S.settings.scanTimer, v => S.settings.scanTimer = v), () => S.settings.scanTimer)
```

`row(label, act, rechtsWert)`; `act` fehlt bei reinen Anzeigezeilen, dann ist die Zeile nicht
selektierbar. Auswahlbildschirme immer über `pick()` (markiert den aktuellen Wert mit ●).
**Der rechte Wert muss eine Funktion sein** (`() => …`), kein eingefrorener Ausdruck: `back()` holt
den gemerkten Screen wieder hervor, ein statischer Wert zeigt danach noch die alte Einstellung.

**Softkey-Funktion** – Eintrag in `skDefs()` (Reihenfolge = Reihenfolge auf den Seiten, je 4 sichtbar):

```js
{ l: 'TAG', fn: toggleTag }
```

**Kanal** – in `CHANNELS` (`data.js`) mit `{n, tx, rx, dup|low|rxOnly|dscOnly, name}`. Die
Reihenfolge in `CH_ORDER` ist die Schrittfolge der Kanaltasten; CH 70 wird dort übersprungen.
Namen aus `S.names[ch]` überschreiben `name` aus der Tabelle.

**DSC-Ablauf** – Muster von `sendOtherDsc()`/`incoming()` übernehmen: Sendescreen →
`setTimeout` → Wartescreen → Antwort → `Audio2.alarm(true)` → `stopAlarm()` im Softkey.
Alle Timer mit `S.dsc.timers.push(...)` anlegen, damit `dscClearTimers()` sie beim Abbruch trifft.

**Übung/Szenario** – Eintrag in `SCENARIOS` (`radio.js`) mit `done: () => …`; `checkScenarios()`
läuft nach jedem `render()` und hakt einmalig ab (klebrig über `scenarioState`).

## Invarianten

- **Sprache:** Gerätetexte bleiben englisch (`STBY`, `BUSY`, `RCVD DISTRESS`, `Able to comply`) wie
  am echten Gerät. Erklärender Text außerhalb des Gehäuses ist deutsch.
- **Keine erfundenen Daten.** Frequenzen, IDs und Menüpunkte stammen aus der Anleitung; nicht
  Belegtes weglassen und im README als Lücke nennen (so fehlt die ATIS-Kanalgruppe bewusst).
- **Stromwächter:** Jeder Handler prüft `S.power` (Click-Delegation in `wire()`, `handleKey()`).
  Eine Taste, die bei ausgeschaltetem Gerät ein Menü öffnet, wirkt kaputt.
- **Anzeigefläche ist knapp:** `viewPanel()` zeigt maximal 4 Zeilen (`MAX`) mit Scrollbalken.
  Wer mehr Zeilen braucht, kürzt oder blättert – nie überlaufen lassen, sonst liegt das Menü auf
  der Softkey-Zeile.
- **Größen in Container-Einheiten:** `.radio` und `.lcd` haben `container-type:size`; Innenmaße in
  `cqw`/`cqh`, Positionen im `.bezel` in Prozent. Keine Pixelwerte im Gerät.
- **Drehknopf:** drei Gesten auf einem Element – Ziehen (12 px je Schritt), Mausrad und Klick.
  Beim Ziehen `setPointerCapture` nutzen und den 900-ms-Einschalt-Timer abbrechen, sonst schaltet
  ein schnelles Drehen das Gerät aus.
- **Kanalanzeige** ist `segSVG()` mit `SEG_MAP`/`SEG_RECTS` (kein Font). Unbekannte Zeichen fallen
  auf `.segtext` zurück; `preserveAspectRatio` + `max-width:100%` verhindert Abschneiden bei
  vierstelligen Codes.
- **Zeit komprimieren, aber sagen:** Antworten kommen nach 5–9 s statt Minuten, die
  Notalarm-Wiederholung nach 15 s statt 3,5–4,5 min. Nicht auf Realzeit „korrigieren“.
- `[hidden]` verliert gegen `display:grid/flex` – eigene Regel nötig (`.helpbox[hidden]`).
- `build.py` fügt das JavaScript **vor** `<script id="init">` ein. Wird diese ID umbenannt oder der
  Init-Block verschoben, malt die Seite nur das Gehäuse und initialisiert nie (kein Konsolenfehler).

## Prüfen

Immer mit echtem Browser und echtem Input, nicht durch direkte Funktionsaufrufe:

```python
cdp('Emulation.setDeviceMetricsOverride', width=960, height=1200, deviceScaleFactor=1, mobile=False)
# Klick über getBoundingClientRect + Input.dispatchMouseEvent, dann Zustand lesen:
js("document.querySelector('#scr').innerText")
```

Das Standardfenster ist ~780×380 – Layouturteile daraus sind falsch. Screenshots nur für die Optik;
Pixel mit PIL prüfen, bevor ein vermeintlich zu dunkles Bild „repariert“ wird.

Checkliste vor dem Push: Einschalten → MMSI-Dialog → Kanalwechsel mit CH▲/CH▼ (Richtung!) →
`[16/C]` kurz und lang → HI/LO schaltet 25 W/1 W, ohne das Gerät auszuschalten → Suchlauf mit TAG-Kanälen → Zweikanalwache → individueller DSC-Anruf bis
zur Bestätigung → Notalarm 3 s halten und stornieren → `build.py` → `docs/index.html` prüfen.

## Lizenz

Das Projekt steht unter MIT (`LICENSE`, © 2026 Christian Lange). Neue Quelldateien bekommen in der
ersten Zeile den SPDX-Hinweis:

```
/* SPDX-License-Identifier: MIT | Copyright (c) 2026 Christian Lange | https://github.com/youri80/icom-m330-simulator */
```

Für Python `#` statt `/* */`, für HTML `<!-- … -->`. Die Bedienungsanleitung von Icom ist
urheberrechtlich geschützt und darf nicht ins Repository — auch nicht als PDF oder Screenshot.
Marken- und Designrechte an Gerät und Namen bleiben bei der Icom Inc.; Formulierungen im README
dazu nicht entfernen.

## Grenzen

Simuliert werden Gerät und Funkstrecke, nicht die reale DSC-Infrastruktur: Gegenstationen,
Antworten und belegte Kanäle sind Zufall/Trigger, das GPS ist eine feste Position bei Elba.

Kanalgruppen: `S.group` (INT/ATIS/DSC) steuert die Display-Anzeige, den Kanalsatz (`channelList()`)
und den Anrufkanal je Gruppe (`S.callChs`). Die Anleitung tabelliert nur die INT-Kanäle; die
ATIS-Gruppe nutzt deshalb denselben Kanalsatz (nur die ATIS-Kennung wird protokolliert), und die
DSC-Gruppe unterscheidet sich allein dadurch, dass CH 70 anwählbar ist. Keine erfundenen
Inlandsfrequenzen ergänzen.

Bewusst nicht enthalten: NMEA-Ein-/Ausgänge, AIS-Transponder-Anbindung, echte
Seriennummern-/Versionstexte.
