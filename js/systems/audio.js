// js/systems/audio.js — fully synthesized WebAudio SFX + chiptune music (NH.Audio).
// No external files. Degrades gracefully if AudioContext is unavailable (no throws).
//
// API:
//   NH.Audio.init()        create the AudioContext (may start suspended).
//   NH.Audio.resume()      resume the context (engine calls this on first input).
//   NH.Audio.setEnabled(b) mute / unmute master.
//   NH.Audio.play(name)    one-shot SFX.
//   NH.Audio.music(name)   start a looped chiptune bed (name in title/dungeon/boss);
//                          music(null) stops.
(function (NH) {
  'use strict';

  let actx = null;          // AudioContext
  let master = null;        // master gain
  let musicGain = null;     // music sub-bus
  let sfxGain = null;       // sfx sub-bus
  let enabled = true;
  let inited = false;

  // music scheduler state
  let musicTimer = null;
  let musicTrack = null;
  let musicStep = 0;
  let musicNextTime = 0;

  const MASTER_VOL = 0.55;
  const MUSIC_VOL = 0.32;
  const SFX_VOL = 0.7;

  // ---- note frequency helper (semitones from A4=440) ----
  function freq(semi) { return 440 * Math.pow(2, semi / 12); }
  // named note -> semitone offset from A4
  const NOTE = {
    C3: -21, D3: -19, E3: -17, F3: -16, G3: -14, A3: -12, B3: -10,
    C4: -9, D4: -7, E4: -5, F4: -4, G4: -2, A4: 0, B4: 2,
    C5: 3, D5: 5, E5: 7, F5: 8, G5: 10, A5: 12, B5: 14, C6: 15,
    Cs4: -8, Ds4: -6, Fs4: -3, Gs4: -1, As4: 1,
    Cs3: -20, Ds3: -18, Fs3: -15, Gs3: -13, As3: -11,
    Cs5: 4, Ds5: 6, Fs5: 9, Gs5: 11, As5: 13
  };
  function n2f(name) { return name == null ? 0 : freq(NOTE[name] != null ? NOTE[name] : 0); }

  function ensureCtx() {
    if (actx || inited) return actx;
    inited = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      master = actx.createGain();
      master.gain.value = enabled ? MASTER_VOL : 0;
      master.connect(actx.destination);
      musicGain = actx.createGain();
      musicGain.gain.value = MUSIC_VOL;
      musicGain.connect(master);
      sfxGain = actx.createGain();
      sfxGain.gain.value = SFX_VOL;
      sfxGain.connect(master);
    } catch (e) {
      actx = null;
    }
    return actx;
  }

  // ---- a single voiced oscillator note with an ADSR-ish envelope ----
  function tone(opts) {
    if (!actx) return;
    const dest = opts.dest || sfxGain;
    const t0 = opts.t0 != null ? opts.t0 : actx.currentTime;
    const dur = opts.dur != null ? opts.dur : 0.15;
    const type = opts.type || 'square';
    const f0 = opts.f0 || 440;
    const f1 = opts.f1 != null ? opts.f1 : f0;
    const peak = opts.gain != null ? opts.gain : 0.25;
    const atk = opts.atk != null ? opts.atk : 0.005;
    const rel = opts.rel != null ? opts.rel : Math.min(0.12, dur * 0.5);
    try {
      const osc = actx.createOscillator();
      const g = actx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + atk);
      g.gain.setValueAtTime(Math.max(0.0002, peak), Math.max(t0 + atk, t0 + dur - rel));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  // ---- white-noise burst (for thwacks/whooshes) ----
  function noise(opts) {
    if (!actx) return;
    const dest = opts.dest || sfxGain;
    const t0 = opts.t0 != null ? opts.t0 : actx.currentTime;
    const dur = opts.dur != null ? opts.dur : 0.12;
    const peak = opts.gain != null ? opts.gain : 0.2;
    try {
      const len = Math.max(1, Math.floor(actx.sampleRate * dur));
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1);
      const src = actx.createBufferSource();
      src.buffer = buf;
      const g = actx.createGain();
      g.gain.setValueAtTime(peak, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let node = src;
      if (opts.filter) {
        const flt = actx.createBiquadFilter();
        flt.type = opts.filter;
        flt.frequency.setValueAtTime(opts.freq || 1200, t0);
        if (opts.freqEnd) flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), t0 + dur);
        src.connect(flt); flt.connect(g);
      } else {
        src.connect(g);
      }
      g.connect(dest);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  // =====================================================================
  //  SFX definitions
  // =====================================================================
  const SFX = {
    vape() { // airy whoosh + soft pop
      noise({ dur: 0.30, gain: 0.16, filter: 'bandpass', freq: 900, freqEnd: 300 });
      tone({ type: 'sine', f0: 520, f1: 240, dur: 0.18, gain: 0.10, atk: 0.01 });
    },
    hit() { // short noisy thwack
      noise({ dur: 0.09, gain: 0.30, filter: 'lowpass', freq: 2200, freqEnd: 400 });
      tone({ type: 'square', f0: 180, f1: 90, dur: 0.07, gain: 0.18 });
    },
    hurt() { // descending blip
      tone({ type: 'sawtooth', f0: 380, f1: 120, dur: 0.22, gain: 0.22 });
      noise({ dur: 0.10, gain: 0.10, filter: 'lowpass', freq: 800 });
    },
    coin() { // bright two-note ping
      const t = actx ? actx.currentTime : 0;
      tone({ type: 'square', f0: n2f('B5'), dur: 0.07, gain: 0.18, t0: t });
      tone({ type: 'square', f0: n2f('E5') * 2, dur: 0.12, gain: 0.18, t0: t + 0.07 });
    },
    item() { // soft confirm
      const t = actx ? actx.currentTime : 0;
      tone({ type: 'triangle', f0: n2f('C5'), dur: 0.10, gain: 0.18, t0: t });
      tone({ type: 'triangle', f0: n2f('G5'), dur: 0.12, gain: 0.16, t0: t + 0.08 });
    },
    door() { // low thunk
      tone({ type: 'sine', f0: 110, f1: 55, dur: 0.22, gain: 0.28 });
      noise({ dur: 0.14, gain: 0.12, filter: 'lowpass', freq: 300 });
    },
    levelup() { // rising arpeggio
      const t = actx ? actx.currentTime : 0;
      ['C5', 'E5', 'G5', 'C6'].forEach((nm, i) => {
        tone({ type: 'square', f0: n2f(nm), dur: 0.13, gain: 0.18, t0: t + i * 0.08 });
      });
    },
    select() { // UI tick
      tone({ type: 'square', f0: 660, f1: 880, dur: 0.06, gain: 0.16, atk: 0.002 });
    },
    boss() { // low brassy hit
      tone({ type: 'sawtooth', f0: 90, f1: 70, dur: 0.5, gain: 0.30, rel: 0.25 });
      tone({ type: 'square', f0: 135, f1: 100, dur: 0.45, gain: 0.16 });
    },
    death() { // downward sweep
      tone({ type: 'sawtooth', f0: 440, f1: 60, dur: 0.7, gain: 0.26, rel: 0.3 });
      noise({ dur: 0.5, gain: 0.10, filter: 'lowpass', freq: 1200, freqEnd: 120 });
    },
    open() { // chest creak
      tone({ type: 'sawtooth', f0: 140, f1: 220, dur: 0.30, gain: 0.10 });
      noise({ dur: 0.20, gain: 0.08, filter: 'bandpass', freq: 600, freqEnd: 1400 });
    },
    powerup() { // sparkly rise
      const t = actx ? actx.currentTime : 0;
      ['E5', 'A5', 'Cs5', 'E5'].forEach((nm, i) => {
        tone({ type: 'triangle', f0: n2f(nm) * (i > 2 ? 2 : 1), dur: 0.12, gain: 0.16, t0: t + i * 0.06 });
      });
      tone({ type: 'sine', f0: 800, f1: 1800, dur: 0.32, gain: 0.08, t0: t });
    }
  };

  // =====================================================================
  //  MUSIC — short looping note patterns per track
  // =====================================================================
  // Each track: { bpm, step (16ths per beat factor), lead:[], bass:[], leadType, bassType }
  // A pattern is an array of note-name-or-null, played one per scheduler step.
  const TRACKS = {
    // moody minor wander
    title: {
      stepDur: 0.22,
      leadType: 'triangle', bassType: 'sine',
      lead: ['A4', null, 'C5', 'E5', null, 'D5', 'C5', null,
             'B4', null, 'A4', null, 'E4', null, 'A4', null],
      bass: ['A3', null, null, null, 'F3', null, null, null,
             'G3', null, null, null, 'E3', null, null, null],
      leadGain: 0.16, bassGain: 0.20
    },
    // tense pulsing dungeon groove
    dungeon: {
      stepDur: 0.15,
      leadType: 'square', bassType: 'square',
      lead: ['A4', 'A4', null, 'C5', 'A4', null, 'E4', null,
             'A4', 'A4', null, 'G4', 'A4', null, 'D5', null],
      bass: ['A3', null, 'A3', null, 'A3', null, 'A3', null,
             'F3', null, 'F3', null, 'G3', null, 'G3', null],
      leadGain: 0.12, bassGain: 0.22
    },
    // driving menacing boss theme
    boss: {
      stepDur: 0.13,
      leadType: 'sawtooth', bassType: 'square',
      lead: ['A4', 'A4', 'C5', 'A4', 'Ds5', 'A4', 'C5', 'A4',
             'G4', 'G4', 'As4', 'G4', 'Ds5', 'G4', 'As4', 'G4'],
      bass: ['A3', 'A3', 'A3', 'A3', 'A3', 'A3', 'A3', 'A3',
             'G3', 'G3', 'G3', 'G3', 'F3', 'F3', 'F3', 'F3'],
      leadGain: 0.13, bassGain: 0.24
    }
  };

  function stopMusicScheduler() {
    if (musicTimer != null) { clearInterval(musicTimer); musicTimer = null; }
    musicTrack = null;
  }

  function scheduleMusic() {
    if (!actx || !musicTrack) return;
    const tk = TRACKS[musicTrack];
    if (!tk) return;
    const lookahead = 0.25; // schedule notes up to this far ahead
    while (musicNextTime < actx.currentTime + lookahead) {
      const i = musicStep % tk.lead.length;
      const t = musicNextTime;
      const ln = tk.lead[i];
      const bn = tk.bass[i];
      if (ln) tone({ type: tk.leadType, f0: n2f(ln), dur: tk.stepDur * 0.9, gain: tk.leadGain, dest: musicGain, atk: 0.006, rel: 0.04 });
      if (bn) tone({ type: tk.bassType, f0: n2f(bn) / 2, dur: tk.stepDur * 1.4, gain: tk.bassGain, dest: musicGain, atk: 0.006, rel: 0.05 });
      musicNextTime += tk.stepDur;
      musicStep++;
    }
  }

  // =====================================================================
  //  PUBLIC API
  // =====================================================================
  NH.Audio = {
    init() {
      ensureCtx();
      return !!actx;
    },

    resume() {
      ensureCtx();
      if (actx && actx.state === 'suspended') {
        try { actx.resume(); } catch (e) { /* ignore */ }
      }
    },

    setEnabled(b) {
      enabled = !!b;
      if (master && actx) {
        try { master.gain.setTargetAtTime(enabled ? MASTER_VOL : 0, actx.currentTime, 0.02); }
        catch (e) { master.gain.value = enabled ? MASTER_VOL : 0; }
      }
    },

    isEnabled() { return enabled; },

    play(name) {
      if (!enabled) return;
      ensureCtx();
      if (!actx) return;
      if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
      const fn = SFX[name];
      if (fn) { try { fn(); } catch (e) { /* ignore */ } }
    },

    music(name) {
      ensureCtx();
      // Stop current music regardless.
      stopMusicScheduler();
      if (name == null || !actx || !TRACKS[name]) return;
      if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
      musicTrack = name;
      musicStep = 0;
      musicNextTime = actx.currentTime + 0.05;
      // immediate schedule then keep filling via interval
      scheduleMusic();
      musicTimer = setInterval(scheduleMusic, 60);
    }
  };

})(window.NH = window.NH || {});
