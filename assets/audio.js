/* SPDX-License-Identifier: MIT | Copyright (c) 2026 Christian Lange | https://github.com/youri80/icom-m330-simulator */
/* ============================================================
   Audio-Engine (WebAudio, ohne externe Dateien)
   ============================================================ */
const Audio2 = (() => {
  let ctx = null, master = null, ready = false;
  let noiseBuf = null;
  let hiss = null, hissGain = null;
  let voiceSrc = null, voiceGain = null, voiceFilter = null, voiceTimer = null;
  let alarmTimer = null, aquaNodes = null;

  function ensure() {
    if (ready) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { return false; }
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);

    // Rauschpuffer
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // Grundrauschen (Empfänger)
    hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuf; hiss.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1400; hp.Q.value = 0.6;
    hissGain = ctx.createGain(); hissGain.gain.value = 0;
    hiss.connect(hp); hp.connect(hissGain); hissGain.connect(master);
    hiss.start();

    // Sprachsimulation (gefiltertes Rauschen, amplitudenmoduliert)
    voiceSrc = ctx.createBufferSource();
    voiceSrc.buffer = noiseBuf; voiceSrc.loop = true;
    voiceFilter = ctx.createBiquadFilter();
    voiceFilter.type = 'bandpass'; voiceFilter.frequency.value = 900; voiceFilter.Q.value = 1.2;
    const voiceFilter2 = ctx.createBiquadFilter();
    voiceFilter2.type = 'bandpass'; voiceFilter2.frequency.value = 2400; voiceFilter2.Q.value = 2.5;
    voiceGain = ctx.createGain(); voiceGain.gain.value = 0;
    voiceSrc.connect(voiceFilter); voiceFilter.connect(voiceFilter2);
    voiceFilter2.connect(voiceGain); voiceGain.connect(master);
    voiceSrc.start();

    ready = true;
    return true;
  }

  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type = 'square', gain = 0.10, when = 0) {
    if (!ready) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
    g.gain.setValueAtTime(gain, t0 + Math.max(0.012, dur - 0.02));
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  return {
    resume,
    setVolume(level, muted) { // level 0..7
      if (!ready) return;
      master.gain.value = muted ? 0 : (level / 7) * 0.85;
    },
    key() { if (!ready) return; tone(2200, 0.03, 'square', 0.05); },
    err() { if (!ready) return; tone(440, 0.10, 'square', 0.07); tone(440, 0.10, 'square', 0.07, 0.14); tone(440, 0.10, 'square', 0.07, 0.28); },
    ok() { if (!ready) return; tone(1200, 0.06, 'square', 0.06); tone(1600, 0.08, 'square', 0.06, 0.07); },
    countdown() { if (!ready) return; tone(880, 0.12, 'sine', 0.12, 0); tone(880, 0.12, 'sine', 0.12, 0.18); tone(880, 0.12, 'sine', 0.12, 0.36); tone(1320, 0.55, 'sine', 0.13, 0.55); },
    txClick() { if (!ready) return; tone(320, 0.02, 'square', 0.05); },
    pttOff() { if (!ready) return; tone(180, 0.03, 'square', 0.04); },

    setHiss(on) {
      if (!ready) return;
      hissGain.gain.setTargetAtTime(on ? 0.035 : 0, ctx.currentTime, 0.05);
    },
    setVoice(on, strength = 1) {
      if (!ready) return;
      if (voiceTimer) { clearInterval(voiceTimer); voiceTimer = null; }
      if (!on) { voiceGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); return; }
      voiceFilter.frequency.setTargetAtTime(700 + Math.random() * 500, ctx.currentTime, 0.2);
      const base = 0.16 * strength;
      voiceGain.gain.setTargetAtTime(base * 0.4, ctx.currentTime, 0.05);
      // Silbenrhythmus
      voiceTimer = setInterval(() => {
        if (!ready || !voiceGain) return;
        const g = Math.random() < 0.22 ? 0.01 : base * (0.25 + Math.random() * 0.8);
        voiceGain.gain.setTargetAtTime(g, ctx.currentTime, 0.04);
        if (Math.random() < 0.15) voiceFilter.frequency.setTargetAtTime(600 + Math.random() * 900, ctx.currentTime, 0.15);
      }, 110);
    },

    alarm(on) {
      if (!ready) return;
      if (alarmTimer) { clearInterval(alarmTimer); alarmTimer = null; }
      if (!on) return;
      const pattern = () => {
        tone(2100, 0.16, 'sine', 0.13, 0);
        tone(1500, 0.16, 'sine', 0.13, 0.2);
        tone(2100, 0.16, 'sine', 0.13, 0.4);
      };
      pattern();
      alarmTimer = setInterval(pattern, 1000);
    },

    aqua(on) {
      if (!ready) return;
      if (!on) {
        if (aquaNodes) {
          try { aquaNodes.o.stop(); aquaNodes.n.stop(); } catch (e) {}
          aquaNodes = null;
        }
        return;
      }
      if (aquaNodes) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 58;
      lp.type = 'lowpass'; lp.frequency.value = 220;
      g.gain.value = 0.0;
      o.connect(lp); lp.connect(g); g.connect(master);
      const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 700;
      const ng = ctx.createGain(); ng.gain.value = 0.25;
      n.connect(nf); nf.connect(ng); ng.connect(g);
      g.gain.setTargetAtTime(0.5, ctx.currentTime, 0.08);
      o.start(); n.start();
      const trem = setInterval(() => {
        o.frequency.setTargetAtTime(45 + Math.random() * 40, ctx.currentTime, 0.08);
      }, 120);
      aquaNodes = { o, n, g, trem };
    }
  };
})();
