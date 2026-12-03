/* SPDX-License-Identifier: MIT | Copyright (c) 2026 Christian Lange | https://github.com/youri80/icom-m330-simulator */
/* ============================================================
   IC-M330GE Simulator – Darstellung & Bedienung
   ============================================================ */

/* ---------------- 7-Segment-Anzeige ---------------- */
const SEG_RECTS = {
  a: { x: 6, y: 0, w: 40, h: 12 },
  b: { x: 40, y: 6, w: 12, h: 38 },
  c: { x: 40, y: 52, w: 12, h: 38 },
  d: { x: 6, y: 84, w: 40, h: 12 },
  e: { x: 0, y: 52, w: 12, h: 38 },
  f: { x: 0, y: 6, w: 12, h: 38 },
  g: { x: 6, y: 42, w: 40, h: 12 }
};
const SEG_MAP = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
  '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
  'A': 'abcefg', 'B': 'cdefg', 'C': 'adef', 'D': 'bcdeg', 'E': 'adefg',
  'F': 'aefg', 'H': 'bcefg', 'L': 'def', 'P': 'abefg', 'U': 'bcdef',
  '-': 'g', ' ': ''
};
function segSVG(str) {
  const chars = [...String(str)];
  if (!chars.every(c => SEG_MAP[c] !== undefined)) {
    return `<span class="segtext">${str}</span>`;
  }
  const dw = 52, gap = 7, h = 96;
  const total = Math.max(1, chars.length * dw + (chars.length - 1) * gap);
  let out = '';
  chars.forEach((c, i) => {
    const x0 = i * (dw + gap);
    const on = SEG_MAP[c] || '';
    Object.keys(SEG_RECTS).forEach(k => {
      const r = SEG_RECTS[k];
      out += `<rect x="${x0 + r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="5" class="${on.includes(k) ? 'on' : 'of'}"/>`;
    });
  });
  return `<svg class="seg" viewBox="0 0 ${total} ${h}" preserveAspectRatio="xMidYMid meet">${out}</svg>`;
}

/* ---------------- Icons ---------------- */
const ICO = {
  gps: `<svg viewBox="0 0 24 24" class="ico"><path d="M4 20h16M7 20l4-9 3 5 2-3 3 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="11" cy="4.5" r="1.6" fill="currentColor"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" class="ico"><rect x="2.5" y="6" width="19" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 7.5l9 6 9-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
  chsw: `<svg viewBox="0 0 24 24" class="ico"><path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" class="ico"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>`
};

/* ---------------- Softkey-Zeile ---------------- */
function softkeyRow(sk) {
  let cells = '';
  for (let i = 0; i < 4; i++) {
    const s = sk[i];
    cells += `<button class="sk ${s ? (s.cls || '') : 'empty'}" data-sk="${i}" ${s ? '' : 'disabled tabindex="-1"'}>${s ? s.l : ''}</button>`;
  }
  const stby = S.screen.t === 'stby';
  const left = stby ? '<span class="arw" data-page="-1">\u25C4</span>' : '<span class="arw"></span>';
  const right = stby ? '<span class="arw" data-page="1">\u25BA</span>' : '<span class="arw"></span>';
  return `<div class="skrow">${left}${cells}${right}</div>`;
}

/* ---------------- Standby ---------------- */
function viewStby() {
  const c = chObj(S.ch);
  const b = busy();
  const tag = S.tags.has(S.ch);
  const posOk = S.gps.valid || S.gps.manual;
  const isCall = S.ch === callCh();
  const status = (Date.now() < S.rtUntil && !S.scan.active && !S.watch) ? 'RT:' : 'STBY';
  const watch = S.watch;
  const scanLbl = S.scan.active ? (S.settings.scanType === 'Priority Scan' ? 'SCAN 16' : 'SCAN') : '';
  const watchSig = watch === 'TW' ? (carrierOn(callCh()) && strength(callCh()) >= S.sql ? callCh() : '16') : '16';
  const watchBlink = watch && carrierOn('16') ? 'blink' : '';

  let icons = '';
  if (posOk) icons += `<span class="${S.gps.valid ? '' : 'blink'}">${ICO.gps}</span>`;
  if (S.dsc.unread) icons += `<span class="blink">${ICO.mail}</span>`;
  if (S.settings.chAutoSW !== 'Accept') icons += `<span>${ICO.chsw}</span>`;

  const pos = posOk
    ? `<div>${latString()}</div><div>${lonString()}</div><div>${utcString(S.settings.utcOffset)}</div>`
    : `<div>NO POS</div><div>NO TIME</div><div>&nbsp;</div>`;

  return `
  <div class="lcdgrid">
    <div class="top">
      <span class="st" id="dyn-status">${S.tx ? 'TX' : (b ? 'BUSY' : '')}</span>
      <span class="pwr">${c.dscOnly ? '' : (S.hi && !c.low ? '25W' : '1W')}</span>
      <span class="grp">${S.group}</span>
      <span class="icons">${icons}</span>
    </div>
    <div class="mid">
      <span class="wlbl">${watch || scanLbl}</span>
      <span class="wch ${watchBlink}">${watch ? '<span class="boxsm">' + watchSig + '</span>' : ''}</span>
      <span class="stbox">${status}</span>
    </div>
    <div class="pos">${pos}</div>
    <div class="chnum ${tag ? 'hastag' : ''}">
      ${segSVG(chDisplayNum(S.ch))}
      <span class="mark">${tag ? '*' : ''}</span>
      <span class="flags">${isCall ? '<i>CALL</i>' : ''}${c.dup ? '<i>DUP</i>' : ''}</span>
      <span class="sfx">${S.settings.chDisplay === '4 Digits' && /[AB]$/.test(S.ch) ? S.ch.slice(-1) : ''}</span>
    </div>
    ${S.closeup ? `<div class="closeup">CH ${S.closeup} ${chName(S.closeup)}</div>` : ''}
    ${S.overlay ? overlayHTML() : ''}
    ${softkeyRow(currentSoftkeys())}
  </div>`;
}

function overlayHTML() {
  const isVol = S.overlay === 'vol';
  const val = isVol ? S.vol : S.sql;
  const max = isVol ? 7 : 9;
  let cells = '';
  for (let i = 1; i <= max; i++) cells += `<i class="${i <= val ? 'on' : ''}"></i>`;
  return `<div class="ovl ${isVol ? '' : 'sql'}">
      <span class="olab">${isVol ? 'VOL' : 'SQL'}</span>
      <span class="obar">${cells}</span>
      <span class="onum">${val}</span>
    </div>`;
}

/* ---------------- Panel-Screens ---------------- */
function viewPanel(s) {
  const selectable = s.rows.some(r => r.act);
  const MAX = 4;
  let start = 0;
  if (s.rows.length > MAX) {
    start = Math.max(0, Math.min(s.sel - 1, s.rows.length - MAX));
  }
  let body = '';
  s.rows.slice(start, start + MAX).forEach((r, k) => {
    const i = k + start;
    const isSel = selectable && i === s.sel && r.act;
    let val = r.val !== undefined ? r.val : (r.r !== undefined ? (typeof r.r === 'function' ? r.r() : r.r) : '');
    if (r.edit) {
      const cur = r.cur || 0;
      val = `${String(val).slice(0, cur)}<span class="cur">${String(val)[cur] || ' '}</span>${String(val).slice(cur + 1)}`;
    }
    body += `<div class="prow ${isSel ? 'sel' : ''} ${r.cls || ''}" ${r.act ? `data-row="${i}"` : ''} ${r.rid ? `id="${r.rid}"` : ''}>
        <span class="pl">${r.l || ''}</span>
        <span class="pr">${val}</span>
      </div>`;
  });
  const bar = s.rows.length > MAX
    ? `<div class="pbar"><i style="top:${(start / s.rows.length) * 100}%;height:${(MAX / s.rows.length) * 100}%"></i></div>`
    : '';
  return `
  <div class="panelscr">
    <div class="ptitle">${s.title || ''}${s.rows.length > MAX ? '<span class="pmore">' + (Math.min(s.rows.length, start + 1)) + '/' + s.rows.length + '</span>' : ''}</div>
    <div class="pbody">${body}</div>
    ${bar}
    ${softkeyRow(s.sk && s.sk.length ? s.sk : [{ l: 'EXIT', fn: toStby }])}
  </div>`;
}

/* ---------------- Gesamt-Render ---------------- */
let lastKey = '';
function render() {
  const scrEl = $('#scr');
  if (!scrEl) return;

  // Gehäuse-Zustände
  document.body.classList.toggle('is-off', !S.power);
  const lcd = $('#lcd');
  lcd.style.setProperty('--bl', S.power ? (0.35 + (S.bl / 7) * 0.65) : 0);
  lcd.classList.toggle('dim', S.power && S.bl === 0);
  $('#led').classList.toggle('on', S.power);

  if (!S.mmsi) $('#mmi').textContent = 'MMSI: —';
  else $('#mmi').textContent = 'MMSI: ' + S.mmsi;

  if (!S.power) {
    scrEl.innerHTML = '';
    renderInfo();
    return;
  }
  scrEl.innerHTML = S.screen.t === 'stby' ? viewStby() : viewPanel(S.screen);
  renderInfo();
  renderTasks();
  updateKnob();
  lastKey = dynKey();
  checkScenarios();
}

function dynKey() {
  return [S.ch, busy(), S.tx, utcString(S.settings.utcOffset), S.watch, S.gps.valid, S.dsc.unread, S.screen.t].join('|');
}
function renderDynamic() {
  if (!S.power) return;
  const k = dynKey();
  if (k !== lastKey) { lastKey = k; render(); return; }
  const el = $('#dyn-status');
  if (el) {
    const b = busy();
    el.textContent = S.tx ? 'TX' : (b ? 'BUSY' : '');
  }
}

function renderInfo() {
  const c = chObj(S.ch);
  const rx = rxChannel();
  const rssi = strength(rx);
  const set = (id, v) => { const e = $('#' + id); if (e) e.textContent = v; };
  set('i-ch', S.power ? S.ch : '—');
  set('i-name', S.power ? (chName(S.ch) || '—') : '—');
  set('i-tx', S.power ? freq(c.tx) + ' MHz' : '—');
  set('i-rx', S.power ? freq(c.rx) + ' MHz' : '—');
  set('i-pwr', S.power ? (c.low || !S.hi ? '1 W' : '25 W') : '—');
  set('i-sql', S.power ? String(S.sql) : '—');
  set('i-vol', S.power ? String(S.vol) : '—');
  set('i-pos', (S.gps.valid || S.gps.manual) && S.power ? latString() + '  ' + lonString() : '—');
  set('i-grp', S.group);
  set('i-tag', S.power ? (S.tags.has(S.ch) ? 'gesetzt' : '—') : '—');
  const bar = $('#rssi-bar');
  if (bar) {
    const lvl = Math.min(9, rssi);
    bar.innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    $('#rx-who').textContent = S.power && carrierOn(rx) && rssi >= S.sql
      ? (air[rx].who || 'Signal') : (S.power ? 'kein Signal' : '—');
  }
}

function renderTasks() {
  const el = $('#tasks');
  if (!el) return;
  el.innerHTML = SCENARIOS.map(s => {
    const done = !!scenarioState[s.id];
    return `<li class="${done ? 'done' : ''}"><span class="tick">${done ? '\u2713' : '\u25CB'}</span>${s.txt}</li>`;
  }).join('');
  const n = SCENARIOS.filter(s => scenarioState[s.id]).length;
  const c = $('#task-count');
  if (c) c.textContent = n + ' / ' + SCENARIOS.length;
}

function renderLog() {
  const el = $('#log');
  if (!el) return;
  el.innerHTML = S.events.map(e => `<li><span class="t">${e.t}</span>${e.txt}</li>`).join('');
}

/* ---------------- Hardware-Widgets ---------------- */
function updateKnob() {
  const k = $('#knob');
  if (k) {
    const v = S.overlay === 'sql' ? (S.sql / 9) * 7 : S.vol;
    k.style.transform = `rotate(${(v / 7) * 270 - 135}deg)`;
  }
  document.querySelectorAll('.dkey-wrap').forEach(e => e.classList.toggle('cap-open', S.capOpen));
  const skr = $('.skrow');
  if (skr) skr.classList.toggle('has-pages', true);
}

/* ---------------- Interaktion ---------------- */
function flash(el) {
  el.classList.remove('hit');
  void el.offsetWidth;
  el.classList.add('hit');
}

function wire() {
  // Softkeys + Zeilen
  document.addEventListener('click', ev => {
    Audio2.resume();
    if (!S.power) { toast('Gerät ist ausgeschaltet – Drehknopf 1 s halten'); return; }
    const sk = ev.target.closest('[data-sk]');
    if (sk && !sk.disabled) {
      const i = +sk.dataset.sk;
      const list = currentSoftkeys();
      if (list[i] && list[i].fn) { beep(); list[i].fn(); }
      return;
    }
    const pg = ev.target.closest('[data-page]');
    if (pg && S.screen.t === 'stby') {
      const dir = +pg.dataset.page;
      const pages = Math.ceil(skDefs().length / 4);
      S.skPage = (S.skPage + dir + pages) % pages;
      beep(); render();
      return;
    }
    const rowEl = ev.target.closest('[data-row]');
    if (rowEl && S.screen.rows) {
      const r = S.screen.rows[+rowEl.dataset.row];
      if (r && r.act) { beep(); r.act(); }
      return;
    }
    const hw = ev.target.closest('[data-k]');
    if (hw) handleKey(hw.dataset.k, hw);
  });

  // Tastatur
  document.addEventListener('keydown', ev => {
    if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA') return;
    const map = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      Enter: 'ent', Escape: 'clr', ' ': 'ptt'
    };
    if (map[ev.key]) {
      ev.preventDefault();
      if (map[ev.key] === 'ptt') { startTx(); return; }
      handleKey(map[ev.key]);
      return;
    }
    if (ev.key.toLowerCase() === 'm') { handleKey('menu'); return; }
    if (ev.key.toLowerCase() === 'p') { startTx(); return; }
    if (/^[0-9]$/.test(ev.key) && S.screen.input) {
      typeDigit(ev.key); return;
    }
  });
  document.addEventListener('keyup', ev => {
    if (ev.key === ' ' || ev.key.toLowerCase() === 'p') stopTx();
  });

  // PTT am Mikrofon
  const ptt = $('#mic-ptt');
  ptt.addEventListener('pointerdown', e => { e.preventDefault(); Audio2.resume(); startTx(); });
  ptt.addEventListener('pointerup', stopTx);
  ptt.addEventListener('pointerleave', stopTx);
  ptt.addEventListener('pointercancel', stopTx);

  // Knopf: ziehen = drehen, kurzer Druck = VOL/SQL, 1 s halten = Ein/Aus
  let knobDown = 0, knobTimer = null, drag = null;
  const knob = $('#knob-press');
  const PX_PER_STEP = 12;

  knob.addEventListener('pointerdown', e => {
    e.preventDefault();
    Audio2.resume();
    knobDown = Date.now();
    drag = null;
    knobTimer = setTimeout(() => {
      if (!drag || !drag.moved) { drag = null; knobDown = 0; powerOnOff(); }
    }, 900);
    if (!S.power) return;
    drag = { y0: e.clientY, step: 0, moved: false, id: e.pointerId };
    try { knob.setPointerCapture(e.pointerId); } catch (err) {}
  });

  knob.addEventListener('pointermove', e => {
    if (!drag || !S.power) return;
    const dy = drag.y0 - e.clientY;
    if (!drag.moved && Math.abs(dy) > 5) {
      drag.moved = true;
      clearTimeout(knobTimer);
      knobDown = 0;
    }
    if (!drag.moved) return;
    const step = Math.round(dy / PX_PER_STEP);
    if (step !== drag.step) {
      rotateKnob(step - drag.step);
      drag.step = step;
      updateKnob();
    }
  });

  const knobRelease = () => {
    clearTimeout(knobTimer);
    const wasClick = drag && !drag.moved && knobDown && Date.now() - knobDown < 800;
    if (drag && drag.id !== undefined) {
      try { knob.releasePointerCapture(drag.id); } catch (err) {}
    }
    knobDown = 0;
    drag = null;
    if (wasClick) openOverlay();
  };
  knob.addEventListener('pointerup', knobRelease);
  knob.addEventListener('pointercancel', knobRelease);

  knob.addEventListener('wheel', e => {
    e.preventDefault();
    Audio2.resume();
    if (!S.power) return;
    rotateKnob(e.deltaY > 0 ? -1 : 1);
  }, { passive: false });

  // 16/C: kurz = CH16, 1 s = Anrufkanal
  let c16Timer = null, c16Down = 0;
  const b16 = document.querySelector('[data-k="ch16"]');
  b16.addEventListener('pointerdown', () => { c16Down = Date.now(); clearTimeout(c16Timer); c16Timer = setTimeout(() => { c16Down = 0; longPress16(); }, 900); });
  b16.addEventListener('pointerup', () => {
    clearTimeout(c16Timer);
    if (!c16Down) return;
    if (Date.now() - c16Down < 850) shortPress16();
    c16Down = 0;
  });

  // DISTRESS-Taster mit 3-s-Halten
  const d = $('#distress-key');
  let dTimer = null, dRAF = null;
  d.addEventListener('pointerdown', e => {
    e.preventDefault();
    Audio2.resume();
    if (!S.capOpen) { toast('Schutzkappe anheben'); flash($('#cap')); return; }
    if (!S.power) return;
    d.classList.add('holding');
    const t0 = Date.now();
    const upd = () => {
      const p = Math.min(1, (Date.now() - t0) / 3000);
      d.style.setProperty('--p', p);
      if (p >= 1) return;
      dRAF = requestAnimationFrame(upd);
    };
    upd();
    dTimer = setTimeout(() => {
      d.classList.remove('holding');
      Audio2.countdown();
      const armed = S.screen.rows && S.screen.title === 'DISTRESS';
      sendDistress(!armed);
    }, 3000);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => d.addEventListener(ev, () => {
    clearTimeout(dTimer);
    cancelAnimationFrame(dRAF);
    d.classList.remove('holding');
    d.style.setProperty('--p', 0);
  }));

  // Schutzkappe
  $('#cap').addEventListener('click', () => {
    S.capOpen = !S.capOpen; beep(); updateKnob();
    if (S.capOpen && S.power) toast('Schutzkappe offen – [DISTRESS] 3 s halten');
  });

  // Trigger-Leiste (Funkverkehr)
  document.querySelectorAll('[data-trig]').forEach(b => b.addEventListener('click', () => {
    Audio2.resume();
    if (!S.power) { toast('Gerät ist ausgeschaltet'); return; }
    const t = b.dataset.trig;
    if (t === 'ack') {
      if (S.dsc.distress && S.dsc.distress.active && !S.dsc.distress.acked) distressAck('HAMBURG RADIO');
      else if (S.screen.title === 'DSC') toast('Kein Notalarm aktiv');
      else toast('Kein Notalarm aktiv');
      return;
    }
    if (!S.mmsi && t !== 'traffic') { toast('Keine MMSI – DSC gesperrt'); return; }
    if (t === 'traffic') { S.traffic = !S.traffic; b.classList.toggle('on', S.traffic); toast('Funkverkehr ' + (S.traffic ? 'an' : 'aus')); return; }
    incoming(t);
  }));

  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Simulator auf Werkseinstellungen zurücksetzen?')) return;
    location.reload();
  });
  $('#btn-mmsi').addEventListener('click', () => {
    Audio2.resume();
    mmsiDemo();
  });
  $('#btn-mute').addEventListener('click', () => {
    S.muted = !S.muted;
    Audio2.setVolume(S.vol, S.muted);
    $('#btn-mute').classList.toggle('on', !S.muted);
  });
  $('#btn-help').addEventListener('click', () => {
    const h = $('#helpbox'); h.hidden = !h.hidden;
  });
}

function openOverlay() {
  if (!S.power) return;
  S.overlay = S.overlay === 'vol' ? 'sql' : (S.overlay === 'sql' ? null : 'vol');
  if (S.overlay === null) { render(); return; }
  beep();
  render();
  clearTimeout(S.overlayTimer);
  S.overlayTimer = setTimeout(() => { S.overlay = null; render(); }, 4000);
}
function rotateKnob(dir) {
  if (!S.power) return;
  if (!S.overlay) { S.overlay = 'vol'; beep(); }
  clearTimeout(S.overlayTimer);
  S.overlayTimer = setTimeout(() => { S.overlay = null; render(); }, 4000);
  if (S.overlay === 'vol') {
    S.vol = Math.max(0, Math.min(7, S.vol + dir));
    Audio2.setVolume(S.vol, S.muted);
  } else {
    S.sql = Math.max(0, Math.min(9, S.sql + dir));
  }
  render();
}
function shortPress16() { setChannel('16'); }
function longPress16() { setChannel(callCh()); toast('Anrufkanal CH ' + callCh() + ' (' + S.group + ')'); }

function handleKey(k) {
  Audio2.resume();
  if (!S.power) { if (k === 'pwr') powerOnOff(); return; }
  const s = S.screen;
  switch (k) {
    case 'pwr': powerOnOff(); return;
    case 'menu':
      if (s.t === 'stby') menuMain(); else toStby();
      return;
    case 'clr':
      if (s.t === 'stby') { if (S.overlay) { S.overlay = null; render(); } return; }
      back();
      return;
    case 'ent':
      if (s.t === 'stby') { menuMain(); return; }
      if (s.onEnt) { beep(); s.onEnt(); return; }
      if (s.input) {
        if (s.rows.length > 1) { nextField(); return; }
        const r0 = s.rows[s.sel];
        r0.cur = Math.min(r0.val.length - 1, r0.cur + 1);
        beep(); render(); return;
      }
      if (s.rows && s.rows[s.sel] && s.rows[s.sel].act) { beep(); s.rows[s.sel].act(); }
      return;
    case 'up': nav(-1); return;
    case 'down': nav(1); return;
    case 'left': navH(-1); return;
    case 'right': navH(1); return;
    case 'dkey': if (S.capOpen) sendDistress(true); else toast('Schutzkappe anheben'); return;
    case 'hilo': toggleTxPower(); return;
    case 'micup': channelStep(1); return;
    case 'micdown': channelStep(-1); return;
    case 'mic16': shortPress16(); return;
  }
}

function nav(dir) {
  const s = S.screen;
  if (s.t === 'stby') { channelStep(-dir); return; }
  if (s.input) {
    // Zeichen ändern
    const row = s.rows[s.sel];
    const cs = row.cs;
    const ch = row.val[row.cur];
    let i = cs.indexOf(ch);
    if (i < 0) i = 0;
    i = (i + dir + cs.length) % cs.length;
    row.val = row.val.slice(0, row.cur) + cs[i] + row.val.slice(row.cur + 1);
    beep(); render(); return;
  }
  if (s.rows && s.rows.length) {
    const sel = s.rows.map((r, i) => r.act ? i : -1).filter(i => i >= 0);
    if (!sel.length) return;
    const cur = sel.indexOf(s.sel);
    s.sel = sel[(cur + dir + sel.length) % sel.length];
    beep(); render();
  }
}
function navH(dir) {
  const s = S.screen;
  if (s.input) {
    const row = s.rows[s.sel];
    row.cur = Math.max(0, Math.min(row.val.length - 1, row.cur + dir));
    beep(); render(); return;
  }
  if (s.t === 'stby') {
    const pages = Math.ceil(skDefs().length / 4);
    S.skPage = (S.skPage + dir + pages) % pages;
    beep(); render();
  }
}
function nextField() {
  const s = S.screen;
  const next = s.sel + 1;
  if (next < s.rows.length) { s.sel = next; s.rows[next].cur = 0; beep(); render(); return; }
  // letzte Zeile -> FIN
  const fin = (s.sk || []).find(x => x.l === 'FIN');
  if (fin) { beep(); fin.fn(); }
}
function typeDigit(d) {
  const s = S.screen;
  const row = s.rows[s.sel];
  if (!row.cs.includes(d)) return;
  row.val = row.val.slice(0, row.cur) + d + row.val.slice(row.cur + 1);
  row.cur = Math.min(row.val.length - 1, row.cur + 1);
  beep(); render();
}
