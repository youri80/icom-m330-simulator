/* SPDX-License-Identifier: MIT | Copyright (c) 2026 Christian Lange | https://github.com/youri80/icom-m330-simulator */
/* ============================================================
   IC-M330GE Simulator – Kernlogik
   ============================================================ */

/* ---------------- State ---------------- */
const S = {
  power: false,
  mmsi: null,
  atis: null,
  ch: '16',
  prevCh: '16',
  group: 'INT',
  callChs: { INT: DEFAULT_CALL_CH, ATIS: DEFAULT_CALL_CH, DSC: DEFAULT_CALL_CH },
  hi: true,
  vol: 5,
  sql: 3,
  bl: 7,
  contrast: 5,
  skPage: 0,
  screen: { t: 'stby' },
  stack: [],
  tags: new Set(DEFAULT_TAGS),
  names: {},
  settings: {
    scanType: 'Priority Scan',
    scanTimer: 'Off',
    dualTri: 'Dualwatch',
    chDisplay: '3 Digits',
    chCloseup: 'On',
    favOnMic: 'Off',
    keyBeep: 'On',
    utcOffset: 0,
    autoAckInd: 'Auto (Able)',
    autoAckPos: 'Auto (Able)',
    autoAckPoll: 'Auto',
    autoAckTest: 'Auto',
    chAutoSW: 'Accept',
    ch70sql: 3,
    dataOutput: 'Off',
    alarmSafety: true,
    alarmRoutine: true,
    alarmWarning: true,
    alarmSelfTerm: true,
    alarmDiscrete: true
  },
  scan: { active: false, paused: false, idx: 0, prio: 0 },
  watch: null,
  tx: false,
  txStart: 0,
  overlay: null,
  overlayTimer: null,
  aquaUntil: 0,
  capOpen: false,
  closeup: null,
  closeupTimer: null,
  rtUntil: 0,
  gps: { valid: false, manual: false, lat: 42.4917, lon: 10.1925, fixAt: 0 },
  dsc: {
    draft: null,
    state: 'idle',
    txLog: [],
    rxLog: [],
    unread: false,
    distress: null,
    pending: null,
    timers: []
  },
  userTagged: new Set(),
  traffic: true,
  muted: false,
  events: []
};

/* ---------------- Helpers ---------------- */
const $ = s => document.querySelector(s);
const pad2 = n => String(n).padStart(2, '0');
const chObj = n => CHANNELS.find(c => c.n === String(n)) || CHANNELS[0];
const chIndex = n => CH_ORDER.indexOf(String(n));
const isDscCh = n => String(n) === '70';
const GROUPS = ['INT', 'ATIS', 'DSC'];
/* Kanalsatz der gewählten Gruppe: CH 70 gehört nur zur DSC-Gruppe */
function channelList() {
  return CH_ORDER.filter(n => (S.group === 'DSC' ? true : !isDscCh(n)));
}
function callCh() { return S.callChs[S.group] || DEFAULT_CALL_CH; }
function setGroup(g) {
  if (!GROUPS.includes(g) || g === S.group) return;
  S.group = g;
  if (isDscCh(S.ch) && g !== 'DSC') S.ch = '16';
  if (S.scan.active) stopScan();
  if (S.watch) stopWatch();
  beep();
  logEvent('Kanalgruppe ' + g);
  render();
}
const freq = f => f.toFixed(3);

function chDisplayNum(n) {
  if (S.settings.chDisplay === '4 Digits') {
    const c = chObj(n);
    return c.code || (String(n).length < 3 ? '10' + n : String(n));
  }
  return String(n);
}
function chName(n) {
  if (S.names[n] !== undefined) return S.names[n];
  return chObj(n).name || '';
}
function utcString(off) {
  const d = new Date(Date.now() + off * 3600000);
  return pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
}
function latString() {
  const v = Math.abs(S.gps.lat), deg = Math.floor(v), min = (v - deg) * 60;
  return deg + '\u00B0' + pad2(Math.floor(min)) + (S.gps.lat >= 0 ? 'N' : 'S');
}
function lonString() {
  const v = Math.abs(S.gps.lon), deg = Math.floor(v), min = (v - deg) * 60;
  return deg + '\u00B0' + pad2(Math.floor(min)) + (S.gps.lon >= 0 ? 'E' : 'W');
}
function logEvent(txt) {
  S.events.unshift({ t: utcString(S.settings.utcOffset), txt });
  S.events = S.events.slice(0, 40);
  renderLog();
}

/* ---------------- Funkverkehr / RF ---------------- */
const air = {}; // ch -> { until, strength, who }

function carrierOn(ch) { const a = air[ch]; return !!a && a.until > Date.now(); }
function strength(ch) { const a = air[ch]; return a && a.until > Date.now() ? a.strength : 0; }

function spawnTraffic() {
  if (!S.traffic || !S.power) return;
  TRAFFIC_SOURCES.forEach(src => {
    if (air[src.ch] && air[src.ch].until > Date.now()) return;
    if (Math.random() < 0.012 * src.p) {
      const d = src.dur[0] + Math.random() * (src.dur[1] - src.dur[0]);
      air[src.ch] = { until: Date.now() + d * 1000, strength: 4 + Math.floor(Math.random() * 6), who: src.who };
    }
  });
}

function injectCarrier(ch, secs, who, st) {
  air[ch] = { until: Date.now() + secs * 1000, strength: st || 7, who: who || 'Station' };
}

function rxChannel() {
  if (S.scan.active && !S.scan.paused) return S.ch;
  if (S.watch) {
    if (carrierOn('16')) return '16';
    if (S.watch === 'TW' && carrierOn(callCh())) return callCh();
  }
  return S.ch;
}
function busy() {
  if (!S.power) return false;
  const c = rxChannel();
  return carrierOn(c) && strength(c) >= S.sql;
}

/* ---------------- Screen-Handling ---------------- */
function scr(o) { return Object.assign({ t: 'scr', rows: [], sk: [], sel: 0, title: '' }, o); }

function setScreen(s, push) {
  if (push !== false && S.screen && S.screen.t === 'scr') S.stack.push(S.screen);
  S.screen = s;
  render();
}
function back() {
  if (S.stack.length) { S.screen = S.stack.pop(); render(); }
  else { toStby(); }
}
function toStby() {
  S.screen = { t: 'stby' };
  S.stack = [];
  render();
}

/* ---------------- Softkeys ---------------- */
function skDefs() {
  return [
    { l: 'DISTRESS', fn: distressEntry, cls: 'red' },
    { l: 'OTHER DSC', fn: () => otherDsc() },
    { l: 'SCAN', fn: toggleScan },
    { l: S.settings.dualTri === 'Tri-watch' ? 'TW' : 'DW', fn: toggleWatch },
    { l: 'HI/LO', fn: toggleTxPower },
    { l: 'CHAN', fn: chanKey },
    { l: 'AQUA', fn: aquaKey },
    { l: 'TAG', fn: toggleTag },
    { l: 'NAME', fn: nameEdit },
    { l: 'BKLT', fn: backlightKey },
    { l: 'LOG', fn: logEntry }
  ];
}
function currentSoftkeys() {
  if (S.screen.t === 'stby') {
    const all = skDefs();
    return all.slice(S.skPage * 4, S.skPage * 4 + 4);
  }
  return S.screen.sk || [];
}

/* ---------------- Aktionen ---------------- */
function beep() { if (S.settings.keyBeep === 'On') Audio2.key(); }

function powerOnOff() {
  if (!S.power) {
    S.power = true;
    S.gps.fixAt = Date.now() + 6000;
    S.gps.valid = false;
    Audio2.resume();
    Audio2.countdown();
    if (!S.mmsi) {
      setScreen(scr({
        title: 'MMSI',
        rows: [
          { l: 'Push [ENT] to', cls: 'xl' },
          { l: 'Register your MMSI', cls: 'xl' }
        ],
        onEnt: mmsiInput,
        sk: [
          { l: 'ENT', fn: mmsiInput },
          { l: 'DEMO', fn: mmsiDemo },
          { l: 'SKIP', fn: () => { toStby(); logEvent('MMSI nicht programmiert – DSC gesperrt'); } }
        ]
      }));
    } else {
      toStby();
      logEvent('Gerät eingeschaltet');
    }
  } else {
    powerOff();
  }
}
function powerOff() {
  S.power = false; S.tx = false; S.scan.active = false; S.watch = null;
  S.aquaUntil = 0; Audio2.aqua(false); Audio2.alarm(false); Audio2.setVoice(false); Audio2.setHiss(false);
  S.screen = { t: 'stby' }; S.stack = [];
  dscClearTimers();
  render();
}

function channelStep(dir) {
  if (!S.power) return;
  if (S.scan.active || S.watch) { stopScan(); stopWatch(); }
  const list = channelList();
  let i = list.indexOf(S.ch);
  if (i < 0) i = 0;
  i = (i + dir + list.length) % list.length;
  setChannel(list[i]);
}
function setChannel(n) {
  if (String(n) !== String(S.ch)) S.prevCh = S.ch;
  S.ch = String(n);
  if (carrierOn(S.ch) || S.tx) S.rtUntil = Date.now() + 3000;
  if (S.settings.chCloseup === 'On' && chName(S.ch)) {
    S.closeup = S.ch;
    clearTimeout(S.closeupTimer);
    S.closeupTimer = setTimeout(() => { S.closeup = null; render(); }, 2200);
  }
  beep();
  render();
}
function chanKey() {
  if (S.ch === '16' || S.ch === callCh()) { setChannel(S.prevCh); return; }
  setChannel(S.prevCh);
}
/* [HI/LO]: Sendeleistung 25 W <-> 1 W. Kanäle mit fester Low-Leistung bleiben bei 1 W. */
function toggleTxPower() {
  const c = chObj(S.ch);
  if (c.dscOnly) { Audio2.err(); toast('Kanal 70 ist nur für DSC'); return; }
  if (c.rxOnly) { Audio2.err(); toast('Empfangskanal – kein Senden'); return; }
  if (c.low) { Audio2.err(); toast('Kanal ' + S.ch + ' ist auf 1 W festgelegt'); return; }
  if (!S.power) return;
  S.hi = !S.hi;
  beep();
  render();
}
function toggleTag() {
  if (S.tags.has(S.ch)) S.tags.delete(S.ch); else { S.tags.add(S.ch); S.userTagged.add(S.ch); }
  beep(); render();
}
function toggleWatch() {
  if (S.watch) { stopWatch(); return; }
  if (S.scan.active) stopScan();
  S.watch = S.settings.dualTri === 'Tri-watch' ? 'TW' : 'DW';
  beep(); render();
  logEvent('Zweikanalwache auf CH ' + S.ch + ' gestartet');
}
function stopWatch() { if (S.watch) { S.watch = null; beep(); render(); } }

function toggleScan() {
  if (S.scan.active) { stopScan(); return; }
  if (S.watch) stopWatch();
  if (!S.tags.size) { Audio2.err(); toast('Keine TAG-Kanäle'); return; }
  S.closeup = null;
  S.scan.active = true; S.scan.paused = false; S.scan.idx = 0; S.scan.prio = 0;
  beep();
  logEvent(S.settings.scanType + ' gestartet');
  render();
}
function stopScan() { S.scan.active = false; S.scan.paused = false; beep(); render(); }

function aquaKey() {
  if (Date.now() < S.aquaUntil) return;
  S.aquaUntil = Date.now() + 10000;
  Audio2.aqua(true);
  setTimeout(() => Audio2.aqua(false), 10000);
  render();
}

function backlightKey() {
  const opts = ['7', '6', '5', '4', '3', '2', '1', 'OFF'];
  setScreen(scr({
    title: 'BACKLIGHT',
    rows: opts.map(o => ({ l: 'Level ' + o, r: String(S.bl) === o ? '\u25CF' : '', act: () => { S.bl = o === 'OFF' ? 0 : +o; back(); } })),
    sel: Math.max(0, opts.indexOf(String(S.bl))),
    sk: [{ l: 'EXIT', fn: toStby }]
  }));
}

/* ---------------- Eingabe-Screens ---------------- */
function inputScreen(title, val, cs, opts) {
  const o = opts || {};
  const s = scr({
    title,
    input: true,
    rows: [{ l: o.label || '', val, cs, cur: 0, edit: true }],
    sk: [{ l: 'FIN', fn: () => o.onFin(currentVal()) }, { l: 'EXIT', fn: () => back() }]
  });
  if (o.extraSk) s.sk = s.sk.concat(o.extraSk);
  return s;
}

/* Sonderfunktion: gültige Demo-MMSI setzen (Alternative zur Eingabe) */
function mmsiDemo() {
  const id = '211' + String(Math.floor(Math.random() * 900000) + 100000);
  S.mmsi = id;
  S._mmsiFirst = null;
  Audio2.ok();
  logEvent('MMSI automatisch gesetzt: ' + id);
  const imDialog = ['MMSI', 'MMSI INPUT', 'CONFIRM MMSI'].includes(S.screen.title);
  if (imDialog) {
    setScreen(scr({
      title: '',
      rows: [{ l: 'MMSI Successfully', cls: 'xl' }, { l: 'Registered', cls: 'xl' }, { l: id, cls: 'l' }],
      sk: []
    }), false);
    setTimeout(() => { if (S.power) toStby(); render(); }, 1200);
  } else {
    toast('MMSI ' + id + ' gesetzt');
    render();
  }
  return id;
}
function currentVal() { return S.screen.rows[S.screen.sel].val; }
function setVal(v) { S.screen.rows[S.screen.sel].val = v; }

function mmsiInput() {
  setScreen(inputScreen('MMSI INPUT', '-'.repeat(9), '0123456789', {
    extraSk: [{ l: 'DEMO', fn: mmsiDemo }],
    onFin: v => {
      if (!/^[1-9]\d{8}$/.test(v)) { Audio2.err(); toast('MMSI: 9 Ziffern, erste 1–9'); return; }
      if (S._mmsiFirst && S._mmsiFirst !== v) {
        Audio2.err(); toast('Eingaben stimmen nicht überein');
        S._mmsiFirst = null; back(); return;
      }
      if (!S._mmsiFirst) {
        S._mmsiFirst = v;
        setScreen(inputScreen('CONFIRM MMSI', '-'.repeat(9), '0123456789', {
          onFin: v2 => {
            if (v2 !== S._mmsiFirst) { Audio2.err(); toast('Eingaben stimmen nicht überein'); S._mmsiFirst = null; toStby(); return; }
            S.mmsi = v2; S._mmsiFirst = null;
            Audio2.ok();
            setScreen(scr({ title: '', rows: [{ l: 'MMSI Successfully', cls: 'xl' }, { l: 'Registered', cls: 'xl' }], sk: [] }), false);
            setTimeout(toStby, 1800);
            logEvent('MMSI ' + S.mmsi + ' registriert');
          }
        }), false);
      }
    }
  }));
}

/* ---------------- Menü ---------------- */
function row(l, act, r, cls) { return { l, act, r: r || '', cls: cls || '' }; }
function pick(title, options, cur, apply) {
  const rows = options.map(o => ({
    l: o,
    r: o === cur ? '\u25CF' : '',
    act: () => { apply(o); back(); }
  }));
  setScreen(scr({ title, rows, sel: Math.max(0, options.indexOf(cur)), sk: [{ l: 'EXIT', fn: back }] }));
}
function menuMain() {
  setScreen(scr({
    title: 'MENU',
    rows: [
      row('Distress', distressEdit),
      row('Other DSC', () => otherDsc()),
      row('DSC Log', logMenu),
      row('Radio Settings', radioSettings),
      row('Configuration', configuration),
      row('DSC Settings', dscSettings),
      row('GPS', gpsView),
      row('Radio Info', radioInfo)
    ],
    sk: [{ l: 'EXIT', fn: toStby }]
  }));
}

function radioSettings() {
  setScreen(scr({
    title: 'RADIO SETTINGS',
    rows: [
      row('Scan Type', () => pick('SCAN TYPE', ['Normal Scan', 'Priority Scan'], S.settings.scanType, v => S.settings.scanType = v), () => S.settings.scanType.replace(' Scan', '')),
      row('Scan Timer', () => pick('SCAN TIMER', ['Off', 'On'], S.settings.scanTimer, v => S.settings.scanTimer = v), () => S.settings.scanTimer),
      row('Dual/Tri-watch', () => pick('DUAL/TRI-WATCH', ['Dualwatch', 'Tri-watch'], S.settings.dualTri, v => S.settings.dualTri = v), () => S.settings.dualTri),
      row('Channel Group', () => pick('CHANNEL GROUP', GROUPS, S.group, v => setGroup(v)), () => S.group),
      row('Call Channel', () => channelPicker('CALL CHANNEL', callCh(), v => { S.callChs[S.group] = v; }), () => 'CH ' + callCh()),
      row('FAV Settings', favSettings),
      row('FAV on MIC', () => pick('FAV ON MIC', ['Off', 'On'], S.settings.favOnMic, v => S.settings.favOnMic = v), () => S.settings.favOnMic),
      row('CH Display', () => { pick('CH DISPLAY', ['3 Digits', '4 Digits'], S.settings.chDisplay, v => S.settings.chDisplay = v); }, () => S.settings.chDisplay),
      row('CH Close-up', () => pick('CH CLOSE-UP', ['On', 'Off'], S.settings.chCloseup, v => S.settings.chCloseup = v), () => S.settings.chCloseup)
    ],
    sk: [{ l: 'BACK', fn: back }, { l: 'EXIT', fn: toStby }]
  }));
}
function channelPicker(title, cur, apply) {
  const rows = channelList().filter(n => !isDscCh(n)).map(n => ({
    l: 'CH ' + n + (chName(n) ? '  ' + chName(n) : ''),
    r: n === cur ? '\u25CF' : '',
    act: () => { apply(n); back(); }
  }));
  setScreen(scr({ title, rows, sel: Math.max(0, chIndex(cur)), sk: [{ l: 'BACK', fn: back }] }));
}
function favSettings() {
  setScreen(scr({
    title: 'FAV SETTINGS',
    rows: [
      row('Set All Channels', () => { S.tags = new Set(channelList().filter(n => !isDscCh(n))); back(); }, '', ''),
      row('Clear All Channels', () => { S.tags.clear(); back(); }),
      row('Set Default', () => { S.tags = new Set(DEFAULT_TAGS); back(); })
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function configuration() {
  setScreen(scr({
    title: 'CONFIGURATION',
    rows: [
      row('Backlight', () => backlightKey(), () => S.bl ? String(S.bl) : 'Off'),
      row('Display Contrast', () => pick('CONTRAST', ['1', '2', '3', '4', '5', '6', '7', '8'], String(S.contrast), v => S.contrast = +v), () => String(S.contrast)),
      row('Key Beep', () => pick('KEY BEEP', ['On', 'Off'], S.settings.keyBeep, v => S.settings.keyBeep = v), () => S.settings.keyBeep),
      row('Key Assignment', keyAssignment),
      row('UTC Offset', () => utcPicker(), () => offsetLabel()),
      row('Inactivity Timer', () => pick('INACTIVITY TIMER', ['10 min', '15 min', 'Off'], '10 min', () => {}), '10 min'),
      row('GPS', gpsSettings)
    ],
    sk: [{ l: 'BACK', fn: back }, { l: 'EXIT', fn: toStby }]
  }));
}
function offsetLabel() {
  const off = S.settings.utcOffset;
  return (off >= 0 ? '+' : '\u2212') + pad2(Math.abs(off)) + ':00';
}
function utcPicker() {
  const opts = [];
  for (let h = -12; h <= 12; h++) opts.push((h >= 0 ? '+' : '\u2212') + pad2(Math.abs(h)) + ':00');
  pick('UTC OFFSET', opts, offsetLabel(), v => {
    S.settings.utcOffset = v.startsWith('+') ? +v.slice(1, 3) : -(+v.slice(1, 3));
  });
}
function gpsSettings() {
  setScreen(scr({
    title: 'GPS',
    rows: [
      row('GPS', () => pick('GPS', ['Always On', 'On'], 'Always On', () => {}), 'Always On'),
      row('GLONASS', () => pick('GLONASS', ['On', 'Off'], 'On', () => {}), 'On'),
      row('SBAS', () => pick('SBAS', ['On', 'Off'], 'Off', () => {}), 'Off')
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function keyAssignment() {
  const all = skDefs();
  const rows = all.map((s, i) => row('Softkey ' + (i + 1), null, s.l));
  setScreen(scr({ title: 'KEY ASSIGNMENT', rows, sk: [{ l: 'BACK', fn: back }] }));
}
function dscSettings() {
  setScreen(scr({
    title: 'DSC SETTINGS',
    rows: [
      row('Position Input', positionInput, () => S.gps.manual ? 'MAN' : 'GPS'),
      row('Individual ID', () => idList(ADDRESS_BOOK, 'INDIVIDUAL ID', false)),
      row('Group ID', () => idList(GROUP_BOOK, 'GROUP ID', true)),
      row('Auto ACK', autoAckMenu),
      row('CH Auto SW', () => pick('CH AUTO SW', ['Accept', 'Ignore', 'Manual'], S.settings.chAutoSW, v => S.settings.chAutoSW = v), () => S.settings.chAutoSW),
      row('Data Output', () => pick('DATA OUTPUT', ['Off', 'All Stations', 'Stations List'], S.settings.dataOutput, v => S.settings.dataOutput = v), () => S.settings.dataOutput),
      row('Alarm Status', alarmStatusMenu),
      row('CH 70 SQL Level', () => pick('CH 70 SQL', ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Open'], String(S.settings.ch70sql), v => S.settings.ch70sql = v), () => String(S.settings.ch70sql)),
      row('Self-Test', dscSelfTest)
    ],
    sk: [{ l: 'BACK', fn: back }, { l: 'EXIT', fn: toStby }]
  }));
}
function autoAckMenu() {
  setScreen(scr({
    title: 'AUTO ACK',
    rows: [
      row('Individual ACK', () => pick('INDIVIDUAL ACK', AUTOACK_MODES, S.settings.autoAckInd, v => S.settings.autoAckInd = v), () => S.settings.autoAckInd),
      row('Position ACK', () => pick('POSITION ACK', ['Auto (Able)', 'Manual'], S.settings.autoAckPos, v => S.settings.autoAckPos = v), () => S.settings.autoAckPos),
      row('Polling ACK', () => pick('POLLING ACK', ['Auto', 'Manual'], S.settings.autoAckPoll, v => S.settings.autoAckPoll = v), () => S.settings.autoAckPoll),
      row('Test ACK', () => pick('TEST ACK', ['Auto', 'Manual'], S.settings.autoAckTest, v => S.settings.autoAckTest = v), () => S.settings.autoAckTest)
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function alarmStatusMenu() {
  const keys = [['Safety', 'alarmSafety'], ['Routine', 'alarmRoutine'], ['Warning', 'alarmWarning'], ['Self-Terminate', 'alarmSelfTerm'], ['Discrete', 'alarmDiscrete']];
  setScreen(scr({
    title: 'ALARM STATUS',
    rows: keys.map(([l, k]) => row(l, () => { S.settings[k] = !S.settings[k]; back(); }, () => S.settings[k] ? 'On' : 'Off')),
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function dscSelfTest() {
  setScreen(scr({ title: 'SELF-TEST', rows: [{ l: 'Testing...', cls: 'xl' }], sk: [] }));
  setTimeout(() => {
    setScreen(scr({ title: 'SELF-TEST', rows: [{ l: 'DSC Self Test', cls: 'l' }, { l: 'Result   OK', cls: 'xl' }], sk: [{ l: 'OK', fn: back }] }), false);
    Audio2.ok();
  }, 1400);
}
function radioInfo() {
  setScreen(scr({
    title: 'RADIO INFO',
    rows: [
      { l: 'MMSI', r: S.mmsi || 'Not Registered' },
      { l: 'ATIS ID', r: S.atis || 'Not Registered' },
      { l: 'Version', r: 'SW 1.02' },
      { l: 'GPS', r: 'Ver. 1.00' }
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function gpsView() {
  setScreen(scr({
    title: 'GPS',
    rows: [
      { l: 'LAT', r: S.gps.valid || S.gps.manual ? latString() : 'NO POS' },
      { l: 'LON', r: S.gps.valid || S.gps.manual ? lonString() : 'NO POS' },
      { l: 'UTC', r: S.gps.valid || S.gps.manual ? utcString(S.settings.utcOffset) : 'NO TIME' }
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}

/* Positions-Eingabe */
function positionInput() {
  const lat = S.gps.lat.toFixed(4), lon = S.gps.lon.toFixed(4);
  setScreen(scr({
    title: 'POSITION INPUT',
    input: true,
    rows: [
      { l: 'LAT', val: lat, cs: '0123456789.', cur: 0, edit: true },
      { l: 'LON', val: lon, cs: '0123456789.', cur: 0, edit: true },
      { l: 'UTC', val: utcString(S.settings.utcOffset), cs: '0123456789:', cur: 0, edit: true }
    ],
    sel: 0,
    sk: [{ l: 'FIN', fn: () => {
      const v = S.screen.rows;
      S.gps.lat = parseFloat(v[0].val) || 0;
      S.gps.lon = parseFloat(v[1].val) || 0;
      if (S.gps.lat < 0) {} // Vorzeichen entfällt bei Dezimal-Eingabe
      S.gps.manual = true; S.gps.valid = false;
      S.gps.manualAt = Date.now();
      logEvent('Position manuell gesetzt');
      toStby();
    } }, { l: 'EXIT', fn: back }]
  }));
}

/* ID-Listen */
function idList(list, title, isGroup) {
  const rows = list.map(e => row(e.name, () => idEntry(e, title, isGroup), e.mmsi));
  rows.push(row('ADD', () => idEntry({ mmsi: '', name: '' }, title, isGroup), ''));
  setScreen(scr({ title, rows, sel: 0, sk: [{ l: 'BACK', fn: back }] }));
}
function idEntry(entry, title, isGroup) {
  setScreen(scr({
    title: title + ' ID',
    rows: [
      { l: 'MMSI', r: entry.mmsi || '---------' },
      { l: 'Name', r: entry.name || '----------' }
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}

/* ---------------- DSC: Senden ---------------- */
function otherDsc() {
  if (!S.mmsi) { Audio2.err(); toast('Keine MMSI programmiert'); return; }
  if (!S.dsc.draft) S.dsc.draft = { type: 'Individual Call', addr: '', addrName: '', cat: 'Routine', ch: '72' };
  const d = S.dsc.draft;
  setScreen(scr({
    title: 'OTHER DSC',
    rows: [
      row('Type', () => pick('MESSAGE TYPE', CALL_TYPES, d.type, v => { d.type = v; }), () => d.type.replace(' Call', '')),
      row('Address', () => addressPick(), () => d.addrName || d.addr || '- - -'),
      row('Category', () => pick('CATEGORY', CATEGORIES, d.cat, v => d.cat = v), () => d.cat),
      row('Channel', () => channelPicker('CHANNEL', d.ch, v => d.ch = v), () => 'CH ' + d.ch)
    ],
    sk: [{ l: 'CALL', fn: sendOtherDsc }, { l: 'EXIT', fn: toStby }]
  }));
}
function addressPick() {
  const d = S.dsc.draft;
  const opts = ADDRESS_BOOK.map(e => e.mmsi + '  ' + e.name)
    .concat(GROUP_BOOK.map(e => e.mmsi + '  ' + e.name))
    .concat(['Manual Input']);
  const cur = d.addr ? d.addr + '  ' + (d.addrName || '') : '';
  setScreen(scr({
    title: 'ADDRESS',
    rows: opts.map(o => row(o, () => {
      if (o === 'Manual Input') {
        setScreen(inputScreen('ADDRESS INPUT', '-'.repeat(9), '0123456789', {
          onFin: v => {
            if (!/^\d{9}$/.test(v)) { Audio2.err(); toast('9 Ziffern erforderlich'); return; }
            S.dsc.draft.addr = v; S.dsc.draft.addrName = '';
            back(); back();
          }
        }));
      } else {
        const m = o.slice(0, 9);
        const found = ADDRESS_BOOK.concat(GROUP_BOOK).find(e => e.mmsi === m);
        S.dsc.draft.addr = m;
        S.dsc.draft.addrName = found ? found.name : '';
        back();
      }
    }, o.startsWith(cur.slice(0, 9)) && cur ? '\u25CF' : '')),
    sk: [{ l: 'BACK', fn: back }]
  }));
}

function sendOtherDsc() {
  const d = S.dsc.draft;
  if (!d.addr) { Audio2.err(); toast('Keine Adresse gewählt'); return; }
  if (d.type !== 'Individual Call' && d.type !== 'Test Call' && !d.addr.startsWith('0')) {
    Audio2.err(); toast('Gruppen-ID beginnt mit 0'); return;
  }
  dscClearTimers();
  const txEntry = { type: d.type, to: d.addrName || d.addr, mmsi: d.addr, ch: d.ch, cat: d.cat, t: utcString(S.settings.utcOffset) };
  S.dsc.txLog.unshift(txEntry); S.dsc.txLog = S.dsc.txLog.slice(0, 30);

  const label = d.type.replace(' Call', '') + ' Call';
  setScreen(scr({ title: 'DSC', rows: [{ l: 'Transmitting', cls: 'xl' }, { l: label, cls: 'xl' }], sk: [] }), false);
  logEvent('DSC ' + label + ' an ' + (d.addrName || d.addr));

  S.dsc.timers.push(setTimeout(() => {
    if (d.type === 'Test Call') {
      setScreen(scr({ title: 'DSC', rows: [{ l: 'Transmitting', cls: 'xl' }, { l: 'Test Call', cls: 'xl' }], sk: [] }), false);
      S.dsc.timers.push(setTimeout(() => {
        if (S.settings.autoAckTest === 'Auto') return;
      }, 100));
    }
    // warten auf ACK
    setScreen(scr({
      title: 'DSC',
      rows: [
        { l: 'Waiting for ACK', cls: 'xl blink' },
        { l: d.addrName || d.addr, cls: 'l' },
        { l: 'CH ' + d.ch + '   ' }, { l: d.cat }
      ],
      sk: [{ l: 'CANCEL', fn: () => { dscClearTimers(); toStby(); logEvent('DSC-Anruf abgebrochen'); } }]
    }), false);

    // Partner antwortet
    const reply = 5000 + Math.random() * 4000;
    S.dsc.timers.push(setTimeout(() => {
      Audio2.alarm(true);
      const okAck = d.type !== 'Test Call' || true;
      const entry = { type: 'Individual ACK', from: d.addrName || d.addr, mmsi: d.addr, ch: d.ch, t: utcString(S.settings.utcOffset), unread: true };
      S.dsc.rxLog.unshift(entry); S.dsc.unread = true;
      setScreen(scr({
        title: 'INDIVIDUAL ACK',
        rows: [
          { l: 'Able to comply', cls: 'xl' },
          { l: d.addrName || d.addr, cls: 'l' },
          { l: 'Voice CH ' + d.ch, cls: 'l' }
        ],
        sk: [{ l: 'ALARM OFF', fn: stopAlarm, cls: 'hot' }, { l: 'STBY', fn: () => { stopAlarm(); setChannel(d.ch === '70' ? '16' : d.ch); toStby(); } }]
      }), false);
      logEvent('ACK von ' + (d.addrName || d.addr) + ' – Sprachkanal CH ' + d.ch);
      checkScenarios();
    }, reply));
  }, 2200));
}

/* ---------------- DSC: Notalarm ---------------- */
function distressEntry() {
  if (!S.mmsi) { Audio2.err(); toast('Keine MMSI programmiert'); return; }
  S.capOpen = true;
  S.dsc.draftNature = S.dsc.draftNature || 'Undesignated';
  distressEdit();
}
function distressEdit() {
  setScreen(scr({
    title: 'DISTRESS',
    rows: [
      { l: 'Nature', r: () => S.dsc.draftNature, cls: 'sel' },
      { l: 'Position', r: () => (S.gps.valid || S.gps.manual) ? latString() + '  ' + lonString() : '--', act: positionInput },
      { l: 'UTC', r: () => (S.gps.valid || S.gps.manual) ? utcString(S.settings.utcOffset) : '--:--' },
      { l: 'Hold [DISTRESS] 3 sec. to send', cls: 'dim' }
    ],
    sel: 0,
    sk: [
      { l: 'NATURE', fn: () => pick('NATURE OF DISTRESS', DISTRESS_NATURES, S.dsc.draftNature, v => S.dsc.draftNature = v) },
      { l: 'POS', fn: positionInput },
      { l: 'EXIT', fn: toStby }
    ]
  }));
  S.distressArmed = true;
}

function sendDistress(quick) {
  dscClearTimers();
  const nature = quick ? 'Undesignated' : (S.dsc.draftNature || 'Undesignated');
  S.dsc.distress = { active: true, nature, acked: false, repeatAt: Date.now() + 15000, everFired: true };
  S.dsc.capOpen = false;
  const entry = { type: 'Distress', to: 'All Stations', mmsi: 'ALL', ch: '16', nature, t: utcString(S.settings.utcOffset) };
  S.dsc.txLog.unshift(entry);
  logEvent('NOTALARM gesendet (CH 70) – ' + nature);

  setScreen(scr({ title: 'DISTRESS', rows: [{ l: 'Transmitting', cls: 'xl' }, { l: 'Distress Alert', cls: 'xl' }], sk: [] }), false);

  S.dsc.timers.push(setTimeout(() => {
    setScreen(scr({
      title: 'DISTRESS',
      rows: [
        { l: 'Waiting for ACK', cls: 'xl blink' },
        { l: nature, cls: 'l' },
        { l: (S.gps.valid || S.gps.manual) ? latString() + ' ' + lonString() : 'NO POSITION', cls: 'l' },
        { l: 'Repeat in 00:15', cls: 'dim', rid: 'repeat' }
      ],
      sk: [
        { l: 'CANCEL', fn: distressCancel },
        { l: 'RESEND', fn: () => sendDistress(false) },
        { l: 'PAUSE', fn: () => { if (S.dsc.distress) S.dsc.distress.paused = true; toast('Wiederholung pausiert'); } },
        { l: 'INFO', fn: distressInfo }
      ]
    }), false);
    checkScenarios();
  }, 2600));

  // Wiederholung alle ~15 s (real 3,5–4,5 min)
  const repeat = () => {
    if (!S.dsc.distress || !S.dsc.distress.active || S.dsc.distress.acked) return;
    if (!S.dsc.distress.paused) { Audio2.countdown(); }
    S.dsc.timers.push(setTimeout(repeat, 15000));
  };
  S.dsc.timers.push(setTimeout(repeat, 15000));
}

function distressAck(from) {
  if (!S.dsc.distress) S.dsc.distress = { active: true, nature: 'Undesignated', everFired: true };
  S.dsc.distress.acked = true;
  Audio2.alarm(true);
  const entry = { type: 'Distress ACK', from: from || 'Küstenfunkstelle', mmsi: '211000120', t: utcString(S.settings.utcOffset), unread: true };
  S.dsc.rxLog.unshift(entry); S.dsc.unread = true;
  setChannel('16');
  setScreen(scr({
    title: 'DISTRESS ACK',
    rows: [
      { l: 'Distress ACK', cls: 'xl' },
      { l: (from || 'RESCUE COORDINATION'), cls: 'l' },
      { l: 'CH 16 selected', cls: 'l' }
    ],
    sk: [
      { l: 'ALARM OFF', fn: stopAlarm, cls: 'hot' },
      { l: 'STBY', fn: () => { stopAlarm(); toStby(); } },
      { l: 'HIST', fn: distressInfo },
      { l: 'INFO', fn: distressInfo }
    ]
  }), false);
  logEvent('Notalarm-Bestätigung empfangen');
  checkScenarios();
}
function distressInfo() {
  const d = S.dsc.distress || {};
  setScreen(scr({
    title: 'DISTRESS INFO',
    rows: [
      { l: 'Nature', r: d.nature || '-' },
      { l: 'Position', r: latString() + ' ' + lonString() },
      { l: 'UTC', r: utcString(S.settings.utcOffset) },
      { l: 'Nature of distress / position / time', cls: 'dim' }
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function distressCancel() {
  setScreen(scr({
    title: 'DISTRESS CANCEL',
    rows: [
      { l: 'Transmit Distress', cls: 'l' },
      { l: 'Cancel?', cls: 'l' },
      { l: 'Send cancel if sent by mistake.', cls: 'dim' }
    ],
    sk: [{ l: 'CONTINUE', fn: () => {
      setScreen(scr({ title: 'DISTRESS CANCEL', rows: [{ l: 'Transmitting', cls: 'xl' }, { l: 'Distress Cancel', cls: 'xl' }], sk: [] }), false);
      S.dsc.txLog.unshift({ type: 'Distress Cancel', to: 'All Stations', mmsi: 'ALL', ch: '16', t: utcString(S.settings.utcOffset) });
      if (S.dsc.distress) S.dsc.distress.active = false;
      setTimeout(() => {
        setChannel('16');
        setScreen(scr({
          title: 'DISTRESS CANCEL',
          rows: [
            { l: 'Say on CH 16:', cls: 'l' },
            { l: '"SILENCE MAYDAY"', cls: 'xl' },
            { l: 'Reason for cancel', cls: 'dim' }
          ],
          sk: [{ l: 'FINISH', fn: () => {
            setScreen(scr({ title: 'DISTRESS CANCEL', rows: [{ l: 'Terminate the', cls: 'xl' }, { l: 'procedure.', cls: 'xl' }], sk: [{ l: 'STBY', fn: toStby }] }), false);
          } }]
        }), false);
      }, 1800);
      logEvent('Notalarm-Storno gesendet');
    } }, { l: 'BACK', fn: back }]
  }));
}
function stopAlarm() { Audio2.alarm(false); }

/* ---------------- DSC: Empfang ---------------- */
function incoming(kind) {
  dscClearTimers();
  const coast = ADDRESS_BOOK[0 + Math.floor(Math.random() * 3)];
  const ship = ADDRESS_BOOK[3 + Math.floor(Math.random() * 3)];
  let s;
  if (kind === 'distress') {
    const e = { type: 'Distress', from: 'SY VITA', mmsi: '244660127', nature: 'Undesignated', ch: '16', t: utcString(S.settings.utcOffset), unread: true };
    S.dsc.rxLog.unshift(e); S.dsc.unread = true;
    Audio2.alarm(true);
    s = scr({
      title: 'RCVD DISTRESS',
      rows: [
        { l: 'SY VITA', cls: 'xl blink' },
        { l: '244660127  Undesignated', cls: 'l' },
        { l: '42\u00B047N 10\u00B018E  CH 16', cls: 'l' }
      ],
      sk: [
        { l: 'ALARM OFF', fn: () => { stopAlarm(); incomingActions('distress'); }, cls: 'hot' },
        { l: 'ACPT', fn: () => { stopAlarm(); setChannel('16'); toStby(); logEvent('Notalarm angenommen – CH 16'); } },
        { l: 'IGN', fn: () => { stopAlarm(); toStby(); } }
      ]
    });
    logEvent('Eingehender NOTALARM von SY VITA');
  } else if (kind === 'individual') {
    const e = { type: 'Individual', from: ship.name, mmsi: ship.mmsi, ch: '72', cat: 'Routine', t: utcString(S.settings.utcOffset), unread: true };
    S.dsc.rxLog.unshift(e); S.dsc.unread = true;
    Audio2.alarm(true);
    s = scr({
      title: 'RCVD INDIVIDUAL',
      rows: [
        { l: ship.name, cls: 'xl blink' },
        { l: ship.mmsi, cls: 'dim' },
        { l: 'Routine  CH 72', cls: 'l' }
      ],
      sk: [
        { l: 'ALARM OFF', fn: () => { stopAlarm(); incomingActions('individual', ship); }, cls: 'hot' },
        { l: 'ACPT', fn: () => { stopAlarm(); answerIndividual(ship); } },
        { l: 'IGN', fn: () => { stopAlarm(); toStby(); logEvent('Anruf ignoriert'); } }
      ]
    });
    logEvent('Eingehender individueller Anruf von ' + ship.name);
  } else if (kind === 'group') {
    const e = { type: 'Group', from: GROUP_BOOK[0].name, mmsi: GROUP_BOOK[0].mmsi, ch: '72', t: utcString(S.settings.utcOffset), unread: true };
    S.dsc.rxLog.unshift(e); S.dsc.unread = true;
    Audio2.alarm(true);
    s = scr({
      title: 'RCVD GROUP',
      rows: [
        { l: GROUP_BOOK[0].name, cls: 'xl blink' },
        { l: GROUP_BOOK[0].mmsi, cls: 'dim' },
        { l: 'Routine  CH 72', cls: 'l' }
      ],
      sk: [
        { l: 'ALARM OFF', fn: () => { stopAlarm(); incomingActions('group'); }, cls: 'hot' },
        { l: 'ACPT', fn: () => { stopAlarm(); setChannel('72'); toStby(); } },
        { l: 'IGN', fn: () => { stopAlarm(); toStby(); } }
      ]
    });
    logEvent('Gruppenanruf empfangen');
  } else if (kind === 'allships') {
    Audio2.alarm(true);
    S.dsc.rxLog.unshift({ type: 'All Ships', from: 'HAMBURG RADIO', mmsi: '211000250', ch: '16', t: utcString(S.settings.utcOffset), unread: true });
    s = scr({
      title: 'RCVD ALL SHIPS',
      rows: [
        { l: 'HAMBURG RADIO', cls: 'xl blink' },
        { l: '211000250', cls: 'dim' },
        { l: 'Safety  CH 16', cls: 'l' }
      ],
      sk: [
        { l: 'ALARM OFF', fn: () => { stopAlarm(); incomingActions('allships'); }, cls: 'hot' },
        { l: 'ACPT', fn: () => { stopAlarm(); setChannel('16'); toStby(); } },
        { l: 'IGN', fn: () => { stopAlarm(); toStby(); } }
      ]
    });
    logEvent('Anruf an alle Schiffe empfangen');
  } else if (kind === 'test') {
    Audio2.alarm(true);
    s = scr({
      title: 'RCVD TEST CALL',
      rows: [
        { l: coast.name, cls: 'xl blink' },
        { l: coast.mmsi, cls: 'dim' },
        { l: 'Test call', cls: 'l' }
      ],
      sk: [
        { l: 'ALARM OFF', fn: () => { stopAlarm(); testAck(coast); }, cls: 'hot' },
        { l: 'ACPT', fn: () => { stopAlarm(); testAck(coast); } },
        { l: 'IGN', fn: () => { stopAlarm(); toStby(); } }
      ]
    });
    logEvent('Testanruf von ' + coast.name);
  }
  S.capOpen = false;
  setScreen(s, false);
}

function incomingActions(kind, ship) {
  setScreen(scr({
    title: kind === 'distress' ? 'RCVD DISTRESS' : 'RCVD CALL',
    rows: [
      { l: 'Accept?', cls: 'l' },
      { l: 'Accept switches to the', cls: 'dim' },
      { l: 'specified channel.', cls: 'dim' }
    ],
    sk: [{ l: 'ACPT', fn: () => {
      if (kind === 'distress') { setChannel('16'); toStby(); }
      else if (kind === 'individual' && ship) answerIndividual(ship);
      else { setChannel('72'); toStby(); }
    } }, { l: 'IGN', fn: toStby }]
  }));
}
function answerIndividual(ship) {
  setScreen(scr({
    title: 'INDIVIDUAL ACK',
    rows: [
      { l: ship.name + '  ' + ship.mmsi, cls: 'l' },
      { l: 'Category Routine', cls: 'dim' },
      { l: 'Select reply:', cls: 'l' }
    ],
    sk: [
      { l: 'ABLE', fn: () => sendIndividualAck(ship, 'Able to comply', '72') },
      { l: 'UNABLE', fn: () => sendIndividualAck(ship, 'Unable to comply', '72') },
      { l: 'NEW CH', fn: () => { setScreen(scr({ title: 'NEW CH', rows: [{ l: 'Propose new channel', cls: 'l' }, { l: 'CH 69', cls: 'xl' }], sk: [{ l: 'CALL', fn: () => sendIndividualAck(ship, 'Propose new CH', '69') }, { l: 'BACK', fn: back }] }), false); } }
    ]
  }));
}
function sendIndividualAck(ship, what, ch) {
  setScreen(scr({ title: 'DSC', rows: [{ l: 'Transmitting', cls: 'xl' }, { l: 'ACK', cls: 'xl' }], sk: [] }), false);
  S.dsc.txLog.unshift({ type: 'Individual ACK', to: ship.name, mmsi: ship.mmsi, ch, t: utcString(S.settings.utcOffset) });
  setTimeout(() => {
    setChannel(ch);
    toStby();
    toast('ACK gesendet: ' + what + ' – CH ' + ch);
    logEvent('Bestätigung an ' + ship.name + ' – ' + what);
  }, 1600);
}
function testAck(coast) {
  if (S.settings.autoAckTest === 'Auto') {
    setScreen(scr({ title: 'DSC', rows: [{ l: 'Transmitting', cls: 'xl' }, { l: 'Test ACK', cls: 'xl' }], sk: [] }), false);
    S.dsc.txLog.unshift({ type: 'Test ACK', to: coast.name, mmsi: coast.mmsi, t: utcString(S.settings.utcOffset) });
    setTimeout(() => { toStby(); logEvent('Test-ACK automatisch gesendet'); }, 1600);
  } else {
    setScreen(scr({
      title: 'TEST ACK',
      rows: [{ l: coast.name, cls: 'l' }, { l: 'Send ACK?', cls: 'l' }],
      sk: [{ l: 'CALL', fn: () => testAck2(coast) }, { l: 'BACK', fn: toStby }]
    }));
  }
}
function testAck2(coast) {
  S.dsc.txLog.unshift({ type: 'Test ACK', to: coast.name, mmsi: coast.mmsi, t: utcString(S.settings.utcOffset) });
  toStby(); logEvent('Test-ACK gesendet');
}

/* ---------------- DSC Log ---------------- */
function logMenu() {
  setScreen(scr({
    title: 'DSC LOG',
    rows: [
      row('Received Call Log', () => receivedLog()),
      row('Transmitted Call Log', () => txLogView())
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}
function logEntry() {
  if (!S.dsc.rxLog.length && !S.dsc.txLog.length) { toast('Log leer'); return; }
  receivedLog();
}
function receivedLog() {
  const rows = S.dsc.rxLog.map((e, i) => row(
    (e.from || e.mmsi) + '  ' + (e.type || ''),
    () => logDetail(e),
    e.t
  ));
  if (!rows.length) rows.push(row('No entries', null, ''));
  S.dsc.unread = false;
  setScreen(scr({ title: 'RCVD CALL LOG', rows, sel: 0, sk: [{ l: 'BACK', fn: back }, { l: 'DEL', fn: () => {
    setScreen(scr({ title: 'DELETE?', rows: [{ l: 'Are you sure?', cls: 'l' }], sk: [
      { l: 'OK', fn: () => { S.dsc.rxLog.splice(0, 1); receivedLog(); } },
      { l: 'CANCEL', fn: back }
    ] }), false);
  } }] }));
  render();
}
function txLogView() {
  const rows = S.dsc.txLog.map(e => row((e.to || 'All Stations') + '  ' + (e.type || ''), () => logDetail(e), e.t));
  if (!rows.length) rows.push(row('No entries', null, ''));
  setScreen(scr({ title: 'TX CALL LOG', rows, sel: 0, sk: [{ l: 'BACK', fn: back }] }));
}
function logDetail(e) {
  setScreen(scr({
    title: 'CALL INFO',
    rows: [
      { l: 'Type', r: e.type || '-' },
      { l: 'Station', r: e.from || e.to || '-' },
      { l: 'MMSI', r: e.mmsi || '-' },
      { l: 'Channel', r: e.ch ? 'CH ' + e.ch : '-' },
      { l: 'Time', r: e.t || '-' }
    ],
    sk: [{ l: 'BACK', fn: back }]
  }));
}

/* ---------------- Kanäle / NAME ---------------- */
function nameEdit() {
  const cur = chName(S.ch) || '';
  setScreen(inputScreen('CHANNEL NAME', (cur + ' '.repeat(10)).slice(0, 10), CHARSET, {
    label: 'CH ' + S.ch,
    onFin: v => {
      const t = v.replace(/\s+$/, '');
      S.names[S.ch] = t;
      toast('Kanalname gespeichert');
      toStby();
    }
  }));
}

/* ---------------- Timer / Tick ---------------- */
function dscClearTimers() {
  S.dsc.timers.forEach(t => clearTimeout(t));
  S.dsc.timers = [];
}

function tick() {
  if (!S.power) return;
  spawnTraffic();

  // Wiederholungs-Countdown im Notalarm
  const rep = document.getElementById('repeat');
  if (rep && S.dsc.distress && S.dsc.distress.active) {
    let rem = Math.ceil((S.dsc.distress.repeatAt - Date.now()) / 1000);
    if (rem <= 0) { S.dsc.distress.repeatAt = Date.now() + 15000; rem = 15; }
    rep.querySelector('.pl').textContent = 'Repeat in 00:' + pad2(rem);
  }

  // GPS-Fix
  if (!S.gps.valid && S.gps.fixAt && Date.now() > S.gps.fixAt) {
    S.gps.valid = true; S.gps.fixAt = 0;
    logEvent('GPS-Fix – Position gültig');
  }

  // PTT-Timeout 5 min
  if (S.tx && Date.now() - S.txStart > 300000) stopTx();

  // Suchlauf
  if (S.scan.active && !S.scan.paused) {
    if (!S.scan.next || Date.now() > S.scan.next) {
      S.scan.next = Date.now() + 140;
      const tagList = channelList().filter(n => S.tags.has(n) && !isDscCh(n));
      if (!tagList.length) { stopScan(); }
      else {
        S.scan.idx = (S.scan.idx + 1) % tagList.length;
        let target = tagList[S.scan.idx];
        if (S.settings.scanType === 'Priority Scan') {
          S.scan.prio = (S.scan.prio + 1) % 4;
          if (S.scan.prio === 0) target = '16';
        }
        S.ch = target;
        if (carrierOn(target) && strength(target) >= S.sql) {
          S.scan.paused = true;
          if (S.settings.scanTimer === 'On') {
            setTimeout(() => { if (S.scan.active) { S.scan.paused = false; render(); } }, 5000);
          }
          render();
        }
      }
    }
    render();
    Audio2.setVoice(carrierOn(S.ch) && strength(S.ch) >= S.sql, 0.8);
    Audio2.setHiss(false);
    return;
  } else if (S.scan.active && S.scan.paused) {
    if (!carrierOn(S.ch)) { S.scan.paused = false; render(); }
  }

  // Audio
  const rx = rxChannel();
  const open = carrierOn(rx) && strength(rx) >= S.sql;
  Audio2.setVoice(open && !S.tx, Math.min(1, strength(rx) / 9));
  Audio2.setHiss(S.sql === 0 && !S.tx && !open);

  renderDynamic();
}

function startTx() {
  if (!S.power || S.tx) return;
  const c = chObj(S.ch);
  if (isDscCh(S.ch)) { Audio2.err(); toast('Kanal 70 nur für DSC'); return; }
  if (c.rxOnly) { Audio2.err(); toast('Empfangskanal – Senden nicht möglich'); return; }
  S.tx = true; S.txStart = Date.now();
  Audio2.txClick();
  if (S.group === 'ATIS') logEvent('ATIS-Kennung gesendet (CH ' + S.ch + ')');
  render();
}
function stopTx() {
  if (!S.tx) return;
  S.tx = false;
  Audio2.pttOff();
  render();
}

/* ---------------- Szenarien ---------------- */
const SCENARIOS = [
  { id: 'mmsi', txt: 'Gerät einschalten und MMSI registrieren', done: () => !!S.mmsi },
  { id: 'tag', txt: 'Kanal 72 wählen und als TAG markieren', done: () => S.userTagged.has('72') && S.tags.has('72') },
  { id: 'scan', txt: 'Prioritätssuchlauf starten', done: () => S.scan.active },
  { id: 'dw', txt: 'Zweikanalwache auf einem Arbeitskanal starten', done: () => !!S.watch },
  { id: 'dsc', txt: 'Individuellen DSC-Anruf senden', done: () => S.dsc.txLog.some(e => e.type === 'Individual Call') },
  { id: 'distress', txt: 'Notalarm auslösen (Übung)', done: () => !!(S.dsc.distress && S.dsc.distress.everFired) }
];
let scenarioState = {};
function checkScenarios() {
  SCENARIOS.forEach(s => {
    const ok = s.done();
    if (ok && !scenarioState[s.id]) {
      scenarioState[s.id] = true;
      Audio2.ok();
      toast('Szenario erledigt: ' + s.txt);
    }
  });
  renderTasks();
}

/* ---------------- Toast ---------------- */
let toastTimer = null;
function toast(txt) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = txt;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
