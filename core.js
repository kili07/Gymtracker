'use strict';
/* ═══════════════════════════════════════════════════════════════
   Gymtracker: Datenmodell und Auswertung ohne DOM

   Hier steht alles, was sich rechnen lässt, ohne den Bildschirm zu
   kennen: Grundstruktur, Normalisieren fremder Daten, Kennzahlen je
   Übung, Bestwerte, Einordnung. app.js zeichnet, core.js rechnet.
   Dadurch läuft die Auswertung in Node unter Test (tests/core-test.js).

   Aufbau:
   1. Typen, Startliste
   2. Helfer
   3. Grundstruktur und Normalisieren
   4. Ein Satz, eine Einheit
   5. Serien je Übung, Bestwerte
   6. Einordnung, Wochen
   ═══════════════════════════════════════════════════════════════ */

const Core = (() => {

/* ── 1. Typen, Startliste ───────────────────────────────────── */
/** Übungstypen. `weight`: Gewicht und Wdh. `bodyweight`: Wdh, optional
    Zusatzgewicht. `time`: gehaltene Dauer in Sekunden. */
const TYPES = ['weight', 'bodyweight', 'time'];

/* Scheiben-Anzeige je Übung: '' keine (Maschine, Kabel, Kurzhantel),
   'bar' Langhantel mit 20-kg-Stange (eingetragen ist das Gesamtgewicht),
   'load' Scheiben direkt (eingetragen ist das Gewicht auf der einen Seite,
   z. B. T-Bar). Fehlt das Feld in alten Daten, gibt der Name eine Vorgabe;
   danach zählt nur noch, was in der Übung eingestellt ist. */
const PLATES = ['', 'bar', 'load'];
const BAR_KG = 20;
function platesDefault(name) {
  const n = String(name || '').toLowerCase();
  if (/t-?bar/.test(n)) return 'load';
  if (/^bankdrücken frei$|^squats?$|^kniebeuge|kreuzheben|deadlift/.test(n)) return 'bar';
  return '';
}

/** Scheiben je Seite für ein Gewicht, schwerste zuerst. Rest, der sich
    nicht mit Scheiben legen lässt, kommt als `rest` zurück. */
const PLATE_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
function platesFor(weight, mode) {
  if (!(weight > 0) || PLATES.indexOf(mode) < 1) return null;
  let side = mode === 'bar' ? (weight - BAR_KG) / 2 : weight;
  if (side < 0) return null;
  const out = [];
  PLATE_KG.forEach((p) => { while (side >= p - 1e-9) { out.push(p); side = Math.round((side - p) * 1000) / 1000; } });
  return { plates: out, rest: side };
}

/* Startliste für eine neue Installation: die üblichen Übungen eines
   Studios, damit man ab dem ersten Training nur antippt statt tippt.
   Gilt nur, wenn noch keine Daten da sind; vorhandene Daten und Backups
   bringen ihre eigene Liste mit und bleiben, wie sie sind.
   Die ersten zehn ids stammen aus der ersten Startliste und bleiben, damit
   Testdaten und alte Backups dieselbe Übung treffen. `plates` steht nur
   dort, wo der Name allein keine Vorgabe ergibt (platesDefault).
   Die Gruppe muss zu groupGuess(name) passen, das prüft core-test.js. */
const SEED = [
  // Brust
  { id: 'bank-frei',     name: 'Bankdrücken (Langhantel)',        group: 'Brust',      type: 'weight', plates: 'bar' },
  { id: 'schraegbank-kh', name: 'Schrägbankdrücken (Kurzhantel)', group: 'Brust',      type: 'weight' },
  { id: 'bank-gef',      name: 'Bankdrücken (Multipresse)',       group: 'Brust',      type: 'weight' },
  { id: 'brustpresse',   name: 'Brustpresse (Maschine)',          group: 'Brust',      type: 'weight' },
  { id: 'butterfly',     name: 'Butterfly (Maschine)',            group: 'Brust',      type: 'weight' },
  { id: 'cross-fly',     name: 'Cable Crossover (Kabelzug)',      group: 'Brust',      type: 'weight' },
  { id: 'dips',          name: 'Dips',                            group: 'Brust',      type: 'bodyweight' },
  { id: 'liegestuetze',  name: 'Liegestütze',                     group: 'Brust',      type: 'bodyweight' },
  // Rücken
  { id: 'klimmzuege',    name: 'Klimmzüge',                       group: 'Rücken',     type: 'bodyweight' },
  { id: 'latzug',        name: 'Latzug',                          group: 'Rücken',     type: 'weight' },
  { id: 'rudern-kabel',  name: 'Rudern am Kabelzug',              group: 'Rücken',     type: 'weight' },
  { id: 'iso-row',       name: 'Rudern an der Maschine',          group: 'Rücken',     type: 'weight' },
  { id: 'rudern-lh',     name: 'Rudern vorgebeugt (Langhantel)',  group: 'Rücken',     type: 'weight', plates: 'bar' },
  { id: 'rudern-kh',     name: 'Kurzhantelrudern (einarmig)',     group: 'Rücken',     type: 'weight' },
  { id: 't-bar',         name: 'T-Bar-Rudern',                    group: 'Rücken',     type: 'weight' },
  { id: 'kreuzheben',    name: 'Kreuzheben',                      group: 'Rücken',     type: 'weight' },
  { id: 'rueckenstr',    name: 'Rückenstrecker',                  group: 'Rücken',     type: 'bodyweight' },
  // Schultern
  { id: 'schulter',      name: 'Schulterdrücken (Kurzhantel)',    group: 'Schultern',  type: 'weight' },
  { id: 'schulter-lh',   name: 'Schulterdrücken (Langhantel)',    group: 'Schultern',  type: 'weight', plates: 'bar' },
  { id: 'schulter-ma',   name: 'Schulterdrücken (Maschine)',      group: 'Schultern',  type: 'weight' },
  { id: 'seitheben',     name: 'Seitheben (Kurzhantel)',          group: 'Schultern',  type: 'weight' },
  { id: 'face-pulls',    name: 'Face Pulls',                      group: 'Schultern',  type: 'weight' },
  { id: 'rev-fly',       name: 'Reverse Butterfly (Maschine)',    group: 'Schultern',  type: 'weight' },
  // Arme
  { id: 'bizeps',        name: 'Bizepscurls (Kurzhantel)',        group: 'Arme',       type: 'weight' },
  { id: 'bizeps-sz',     name: 'Bizepscurls (SZ-Stange)',         group: 'Arme',       type: 'weight' },
  { id: 'hammercurls',   name: 'Hammercurls',                     group: 'Arme',       type: 'weight' },
  { id: 'trizeps-kabel', name: 'Trizepsdrücken am Kabelzug',      group: 'Arme',       type: 'weight' },
  { id: 'french-press',  name: 'French Press (SZ-Stange)',        group: 'Arme',       type: 'weight' },
  // Beine
  { id: 'kniebeuge',     name: 'Kniebeuge (Langhantel)',          group: 'Beine',      type: 'weight' },
  { id: 'beinpresse',    name: 'Beinpresse',                      group: 'Beine',      type: 'weight' },
  { id: 'beinstrecker',  name: 'Beinstrecker (Maschine)',         group: 'Beine',      type: 'weight' },
  { id: 'beinbeuger',    name: 'Beinbeuger (Maschine)',           group: 'Beine',      type: 'weight' },
  { id: 'rdl',           name: 'Rumänisches Kreuzheben',          group: 'Beine',      type: 'weight' },
  { id: 'ausfall',       name: 'Ausfallschritte (Kurzhantel)',    group: 'Beine',      type: 'weight' },
  { id: 'hip-thrust',    name: 'Hip Thrust (Langhantel)',         group: 'Beine',      type: 'weight', plates: 'bar' },
  { id: 'waden',         name: 'Wadenheben (Maschine)',           group: 'Beine',      type: 'weight' },
  { id: 'adduktoren',    name: 'Adduktoren (Maschine)',           group: 'Beine',      type: 'weight' },
  { id: 'abduktoren',    name: 'Abduktoren (Maschine)',           group: 'Beine',      type: 'weight' },
  // Rumpf
  { id: 'bauch',         name: 'Bauchmaschine',                   group: 'Rumpf',      type: 'weight' },
  { id: 'crunches',      name: 'Crunches',                        group: 'Rumpf',      type: 'bodyweight' },
  { id: 'beinheben',     name: 'Beinheben (hängend)',             group: 'Rumpf',      type: 'bodyweight' },
  { id: 'plank',         name: 'Plank',                           group: 'Rumpf',      type: 'time' },
  // Griffkraft
  { id: 'deadhang',      name: 'Deadhang',                        group: 'Griffkraft', type: 'time' },
];

/* Muskelgruppe nach dem Namen, für importierte Übungen ohne Gruppe. Die
   erste passende Regel zählt, deshalb stehen die engeren oben: „Leg Curl"
   gehört zu Beine, nicht zu Arme, „Upright Row" zu Schultern. „drücken"
   enthält „rücken", deshalb das [^d]. */
const GROUP_RULES = [
  ['Griffkraft', /dead ?hang|griffkraft|gripper|farmer|unterarm|wrist/],
  ['Rumpf', /bauch|crunch|sit-?ups?|plank|beinheben|leg raise|russian twist|rumpf|\bcore\b|\bab[- ]?(roller|wheel)|\babs\b/],
  ['Beine', /bein|squat|kniebeuge|\bleg\b|\blegs\b|wade|calf|ausfallschritt|lunge|hip ?thrust|glute|adduk|abduk|rumänisch|romanian|\brdl\b/],
  ['Arme', /bizeps|biceps|trizeps|triceps|curl|skull|french ?press|stirndrück|push ?down|\barme?\b/],
  ['Schultern', /schulter|shoulder|seitheben|frontheben|lateral raise|overhead|military|über ?kopf|arnold|face ?pull|shrug|upright|aufrechtes rudern|reverse (butterfl|fl)|butterfly reverse/],
  ['Rücken', /(^|[^d])rücken|lat ?zug|lat ?pull|pull ?down|\brows?\b|ruder|klimmz|pull-?ups?|chin-?ups?|t-?bar|kreuzheben|deadlift|hyperext|pull-?over|ziehübung/],
  ['Brust', /brust|bankdr|schrägbank|flachbank|bench|butterfly|\bfl(y|ys|ies|yes?)\b|chest|\bdips?\b|liegest|push-?ups?|cross ?over/],
];
/* Heißt die Gruppe in den eigenen Daten anders, gilt der vorhandene Name:
   sonst stünden „Bauch" und „Rumpf" als zwei Kacheln nebeneinander. */
const GROUP_ALIAS = {
  Rumpf: ['rumpf', 'bauch', 'core'], Beine: ['beine', 'bein'], Arme: ['arme', 'arm'],
  Schultern: ['schultern', 'schulter'], 'Rücken': ['rücken'], Brust: ['brust'], Griffkraft: ['griffkraft', 'griff', 'unterarme'],
};
/** Gruppe zu einem Übungsnamen, '' wenn keine Regel passt. `have`: schon
    benutzte Gruppennamen. */
function groupGuess(name, have) {
  const n = String(name || '').toLowerCase();
  const rule = GROUP_RULES.find((r) => r[1].test(n));
  if (!rule) return '';
  return (have || []).find((g) => GROUP_ALIAS[rule[0]].indexOf(g.toLowerCase()) >= 0) || rule[0];
}

/** Farbplatz einer Muskelgruppe (--mg-… in tokens.css), auch bei eigenem Namen
    wie „Bauch" oder „Bizeps". Unbekannte Gruppen teilen sich 'rest'. Die
    Reihenfolge ist zugleich die der Punkte im Kalender. */
const GROUP_KEYS = { Brust: 'brust', 'Rücken': 'ruecken', Schultern: 'schultern', Arme: 'arme', Beine: 'beine', Rumpf: 'rumpf', Griffkraft: 'griff' };
const GROUP_ORDER = Object.values(GROUP_KEYS).concat('rest');
function groupKey(name) {
  const n = String(name || '').trim().toLowerCase();
  const hit = Object.keys(GROUP_ALIAS).find((g) => GROUP_ALIAS[g].indexOf(n) >= 0) || groupGuess(n);
  return GROUP_KEYS[hit] || 'rest';
}

/* ── 2. Helfer ──────────────────────────────────────────────── */
const fin = (v) => typeof v === 'number' && isFinite(v);
const r2 = (v) => Math.round(v * 100) / 100;

/** Zahl aus fremden Daten: nur positive, endliche Werte, sonst null. */
function posOrNull(v) {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
  return fin(n) && n > 0 ? r2(n) : null;
}

/** Sekunden als m:ss (Pausentimer, Deadhang). Unter einer Minute ohne
    Doppelpunkt, damit „45 s" nicht als „0:45" erscheint. */
function clock(s) {
  if (!fin(s)) return '–';
  s = Math.max(0, Math.round(s));
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}

/** Geschätztes Einermaximum nach Epley. Die Formel gilt ab zwei
    Wiederholungen; bei einer ist das Gewicht selbst schon das Maximum,
    sonst schriebe die Schätzung 3 % dazu, die nie gehoben wurden. */
function epley(weight, reps) {
  if (!fin(weight) || !fin(reps) || weight <= 0 || reps <= 0) return null;
  if (reps <= 1) return r2(weight);
  return r2(weight * (1 + reps / 30));
}

const dayMs = 86400000;
const t0 = (iso) => { const t = Date.parse(iso); return isFinite(t) ? t : 0; };

/* ── 3. Grundstruktur und Normalisieren ─────────────────────── */
/** Frische Grundstruktur. Basis beim Laden und beim Backup-Import, damit
    später ergänzte Felder in alten Daten nicht fehlen. */
function blank() {
  return {
    v: 1,
    exercises: SEED.map((e) => ({                 // {id, name, group, type, archived, plates}
      id: e.id, name: e.name, group: e.group, type: e.type, archived: false,
      plates: PLATES.indexOf(e.plates) >= 0 ? e.plates : platesDefault(e.name),
    })),
    sessions: [],        // {id, date (ISO), end (ISO|null), note, extras[], items[{exerciseId, sets[]}]}
    bodyWeights: [],     // Körpergewicht: {date (ISO), kg}, höchstens ein Eintrag je Tag, neueste zuerst
    settings: {
      restSeconds: 90,   // Pausenlänge nach einem Satz
      weightStep: 1.25,  // Schrittweite der Plus/Minus-Knöpfe in kg
      theme: 'dark',
    },
    active: null,        // id der laufenden Einheit, sonst null
    rest: null,          // laufende Pause: {endsAt (ms), total (s)} – Endzeit, kein Restwert
    lastBackup: null,
    groupsGuessed: true, // leere Muskelgruppen schon einmal nach dem Namen gefüllt
  };
}

/** Ein Satz: je Typ sind andere Felder gefüllt, der Rest bleibt null.
    reps/weight für `weight`, reps/extra für `bodyweight`, seconds für `time`. */
function cleanSet(s) {
  if (!s || typeof s !== 'object') return null;
  const out = {
    reps: posOrNull(s.reps),
    weight: posOrNull(s.weight),
    seconds: posOrNull(s.seconds),
    extra: posOrNull(s.extra),
  };
  // Ein Satz ohne jede Zahl ist kein Satz
  if (out.reps == null && out.seconds == null && out.weight == null && out.extra == null) return null;
  return out;
}

/** Fremden Datensatz (localStorage oder Backup) auf die aktuelle Struktur
    bringen. Object.assign allein reicht nicht: es ersetzt verschachtelte
    Objekte im Ganzen, ein älteres `settings` ohne ein neues Feld würde die
    Vorgabe also löschen statt sie zu ergänzen. Daten haben Vorrang vor
    Vorgabe, kaputte Werte fallen auf die Vorgabe zurück.
    `opts`: { uid, themes } – uid erzeugt fehlende ids. */
function normalize(src, opts) {
  opts = opts || {};
  let seq = 0;
  const uid = opts.uid || (() => 'x' + (++seq) + '-' + Math.random().toString(36).slice(2, 7));
  const themes = opts.themes || ['dark', 'light'];
  const base = blank();
  const d = Object.assign(blank(), src || {});
  delete d.meta;                                  // Kopfdaten des Backups gehören nicht in die Daten

  const s = Object.assign({}, base.settings, (src && src.settings) || {});
  const rest = posOrNull(s.restSeconds);
  s.restSeconds = rest == null ? base.settings.restSeconds : Math.min(900, Math.max(10, Math.round(rest)));
  const step = posOrNull(s.weightStep);
  s.weightStep = step == null ? base.settings.weightStep : Math.min(25, step);
  if (themes.indexOf(s.theme) < 0) s.theme = base.settings.theme;
  d.settings = s;

  const ids = new Set();
  d.exercises = (Array.isArray(d.exercises) ? d.exercises : [])
    .filter((e) => e && typeof e === 'object')
    .map((e) => {
      let id = String(e.id || '').trim() || uid();
      while (ids.has(id)) id = uid();             // doppelte ids trennen, sonst mischen sich Verläufe
      ids.add(id);
      return {
        id,
        name: String(e.name == null ? '' : e.name).trim() || 'Übung',
        group: String(e.group == null ? '' : e.group).trim(),
        type: TYPES.indexOf(e.type) >= 0 ? e.type : 'weight',
        archived: !!e.archived,
        plates: PLATES.indexOf(e.plates) >= 0 ? e.plates : platesDefault(e.name),
      };
    });

  /* Einmalig: leere Gruppen nach dem Namen füllen. Danach steht der Merker in
     den Daten, und eine bewusst geleerte Gruppe bleibt leer. Gelesen wird aus
     `src`: in `d` steht schon die Vorgabe aus blank(). */
  if (!(src && src.groupsGuessed === true)) {
    const have = Array.from(new Set(d.exercises.map((e) => e.group).filter(Boolean)));
    d.exercises.forEach((e) => { if (!e.group) e.group = groupGuess(e.name, have); });
  }
  d.groupsGuessed = true;

  const sids = new Set();
  d.sessions = (Array.isArray(d.sessions) ? d.sessions : [])
    .filter((se) => se && typeof se === 'object')
    .map((se) => {
      let id = String(se.id || '').trim() || uid();
      while (sids.has(id)) id = uid();
      sids.add(id);
      const date = isFinite(Date.parse(se.date)) ? new Date(se.date).toISOString() : new Date().toISOString();
      const items = (Array.isArray(se.items) ? se.items : [])
        .filter((it) => it && typeof it === 'object' && it.exerciseId)
        .map((it) => ({
          exerciseId: String(it.exerciseId),
          sets: (Array.isArray(it.sets) ? it.sets : []).map(cleanSet).filter(Boolean),
        }))
        // Übungen, die es nicht mehr gibt, würden als leere Zeile stehen bleiben
        .filter((it) => ids.has(it.exerciseId));
      return {
        id,
        date,
        end: isFinite(Date.parse(se.end)) ? new Date(se.end).toISOString() : null,
        note: String(se.note == null ? '' : se.note),
        extras: Array.isArray(se.extras) ? se.extras.map(String) : [],
        items,
      };
    })
    .sort((a, b) => t0(b.date) - t0(a.date));     // neueste zuerst, wie die Verlaufsliste

  d.bodyWeights = cleanBodyWeights(d.bodyWeights);

  // Eine laufende Einheit, die es nicht mehr gibt, würde die Ansicht „Heute" blockieren
  if (!d.sessions.some((se) => se.id === d.active)) d.active = null;

  const end = d.rest && posOrNull(d.rest.endsAt);
  d.rest = end ? { endsAt: Math.round(end), total: posOrNull(d.rest.total) || base.settings.restSeconds } : null;
  d.v = 1;
  return d;
}

/** Tag als Schlüssel in Ortszeit: zwei Einträge am selben Tag sind einer,
    egal zu welcher Uhrzeit. */
function dayKey(iso) {
  const d = new Date(iso);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/** Körpergewicht aus fremden Daten: nur 20 bis 400 kg (Tippfehler wie
    „7,5" statt „75" fliegen raus), je Tag nur der jüngste Eintrag,
    neueste zuerst. */
function cleanBodyWeights(list) {
  const byDay = new Map();
  (Array.isArray(list) ? list : []).forEach((b) => {
    if (!b || typeof b !== 'object' || !isFinite(Date.parse(b.date))) return;
    const kg = posOrNull(b.kg);
    if (kg == null || kg < 20 || kg > 400) return;
    const date = new Date(b.date).toISOString();
    const k = dayKey(date);
    const have = byDay.get(k);
    if (!have || t0(date) > t0(have.date)) byDay.set(k, { date, kg: Math.round(kg * 10) / 10 });
  });
  return Array.from(byDay.values()).sort((a, b) => t0(b.date) - t0(a.date));
}

/** Eintrag des Tages, an dem `iso` liegt, sonst null. */
function bodyWeightOn(list, iso) {
  const k = dayKey(iso);
  return (list || []).find((b) => dayKey(b.date) === k) || null;
}

/** Körpergewicht des Tages setzen: ersetzt einen vorhandenen Eintrag
    desselben Tages statt einen zweiten anzulegen. Gibt die neue Liste zurück. */
function setBodyWeight(list, iso, kg) {
  const k = dayKey(iso);
  return cleanBodyWeights((list || []).filter((b) => dayKey(b.date) !== k).concat([{ date: iso, kg }]));
}

/* ── 3b. Alte Trainings dazuladen ──────────────────────────── */
/** Plant das Einfügen alter Trainings (Datei mit meta.kind "gym-merge"),
    ohne `db` zu ändern. Übungen werden über den Namen gefunden, damit
    eigene Übungen wie „Squats" ihren Verlauf behalten; fehlende werden
    angelegt. Eine Übung ohne Sätze bleibt stehen (in den Notizen fehlten
    oft die Zahlen), ein Training ohne Übung nicht. Ein Training an einem
    Tag, an dem schon eines steht, wird übersprungen: so verdoppelt ein
    zweiter Import nichts.
    Rückgabe: { exercises: neu anzulegen, sessions: neu, skipped: Daten } */
function planMerge(db, src, uid) {
  if (!src || !src.meta || src.meta.kind !== 'gym-merge' || !Array.isArray(src.sessions)) {
    throw new Error('Die Datei enthält keine alten Trainings für diese App.');
  }
  const key = (n) => String(n == null ? '' : n).trim().toLowerCase();
  const byName = new Map();
  db.exercises.forEach((e) => { if (!byName.has(key(e.name))) byName.set(key(e.name), e); });
  const meta = new Map();
  (Array.isArray(src.exercises) ? src.exercises : []).forEach((e) => { if (e && e.name) meta.set(key(e.name), e); });
  const newEx = [];
  const groups = Array.from(new Set(db.exercises.map((e) => e.group).filter(Boolean)));
  const exFor = (name) => {
    const k = key(name);
    if (!k) return null;
    if (!byName.has(k)) {
      const m = meta.get(k) || {};
      const e = { id: uid(), name: String(name).trim(), group: String(m.group || '').trim() || groupGuess(name, groups),
        type: TYPES.indexOf(m.type) >= 0 ? m.type : 'weight', archived: false,
        plates: PLATES.indexOf(m.plates) >= 0 ? m.plates : platesDefault(name) };
      byName.set(k, e); newEx.push(e);
    }
    return byName.get(k);
  };
  // Tag als JJJJ-MM-TT in Ortszeit: ein Training gilt als derselbe Tag, egal zu welcher Uhrzeit
  const day = (iso) => { const d = new Date(iso); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const taken = new Set(db.sessions.map((se) => day(se.date)));
  const sessions = [], skipped = [];
  src.sessions.forEach((se) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(se && se.date));
    if (!m) return;
    // Mittag statt Mitternacht, damit keine Zeitzone das Datum auf den Vortag schiebt
    const date = new Date(+m[1], +m[2] - 1, +m[3], 12).toISOString();
    if (taken.has(day(date))) { skipped.push(date); return; }
    const items = [];
    (Array.isArray(se.items) ? se.items : []).forEach((it) => {
      const sets = (Array.isArray(it && it.sets) ? it.sets : []).map(cleanSet).filter(Boolean);
      const e = exFor(it.exercise);
      if (!e) return;
      const have = items.find((x) => x.exerciseId === e.id);
      if (have) have.sets = have.sets.concat(sets); else items.push({ exerciseId: e.id, sets });
    });
    if (!items.length) return;
    taken.add(day(date));
    sessions.push({ id: uid(), date, end: null, note: String(se.note == null ? '' : se.note),
      extras: Array.isArray(se.extras) ? se.extras.map(String) : [], items });
  });
  // Nur Übungen anlegen, die ein übernommenes Training auch nutzt
  const used = new Set();
  sessions.forEach((se) => se.items.forEach((it) => used.add(it.exerciseId)));
  return { exercises: newEx.filter((e) => used.has(e.id)), sessions, skipped };
}

/* ── 4. Ein Satz, eine Einheit ──────────────────────────────── */
/** Volumen eines Satzes in kg: nur bei `weight` sinnvoll, bei
    Körpergewicht fehlt die eigene Masse, bei Zeit gibt es keine Wdh. */
function setVolume(set, type) {
  if (type !== 'weight') return 0;
  return fin(set.reps) && fin(set.weight) ? set.reps * set.weight : 0;
}

/** Zusammenfassung einer Einheit. `types`: id → Typ der Übung. */
function sessionStats(session, types) {
  types = types || {};
  let sets = 0, volume = 0, reps = 0, seconds = 0;
  (session.items || []).forEach((it) => {
    const type = types[it.exerciseId] || 'weight';
    it.sets.forEach((st) => {
      sets++;
      volume += setVolume(st, type);
      if (fin(st.reps)) reps += st.reps;
      if (fin(st.seconds)) seconds += st.seconds;
    });
  });
  const dur = session.end ? Math.max(0, t0(session.end) - t0(session.date)) / 1000 : null;
  return { sets, volume: r2(volume), reps, seconds, exercises: (session.items || []).length, dur };
}

/** Letzter gespeicherter Satz einer Übung, über alle Einheiten hinweg.
    Füllt das Formular vor: erst der letzte Satz von heute, sonst der
    letzte aus dem jüngsten Training mit dieser Übung. `skipId` lässt die
    laufende Einheit weg. */
function lastSet(sessions, exId, skipId) {
  const list = sessions.slice().sort((a, b) => t0(b.date) - t0(a.date));
  for (const se of list) {
    if (skipId && se.id === skipId) continue;
    const it = (se.items || []).find((x) => x.exerciseId === exId);
    if (it && it.sets.length) return { set: it.sets[it.sets.length - 1], date: se.date };
  }
  return null;
}

/* ── 5. Serien je Übung, Bestwerte ──────────────────────────── */
/** Ein Punkt je Einheit, in der die Übung vorkommt, aufsteigend nach Datum.
    - top:  schwerstes Gewicht der Einheit
    - vol:  Volumen (kg) bzw. Gesamt-Wdh bzw. Gesamtzeit
    - rm:   bestes geschätztes 1RM (Epley)
    - reps: meiste Wdh in einem Satz
    - secs: längste gehaltene Dauer */
function exercisePoints(sessions, exId, type) {
  const out = [];
  sessions.slice().sort((a, b) => t0(a.date) - t0(b.date)).forEach((se) => {
    const it = (se.items || []).find((x) => x.exerciseId === exId);
    if (!it || !it.sets.length) return;
    let top = null, rm = null, reps = null, secs = null, vol = 0;
    it.sets.forEach((st) => {
      const w = type === 'bodyweight' ? st.extra : st.weight;
      if (fin(w) && (top == null || w > top)) top = w;
      if (fin(st.reps) && (reps == null || st.reps > reps)) reps = st.reps;
      if (fin(st.seconds) && (secs == null || st.seconds > secs)) secs = st.seconds;
      const e = type === 'weight' ? epley(st.weight, st.reps) : null;
      if (e != null && (rm == null || e > rm)) rm = e;
      if (type === 'weight') vol += setVolume(st, type);
      else if (type === 'bodyweight') vol += fin(st.reps) ? st.reps : 0;
      else vol += fin(st.seconds) ? st.seconds : 0;
    });
    out.push({ t: t0(se.date), date: se.date, id: se.id, sets: it.sets.length, top, rm, reps, secs, vol: r2(vol) });
  });
  return out;
}

/** Bestwerte einer Übung über alle Einheiten, jeweils mit Datum. */
function bests(sessions, ex) {
  const pts = exercisePoints(sessions, ex.id, ex.type);
  const pick = (key) => {
    let best = null;
    pts.forEach((p) => { if (fin(p[key]) && (!best || p[key] > best.v)) best = { v: p[key], date: p.date }; });
    return best;
  };
  let total = 0, setCount = 0;
  pts.forEach((p) => { total += p.vol; setCount += p.sets; });
  return {
    points: pts,
    sessions: pts.length,
    sets: setCount,
    total: r2(total),
    last: pts.length ? pts[pts.length - 1] : null,
    top: pick('top'), rm: pick('rm'), reps: pick('reps'), secs: pick('secs'),
  };
}

/* ── 6. Einordnung, Wochen ──────────────────────────────────── */
/** Punkte eines Zeitraums. `days` = 0 bedeutet „alles". */
function inRange(points, days, now) {
  if (!days) return points.slice();
  const from = (now || Date.now()) - days * dayMs;
  return points.filter((p) => p.t >= from);
}

/** Mittel einer Kennzahl im Zeitraum gegen den Zeitraum davor. Für den
    Satz unter dem Diagramm. Bei „alles" wird die vorhandene Spanne
    halbiert, sonst gäbe es kein „davor". Nur mit mindestens zwei Punkten
    je Hälfte, damit ein einzelnes Training keinen Trend behauptet. */
function trend(points, key, days, now) {
  now = now || Date.now();
  let cutA, cutB;
  if (days) { cutA = now - days * dayMs; cutB = cutA - days * dayMs; }
  else {
    if (!points.length) return null;
    cutB = points[0].t - 1;
    cutA = cutB + (now - cutB) / 2;
  }
  const mean = (lo, hi) => {
    const vs = points.filter((p) => p.t >= lo && p.t < hi && fin(p[key])).map((p) => p[key]);
    return vs.length ? { v: vs.reduce((a, b) => a + b, 0) / vs.length, n: vs.length } : null;
  };
  const cur = mean(cutA, now + 1), prev = mean(cutB, cutA);
  if (!cur || !prev || cur.n < 2 || prev.n < 2) return null;
  const diff = cur.v - prev.v;
  return { cur: r2(cur.v), prev: r2(prev.v), diff: r2(diff), pct: r2((diff / prev.v) * 100), n: cur.n, nPrev: prev.n };
}

/** Montag 00:00 der Woche eines Zeitpunkts (lokale Zeit). */
function weekStart(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** Die letzten `weeks` Wochen als Balken: Trainings, Sätze, Volumen.
    `cur` markiert die laufende Woche (noch nicht fertig, Regel „Unfertiges
    wird nicht bewertet"). */
function weekBuckets(sessions, weeks, types, now) {
  now = now || Date.now();
  const out = [];
  /* Rückwärts in Kalenderwochen, nicht in Millisekunden: die Zeitumstellung
     verschiebt eine Woche um eine Stunde, und 7 × 86400000 ms landen dann im
     Vortag – eine Woche fiele aus der Reihe. */
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(weekStart(now));
    d.setDate(d.getDate() - i * 7);
    d.setHours(0, 0, 0, 0);
    out.push({ start: d.getTime(), sessions: 0, sets: 0, volume: 0, cur: i === 0 });
  }
  const idx = new Map(out.map((b, i) => [b.start, i]));
  sessions.forEach((se) => {
    const i = idx.get(weekStart(t0(se.date)));
    if (i == null) return;
    const st = sessionStats(se, types);
    out[i].sessions++;
    out[i].sets += st.sets;
    out[i].volume = r2(out[i].volume + st.volume);
  });
  return out;
}

/** Ein Monat als Kalender, Wochen ab Montag. `m` zählt ab 0 und darf über
    0–11 hinausgehen. Je Tag die Trainings dieses Tages in Ortszeit, in der
    Reihenfolge des Tages. `lead`: leere Felder vor dem Ersten, `n`: Trainings
    im Monat. Gezählt wird in Kalendertagen, nicht in Millisekunden: an
    Tagen der Zeitumstellung hat ein Tag 23 oder 25 Stunden. */
function monthDays(sessions, y, m) {
  const first = new Date(y, m, 1);
  y = first.getFullYear(); m = first.getMonth();
  const days = [];
  for (let i = 1, len = new Date(y, m + 1, 0).getDate(); i <= len; i++) days.push({ day: i, t: new Date(y, m, i).getTime(), sessions: [] });
  let n = 0;
  sessions.forEach((se) => {
    const d = new Date(se.date);
    if (d.getFullYear() !== y || d.getMonth() !== m) return;
    days[d.getDate() - 1].sessions.push(se);
    n++;
  });
  days.forEach((d) => d.sessions.sort((a, b) => t0(a.date) - t0(b.date)));
  return { y, m, lead: (first.getDay() + 6) % 7, days, n };
}

/** id → Typ, für sessionStats und weekBuckets. */
const typeMap = (exercises) => {
  const m = {};
  (exercises || []).forEach((e) => { m[e.id] = e.type; });
  return m;
};

return {
  TYPES, SEED, PLATES, BAR_KG, platesDefault, platesFor, groupGuess, groupKey, GROUP_ORDER, blank, normalize, cleanSet, planMerge, dayKey,
  cleanBodyWeights, bodyWeightOn, setBodyWeight, clock, epley, posOrNull,
  setVolume, sessionStats, lastSet, exercisePoints, bests,
  inRange, trend, weekStart, weekBuckets, monthDays, typeMap,
};
})();

if (typeof module === 'object' && module.exports) module.exports = Core;
