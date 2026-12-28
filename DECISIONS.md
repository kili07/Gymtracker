# Entscheidungen und offene Punkte

## Entscheidungen
03.11.2026, aus der Projektnotiz übernommen und beim Bauen bestätigt:

- **Eigene PWA, keine Unterseite im Life-Dashboard.** Das Dashboard blendet den Gymtracker nur als Kachel ein. So bleibt der Logger im Studio in einem Griff erreichbar und teilt sich keinen Zustand mit dem Dashboard.
- **Alte Trainingsnotizen über eine Import-Datei, nicht über einen Parser** (geändert 04.11.2026; vorher: kein Import). Die Notizen aus der Notizen-App sind unregelmäßig formatiert, deshalb werden sie einmalig von Hand in eine JSON-Datei mit `meta.kind: "gym-merge"` übertragen (alle Trainings und Übungen; Sätze mit dem, was notiert ist, fehlende Wiederholungen bleiben leer und erscheinen als „–"; der Originaltext steht im Notizfeld). „Alte Trainings hinzufügen" in den Einstellungen fügt sie dazu, ohne etwas zu ersetzen: Übungen werden über den Namen gefunden, Tage mit vorhandenem Training übersprungen (`Core.planMerge`). Die Datei mit den eigenen Trainings liegt nicht im Repo, weil es öffentlich ist. Die Startliste in `SEED` (`core.js`) bleibt mit festen, sprechenden ids.
- **Kein Trainingsplan, keine Routinen.** Training läuft frei je nach Tag. „Heute" beginnt deshalb mit einer leeren Einheit und der Übungsauswahl, nicht mit einem Plan.
- **Kein Backend, kein Sync.** Daten liegen in `localStorage` unter dem einen Schlüssel `gym.v1`. Austausch zwischen Geräten läuft über Backup-Export und -Import, nicht über einen Server.
- **Pausentimer speichert die Endzeit als Zeitstempel** (`db.rest = { endsAt, total }`), er zählt nichts herunter. Ein Countdown in einer Variablen steht still, sobald der Bildschirm ausgeht oder die App in den Hintergrund wandert; aus der Endzeit lässt sich die Restzeit nach dem Aufwachen einfach neu ausrechnen.
- **Drei Übungstypen statt eines Satzschemas:** `weight` (Wdh und kg), `bodyweight` (Wdh, optional Zusatzgewicht) und `time` (Sekunden). Klimmzüge und Deadhang passen sonst in kein sinnvolles Feld, und die Diagramme brauchen je Typ eine andere Kennzahl.
- **1RM nach Epley** (`weight * (1 + reps / 30)`), `epley()` in `core.js`. Eine Formel, in einer Zeile nachvollziehbar, bei den üblichen 3–12 Wdh genau genug. Die Zahl ist als Schätzung ausgewiesen, nicht als Messwert.
- **Standard-Theme dunkel.** Das Studio ist abends und die App wird aus der Hand gelesen.
- **`epley()` gibt bei einer Wiederholung das Gewicht selbst zurück**, statt die Formel anzuwenden. Epley gilt ab zwei Wiederholungen; bei einem Einersatz schriebe sie 3,3 % dazu, die nie gehoben wurden. Eine App, die nicht bewertet, darf keinen Bestwert erfinden.
- **`weekBuckets()` rechnet rückwärts in Kalendertagen (`setDate`), nicht in Millisekunden.** Bei der Umstellung auf Sommerzeit ist eine Woche nur 167 Stunden lang; feste 7 × 86 400 000 ms landen dann am Sonntag 23:00 und damit eine Woche zu weit zurück. Die Folge war, dass eine ganze Woche aus dem Diagramm fiel und ihre Trainings still nicht mitgezählt wurden — in Europe/Berlin die Woche vom 23.03.2026. `tests/core-test.js` prüft das um alle vier Umstellungen 2026 herum.
- **Die Testdaten sind gesät** (`tests/daten.js`, mulberry32): derselbe Aufruf gibt denselben Datensatz, sonst wäre ein roter Test nicht nachstellbar. Die Saat ist über `GYM_SEED=` vor `node tests/core-test.js` umstellbar, weil die Tests sonst unbemerkt an einer einzigen Zufallsfolge hängen — vier von zehn Saaten haben beim ersten Durchlauf einen Test aufgedeckt, der nur mit Saat 42 grün war.
- **In der laufenden Woche ohne Training zeichnet `bars()` keinen Balken**, markiert die Woche an der Beschriftung aber trotzdem. An einem Ruhetag ist also ein markierter, leerer Wochenplatz zu sehen — so gewollt, ein Balken der Höhe 0 wäre von einem sehr kleinen Balken nicht zu unterscheiden.
- **Körpergewicht als eigene Liste `bodyWeights` (06.11.2026), nicht am Training.** Ein Eintrag je Tag (`{date, kg}`, `Core.setBodyWeight` ersetzt statt zu doppeln), damit auch Tage ohne Training oder Nachträge gehen. Die Erinnerung kommt beim Start eines Trainings, nur wenn für heute noch nichts steht, und lässt sich überspringen: Speichern, Überspringen und Abbrechen führen alle weiter zur Übungswahl. Werte unter 20 oder über 400 kg gelten als Tippfehler. Die Karte steht oben im Verlauf und zeigt Wert, Änderung gegen den Eintrag von vor mindestens 30 Tagen und die letzten 30 Einträge, ohne Urteil.
- **Gewichtsschritt 1 kg als vierte Option (06.11.2026)** neben 1,25, 2,5 und 5 kg, für Maschinen mit 1-kg-Stufen.
- **Übungswahl nach Muskelgruppe (06.11.2026).** Unter „Zuletzt genutzt" stehen alle Übungen nach Gruppe, Gruppen und Namen alphabetisch, „Ohne Gruppe" zuletzt (`byGroup()`). Die zuletzt genutzten stehen in ihrer Gruppe noch einmal, sonst wäre eine Gruppe unvollständig. Die Übungsliste nutzt dieselbe Sortierung.
- **Wiederholungs-Vorschläge zum Antippen (06.11.2026).** Unter dem Feld Wdh stehen bis zu acht Zahlen: der vorausgefüllte Wert ±2 und die Wdh von heute und vom letzten Training der Übung, ohne Verlauf 5, 6, 8, 10, 12, 15. Antippen setzt nur den Wert, gespeichert wird weiter über „Speichern", damit ein Fehltipp keinen Satz anlegt.
- **Sheet über der Tastatur (06.11.2026).** Android legt die Tastatur über die Seite, das unten festgemachte Sheet lag mit den Suchtreffern darunter. `wireKeyboard()` liest `visualViewport` und setzt `--kb` (Abstand nach unten) und `--vvh` (sichtbare Höhe), das Sheet rückt hoch und schrumpft. Bewusst nicht `interactive-widget=resizes-content` im Viewport: das schöbe auch die Tableiste bei jeder Eingabe über die Tastatur. In der Übungswahl bleibt das Suchfeld oben stehen (sticky), die Treffer laufen darunter.
- **Bestwerte zeigen, nicht bewerten.** Die App zeigt Verlauf, Höchstwerte und unter jedem Diagramm einen Satz zur Einordnung; sie gibt keine Empfehlung und kein Urteil über ein Training ab.

- 1.5.0: Notiz und Extras werden erst im Beenden-Sheet abgefragt, nicht im laufenden Training. Grund: im Studio zählt nur das Loggen, der Rest störte. Nachträglich ändern geht weiter über das Training im Verlauf.

- **2.0.0 (10.11.2026): Neugestaltung Scheiben** nach Artboard A des Design-Artifacts „PWA Startseiten". Funktionen unverändert, neu ist die Darstellung. Archivo und Big Shoulders Display ersetzen Inter und Space Grotesk.
- **Scheiben-Anzeige als Einstellung je Übung (`plates`), 2.0.0.** Ob ein Gewicht eine Langhantel mit 20-kg-Stange, nur Scheiben (T-Bar) oder eine Maschine ist, steht nicht in den Daten. Deshalb ein Feld je Übung, einstellbar in „Übung bearbeiten". Fehlt es in alten Daten, gibt der Name eine Vorgabe (`Core.platesDefault`: Bankdrücken frei, Squats/Kniebeuge, Kreuzheben → Langhantel; T-Bar → nur Scheiben; sonst keine). Aufteilung je Seite gierig mit möglichst wenig Scheiben (25 bis 1,25 kg); was sich nicht legen lässt, steht nur im Bildtext. Die Grafik ersetzt keinen Wert, die Zahl steht immer daneben.

- **2.1.0 (24.11.2026): Verlauf und Übungen auf einem Bildschirm.** Monatsansicht statt „Sätze je Woche" und der Kennwerte der letzten 30 Tage; die Trainings stehen auf der Unterseite Einheiten, das Körpergewicht bleibt im Verlauf. Übungen als Kacheln je Muskelgruppe statt als lange Liste: 25 und mehr Zeilen passen auf keinen Bildschirm, Kacheln immer. Heute bleibt unverändert.
- **Muskelgruppe einmalig nach dem Namen (2.1.0).** Importierte Übungen hatten keine Gruppe und stünden alle unter „Ohne Gruppe". `normalize()` füllt nur leere Gruppen und nur einmal (`groupsGuessed` in den Daten): Wer eine Gruppe bewusst leert, bekommt sie nicht wieder. Vorhandene Gruppennamen haben Vorrang („Bauch" statt „Rumpf"). Alte Trainings, die später dazukommen, laufen durch dieselben Regeln.

- **2.2.0 (13.12.2026): Startliste mit 43 Standardübungen für Freunde.** Die alte Startliste waren die eigenen Notiz-Namen („Bizeps", „Schulter", „Bauch") und taugt für andere nicht. Neu: übliche Übungen eines Studios in den sieben Gruppen von `groupGuess` (Brust, Rücken, Schultern, Arme, Beine, Rumpf, Griffkraft), Name mit Gerät in Klammern, wo es mehrere Varianten gibt. Bewusst nicht mehr als 43: Jede weitere Übung verlängert die Übungswahl im Training; Seltenes legt man selbst an. Gilt nur für eine neue Installation (`blank()`): Vorhandene Daten und Backups bringen ihre Liste mit, `normalize()` füllt nichts auf, auch keine bewusst geleerte Liste. Die zehn ids der alten Startliste bleiben auf der passenden neuen Übung (z. B. `bank-frei` → Bankdrücken (Langhantel)), damit Testdaten und alte Backups dieselbe Übung treffen. „French Press" und „Stirndrücken" zählen jetzt in `groupGuess` zu Arme.
- **2.3.0 (28.12.2026): „Letztes Mal" und „Bestgewicht" im laufenden Training.** Je Übung die Sätze des letzten Trainings und der schwerste Satz (bei Gleichstand die meisten Wdh), jeweils mit Datum. Das laufende Training zählt nicht mit, damit die Zeile die Marke zeigt, die es zu schlagen gilt. Auch im Satz-Formular, weil es nach der Übungswahl direkt aufgeht und den Block verdeckt.
- **2.3.1 (28.12.2026): „Letztes Mal" zeigt nur den schwersten Satz** (bei Gleichstand die meisten Wdh), nicht mehr alle Sätze.
- **2.4.0 (28.12.2026): Muskelgruppen im Verlauf.** Farbpunkte je Trainingstag, „Zuletzt trainiert" je Muskelgruppe in Tagen, im Trainings-Sheet der beste Satz je Übung groß. Die Punkte liegen auf einem dunklen Streifen, damit dieselben Farben auf Gelb und in beiden Themes lesbar sind; alle Paare mit den Grenzwerten aus `tools/farben.js` geprüft. Eigene Gruppennamen („Bauch", „Bizeps") bekommen die Farbe der passenden Standardgruppe, unbekannte sind grau. Auf Bildschirmen um 700 px Höhe und darunter scrollt der Verlauf dadurch etwas.

## Abweichungen vom Skill
1. **Einstellungen als vierter Tab statt als Sheet.** Das Briefing nennt sie als eigene Ansicht, und Pausenzeit, Übungsverwaltung, Backup und Theme sind zusammen zu viel für ein Sheet. `--tabs` steht deshalb auf 4.
2. **Zahlenfelder sind `type="text"` mit `inputmode="decimal"`** statt `type="number"` mit `step="any"`. Android verwirft bei `type="number"` das deutsche Komma, der Wert kommt leer an. `num()` parst Komma und Punkt gleich, die Tastatur bleibt die Zifferntastatur.
3. **Unbenutzte Vorlage-Bausteine entfernt:** Hero, Metrik-Karte (`.grid2`, `.mcard`), `.meter` und `Charts.gauge()`. Der Gymtracker ist ein Logger ohne Kennzahlen-Dashboard; die Stücke wären toter Code in Dateien, die bei jeder Änderung mitgelesen werden. Welche Bausteine das genau waren, steht in `CLAUDE.md`.
4. **`tools/headless.js` zusätzlich in `tools/`.** Der Skill sieht die Prüf-Schnipsel zum Einfügen in die Browser-Konsole vor. Gebaut wurde der Gymtracker von Hintergrund-Sitzungen ohne Browser-Pane; `headless.js` lässt dieselben Prüfungen (Überlauf, Kontrast, Touch-Ziele, Löschwege, Installieren-Knopf, Zurück-Taste) in Chrome headless über alle Ansichten und Sheets laufen. `node tools/headless.js` und `node tools/headless.js --dialoge`, Voraussetzung ist `python3 -m http.server 8123` im Projektordner. Geht wie der ganze Ordner nicht mit hoch.
5. **Extras um Cardio und Dehnen ergänzt.** In den Notizen stand nur Sauna. Zwei weitere Markierungen kosten nichts und ersparen das Notizfeld für den häufigsten Fall.

Keine Abweichung, nur zur Klarstellung: `core.js` ist eine eigene Datei, weil die Rechenlogik 347 Zeilen hat und damit über der Schwelle von 300 liegt. Sie hat kein DOM, endet mit dem `module.exports`-Zweig und wird von `tests/` in Node geprüft.

6. **Tage der Monatsansicht unter 44 px Höhe auf niedrigen Bildschirmen.** Ab etwa 700 px Höhe sind sie 44 px hoch, bei 600 px in einem Monat mit sechs Wochen 35 px (Breite immer 44 px). Sonst passte der Monat nicht mit dem Körpergewicht auf einen Bildschirm; jeder Tag ist auch über „Einheiten ansehen" erreichbar. Während einer laufenden Pause scrollt der Verlauf auf solchen Geräten um wenige Pixel.

## Offen
Nur am Handy prüfbar:
- [ ] Benachrichtigung „Pause vorbei" erscheint bei **gesperrtem** Handy (Berechtigung wird beim ersten Start des Timers erfragt)
- [ ] Weiterleitung dieser Benachrichtigung an die Garmin-Uhr — hängt an Android und der Garmin-App, von der PWA aus nicht garantiert
- [ ] Screen Wake Lock hält den Bildschirm während eines laufenden Trainings an (`navigator.wakeLock`, in manchen Browsern und bei Energiesparmodus nicht verfügbar)
- [ ] Vibration am Ende der Pause (`navigator.vibrate`, auf iOS nicht vorhanden)
- [ ] Installieren-Knopf erscheint, Chrome schickt das echte `beforeinstallprompt`
- [ ] Animationen laufen flüssig; mit „Bewegung reduzieren" bewegt sich nichts
- [ ] Weichzeichner der unteren Leiste beim Scrollen
- [ ] Übungswahl: bei offener Tastatur sind die Suchtreffer sichtbar (Chrome Android, `visualViewport`)
- [ ] Erinnerung ans Körpergewicht erscheint beim ersten Trainingsstart des Tages und nicht beim zweiten
- [ ] 1.5.0 mit echten Daten: "Bestwert"-Pills auf Heute nicht zu häufig, Muskelgruppen im Verlauf aussagekräftig (importierte Übungen ohne Gruppe zeigen den Namen)

- [ ] 2.1.0: Verlauf und Übungen passen auf das eigene Handy; Suche in Übungen bei offener Tastatur (Treffer enden über der Tastatur)
- [ ] 2.1.0: automatisch zugeordnete Muskelgruppen stimmen (sonst in Übung bearbeiten ändern)
- [ ] 2.0.0: Scheiben-Vorgaben passen zu den eigenen Übungen (sonst in Übung bearbeiten umstellen)
- [ ] 2.2.0: Auf einem Handy ohne Daten (Freund) erscheinen die 43 Übungen; auf dem eigenen Handy bleibt die eigene Liste unverändert

Sonstiges: nichts offen. Geprüft und in Ordnung: Pausenleiste und untere Leiste sitzen
in 375 px exakt aneinander statt übereinander (Pausenleiste 576–636, Tableiste 636–700),
gemessen mit `node tools/headless.js`.
