/**
 * Procedural Web Audio API racing sound synthesizer (Step 4 Final Polish):
 * - Separate Master / Engine / SFX gain buses
 * - Smooth RPM-linked multi-harmonic engine growl + EV motor hum mode
 * - Turbo spool whine + blow-off flutter on throttle lift / NOS end
 * - Gear shift exhaust pop
 * - Curb / rumble-strip rhythmic vibration thump
 * - Filtered drift tire screech + NOS jet roar
 * - Guardrail impact thud + metallic scrape hiss
 * - Countdown beeps, near-miss chime, lap & finish fanfare
 */
export class RacingAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engBus = null;
    this.sfxBus = null;
    this.muted = false;
    this.ready = false;
    this.lastGear = 1;
    this.isEv = false;
    this.lastThrottle = 0;
    this.lastNos = false;
    this.blowoffCooldown = 0;
    this.curbTimer = 0;
    this.volumes = { master: 0.85, engine: 0.85, sfx: 0.85 };
  }

  setEvMode(isEv) {
    this.isEv = !!isEv;
  }

  setVolumes({ master, engine, sfx } = {}) {
    if (typeof master === 'number') this.volumes.master = master;
    if (typeof engine === 'number') this.volumes.engine = engine;
    if (typeof sfx === 'number') this.volumes.sfx = sfx;
    this._applyGains();
  }

  _applyGains() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42 * this.volumes.master, now, 0.04);
    this.engBus.gain.setTargetAtTime(this.volumes.engine, now, 0.04);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx, now, 0.04);
  }

  unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42 * this.volumes.master;
    this.masterGain.connect(this.ctx.destination);

    this.engBus = this.ctx.createGain();
    this.engBus.gain.value = this.volumes.engine;
    this.engBus.connect(this.masterGain);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.volumes.sfx;
    this.sfxBus.connect(this.masterGain);

    // Engine Oscillators + Lowpass
    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 320;
    this.engFilter.Q.value = 3.2;

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0;
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.engBus);

    this.oscSaw = this.ctx.createOscillator();
    this.oscSaw.type = 'sawtooth';
    this.oscSaw.frequency.value = 65;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = 'triangle';
    this.oscSub.frequency.value = 32.5;

    this.oscMid = this.ctx.createOscillator();
    this.oscMid.type = 'square';
    this.oscMid.frequency.value = 130;

    const midGain = this.ctx.createGain();
    midGain.gain.value = 0.16;

    this.oscSaw.connect(this.engFilter);
    this.oscSub.connect(this.engFilter);
    this.oscMid.connect(midGain);
    midGain.connect(this.engFilter);

    // Turbo spool whine
    this.turboOsc = this.ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 900;
    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0;
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.engBus);

    // Shared white noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Tire screech bandpass
    this.screechSource = this.ctx.createBufferSource();
    this.screechSource.buffer = this.noiseBuf;
    this.screechSource.loop = true;
    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1650;
    this.screechFilter.Q.value = 5.5;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    this.screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.sfxBus);

    // NOS jet roar
    this.nosSource = this.ctx.createBufferSource();
    this.nosSource.buffer = this.noiseBuf;
    this.nosSource.loop = true;
    this.nosFilter = this.ctx.createBiquadFilter();
    this.nosFilter.type = 'bandpass';
    this.nosFilter.frequency.value = 420;
    this.nosFilter.Q.value = 1.2;
    this.nosGain = this.ctx.createGain();
    this.nosGain.gain.value = 0;
    this.nosSource.connect(this.nosFilter);
    this.nosFilter.connect(this.nosGain);
    this.nosGain.connect(this.sfxBus);

    // Soft ambient monsoon rain patter loop
    this.rainSource = this.ctx.createBufferSource();
    this.rainSource.buffer = this.noiseBuf;
    this.rainSource.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'highpass';
    this.rainFilter.frequency.value = 2200;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainSource.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.sfxBus);

    this.oscSaw.start();
    this.oscSub.start();
    this.oscMid.start();
    this.turboOsc.start();
    this.screechSource.start();
    this.nosSource.start();
    this.rainSource.start();

    this.ready = true;
  }

  setMuted(muted) {
    this.muted = muted;
    this._applyGains();
  }

  setRainAmbience(active) {
    if (!this.ready || !this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(active ? 0.065 : 0, this.ctx.currentTime, 0.25);
  }

  update({ rpmNorm, gear, throttle, driftAmount, isNos, speedKmh, onCurb = false, dt = 0.016, paused = false }) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (paused) {
      this.engGain.gain.setTargetAtTime(0.015, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.nosGain.gain.setTargetAtTime(0, now, 0.05);
      this.turboGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    this.blowoffCooldown = Math.max(0, this.blowoffCooldown - dt);

    if (this.isEv) {
      const evFreq = 190 + (speedKmh / 280) * 620 + (isNos ? 140 : 0);
      this.oscSaw.frequency.setTargetAtTime(evFreq * 0.5, now, 0.04);
      this.oscSub.frequency.setTargetAtTime(evFreq * 0.25, now, 0.04);
      this.oscMid.frequency.setTargetAtTime(evFreq, now, 0.04);
      this.engFilter.frequency.setTargetAtTime(600 + rpmNorm * 1400, now, 0.05);
      this.engGain.gain.setTargetAtTime(0.05 + throttle * 0.09, now, 0.05);
      this.turboOsc.frequency.setTargetAtTime(1400 + (speedKmh / 280) * 2400, now, 0.06);
      this.turboGain.gain.setTargetAtTime(0.03 + throttle * 0.05, now, 0.06);
    } else {
      const baseFreq = 58 + rpmNorm * 215 + (isNos ? 32 : 0);
      this.oscSaw.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
      this.oscMid.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.04);

      this.engFilter.frequency.setTargetAtTime(280 + rpmNorm * 1150 + throttle * 520 + (isNos ? 900 : 0), now, 0.05);
      this.engGain.gain.setTargetAtTime(0.08 + throttle * 0.12 + rpmNorm * 0.12, now, 0.05);

      const turboLevel = Math.max(0, (rpmNorm - 0.55) * 0.08) * (0.4 + throttle * 0.6);
      this.turboOsc.frequency.setTargetAtTime(1100 + rpmNorm * 2200, now, 0.08);
      this.turboGain.gain.setTargetAtTime(turboLevel, now, 0.08);

      if (gear > this.lastGear && speedKmh > 35) this.playShiftPop();

      // Turbo blow-off flutter on sudden throttle lift or NOS end at speed!
      const lifted = (this.lastThrottle > 0.5 && throttle < 0.2) || (this.lastNos && !isNos);
      if (lifted && speedKmh > 95 && this.blowoffCooldown <= 0) {
        this.blowoffCooldown = 0.65;
        this.playTurboFlutter();
      }
    }

    this.lastGear = gear;
    this.lastThrottle = throttle;
    this.lastNos = isNos;

    // Curb / rumble-strip rhythmic vibration thump
    if (onCurb && speedKmh > 25) {
      this.curbTimer -= dt;
      if (this.curbTimer <= 0) {
        this.curbTimer = Math.max(0.045, 0.11 - (speedKmh / 320) * 0.06);
        this.playCurbThump();
      }
    } else {
      this.curbTimer = 0;
    }

    // Tire screech & NOS roar
    const screech = Math.min(1, driftAmount) * (speedKmh > 25 ? 0.18 : 0);
    this.screechFilter.frequency.setTargetAtTime(1450 + Math.min(700, speedKmh * 2.5), now, 0.05);
    this.screechGain.gain.setTargetAtTime(screech, now, 0.06);

    this.nosFilter.frequency.setTargetAtTime(isNos ? 650 + rpmNorm * 400 : 300, now, 0.06);
    this.nosGain.gain.setTargetAtTime(isNos ? 0.24 : 0, now, 0.05);
  }

  playShiftPop() {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playTurboFlutter() {
    if (!this.ready || this.muted || !this.ctx || !this.noiseBuf) return;
    for (let i = 0; i < 3; i++) {
      const now = this.ctx.currentTime + i * 0.065;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(2400 - i * 320, now);
      flt.Q.value = 3.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14 * (1 - i * 0.28), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.065);
    }
  }

  playCurbThump() {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(72, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.035);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.048);
  }

  playImpact(strength = 0.5) {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120 + strength * 80, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    g.gain.setValueAtTime(Math.min(0.45, 0.14 + strength * 0.32), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.24);

    // Metallic guardrail scrape hiss layer
    if (this.noiseBuf) {
      const sSrc = this.ctx.createBufferSource();
      sSrc.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(3200, now);
      flt.Q.value = 4.0;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.16 * strength, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      sSrc.connect(flt);
      flt.connect(sg);
      sg.connect(this.sfxBus);
      sSrc.start(now);
      sSrc.stop(now + 0.2);
    }
  }

  playCountdownBeep(isGo = false) {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) osc.frequency.exponentialRampToValueAtTime(1174, now + 0.18);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.35 : 0.18));
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + (isGo ? 0.36 : 0.2));
  }

  playNearMiss() {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.16);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playLapChime(isFinal = false) {
    if (!this.ready || this.muted || !this.ctx) return;
    const notes = isFinal ? [523, 659, 784, 1046, 1318] : [587, 880];
    notes.forEach((freq, i) => {
      const now = this.ctx.currentTime + i * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isFinal ? 0.36 : 0.26));
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + (isFinal ? 0.38 : 0.28));
    });
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.ready = false;
  }
}
