/**
 * Pore Zen — Procedural Web Audio ASMR & Bedtime Ambience Synthesizer
 * Zero external audio dependencies; generates real-time foley + soft rain/spa white noise + haptics.
 */
class ASMRAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.pinkBuffer = null;

    // Ambience modes: 'rain' | 'spa' | 'off'
    this.ambienceMode = 'rain';
    this.ambienceGain = null;
    this.ambienceNodes = [];
    this.rainTimer = null;

    // Continuous steam loop
    this.steamGain = null;
    this.steamActive = false;

    // Rate limiters for micro-foley ticks
    this.lastFoamTime = 0;
    this.lastTensionTime = 0;
    this.lastPullTime = 0;
    this.lastWipeTime = 0;
    this.lastSerumTime = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.85;
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = this._createWhiteNoiseBuffer(3.0);
    this.pinkBuffer = this._createPinkNoiseBuffer(4.0);

    this._setupSteamLoop();
    this.setAmbienceMode(this.ambienceMode);
  }

  _createWhiteNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buffer = this.ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _createPinkNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buffer = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  _stopAmbienceNodes() {
    if (this.rainTimer) {
      clearInterval(this.rainTimer);
      this.rainTimer = null;
    }
    for (const node of this.ambienceNodes) {
      try {
        if (typeof node.stop === 'function') node.stop();
        node.disconnect();
      } catch (_) {}
    }
    this.ambienceNodes = [];
  }

  setAmbienceMode(mode) {
    this.ambienceMode = mode;
    if (!this.ctx) return;

    this._stopAmbienceNodes();
    if (mode === 'off') return;

    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(mode === 'rain' ? 0.42 : 0.34, now + 1.2);
    gain.connect(this.masterGain);
    this.ambienceGain = gain;
    this.ambienceNodes.push(gain);

    if (mode === 'rain') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkBuffer;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 110;

      src.connect(lp);
      lp.connect(hp);
      hp.connect(gain);
      src.start();
      this.ambienceNodes.push(src, lp, hp);

      // Gentle occasional raindrop plinks
      this.rainTimer = setInterval(() => {
        if (!this.ctx || this.ambienceMode !== 'rain' || this.ctx.state !== 'running') return;
        if (Math.random() > 0.55) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const base = 780 + Math.random() * 900;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.32, t + 0.045);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.01, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
        osc.connect(g);
        g.connect(gain);
        osc.start(t);
        osc.stop(t + 0.085);
      }, 360);
    } else if (mode === 'spa') {
      // Soft low-frequency warm spa harmonic drone + subtle warm stream
      const freqs = [110, 164.81, 220];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 280;

        const oscGain = this.ctx.createGain();
        oscGain.gain.value = idx === 0 ? 0.14 : 0.045;

        osc.connect(filter);
        filter.connect(oscGain);
        oscGain.connect(gain);
        osc.start();
        this.ambienceNodes.push(osc, filter, oscGain);
      });

      // Gentle LFO breathing on stream bed
      const stream = this.ctx.createBufferSource();
      stream.buffer = this.pinkBuffer;
      stream.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 460;
      bp.Q.value = 0.85;
      const streamGain = this.ctx.createGain();
      streamGain.gain.value = 0.35;

      stream.connect(bp);
      bp.connect(streamGain);
      streamGain.connect(gain);
      stream.start();
      this.ambienceNodes.push(stream, bp, streamGain);
    }
  }

  cycleAmbience() {
    const order = ['rain', 'spa', 'off'];
    const next = order[(order.indexOf(this.ambienceMode) + 1) % order.length];
    this.setAmbienceMode(next);
    return next;
  }

  _setupSteamLoop() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuffer;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 0.65;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2900;

    this.steamGain = this.ctx.createGain();
    this.steamGain.gain.value = 0.0001;

    src.connect(bp);
    bp.connect(lp);
    lp.connect(this.steamGain);
    this.steamGain.connect(this.masterGain);
    src.start();
  }

  setSteamActive(active) {
    if (!this.ctx || !this.steamGain || this.steamActive === active) return;
    this.steamActive = active;
    const now = this.ctx.currentTime;
    this.steamGain.gain.cancelScheduledValues(now);
    this.steamGain.gain.setTargetAtTime(active ? 0.42 : 0.0001, now, active ? 0.14 : 0.18);
  }

  vibrate(pattern) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
  }

  playFoamTick(speed = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastFoamTime < 0.065) return;
    this.lastFoamTime = now;

    // Creamy bubbly micro-pop + soft lather brush
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const freq = 520 + Math.random() * 680;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.48, now + 0.032);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.06, 0.025 + speed * 0.012), now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.046);

    // Soft silky rub noise
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 600;
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.022, now + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    nSrc.start(now, Math.random() * 2.0, 0.085);
  }

  playTensionTick(progress) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTensionTime < 0.09) return;
    this.lastTensionTime = now;

    // Subtle organic skin-stretch squeak/pressure build
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = 140 + progress * 190 + Math.random() * 25;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.linearRampToValueAtTime(f * 1.09, now + 0.055);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.02 + progress * 0.035, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);

    if (progress > 0.35 && Math.random() < 0.5) {
      this.vibrate(6);
    }
  }

  playPop(size = 1.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const scale = Math.max(0.75, Math.min(1.5, size));

    // Layer 1: Juicy low-mid resonant pop body
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240 / scale + 60, now);
    osc.frequency.exponentialRampToValueAtTime(72 / scale + 18, now + 0.085);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32 * Math.min(1.25, scale), now + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);

    // Layer 2: Crisp wet membrane release burst
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.065);
    bp.Q.value = 3.2;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    nSrc.start(now, Math.random() * 1.5, 0.09);

    // Layer 3: Tiny moist bubble harmonic flick
    const bub = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bub.type = 'sine';
    bub.frequency.setValueAtTime(680, now + 0.015);
    bub.frequency.exponentialRampToValueAtTime(1180, now + 0.05);
    bg.gain.setValueAtTime(0.0001, now + 0.015);
    bg.gain.linearRampToValueAtTime(0.075, now + 0.022);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);
    bub.connect(bg);
    bg.connect(this.masterGain);
    bub.start(now + 0.015);
    bub.stop(now + 0.065);

    this.vibrate(size > 1.2 ? [16, 18, 12] : 18);
  }

  playMicroOpen() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.032);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.042);
    this.vibrate(8);
  }

  playTweezerClamp() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Delicate stainless steel micro-click
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200, now);
    osc.frequency.exponentialRampToValueAtTime(1350, now + 0.02);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.028);
    this.vibrate(6);
  }

  playPullTick(progress, isGiant = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPullTime < 0.072) return;
    this.lastPullTime = now;

    // Viscous waxy slide friction sound
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (isGiant ? 340 : 480) + progress * 440;
    bp.Q.value = 4.2;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(isGiant ? 0.13 : 0.085, now + 0.012);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    nSrc.start(now, Math.random() * 2.0, 0.075);

    this.vibrate(isGiant ? 8 : 5);
  }

  playHairFree() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(1460, now + 0.045);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
    this.vibrate(9);
  }

  playWipeTick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWipeTime < 0.095) return;
    this.lastWipeTime = now;

    // Soft cotton linen sweep
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.pinkBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150 + Math.random() * 350;
    bp.Q.value = 1.1;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.14, now + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    nSrc.start(now, Math.random() * 2.5, 0.12);
  }

  playSerumTick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSerumTime < 0.09) return;
    this.lastSerumTime = now;

    // Silky cool gel glide + airy water chime
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.pinkBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1950 + Math.random() * 450;
    bp.Q.value = 2.0;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.065, now + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    nSrc.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    nSrc.start(now, Math.random() * 2.0, 0.11);

    if (Math.random() < 0.4) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      osc.type = 'sine';
      osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.014, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  playStepChime() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Ultra-gentle warm singing bowl harmonic
    [392.0, 587.33].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + i * 0.08;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.045 / (i + 1), start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  }
}

window.ASMRAudioEngine = ASMRAudioEngine;
