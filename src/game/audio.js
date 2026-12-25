/**
 * Procedural Web Audio API racing sound synthesizer:
 * - Smooth RPM-linked multi-harmonic engine growl + sub-bass thump
 * - Gear shift pitch drop / exhaust pop
 * - Turbo spool whine at higher RPM
 * - Filtered white noise tire screech during drift
 * - NOS roar / whoosh jet burst
 * - Guardrail impact thud + metallic scrape
 */
export class RacingAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.ready = false;
    this.lastGear = 1;
    this.isEv = false;
  }

  setEvMode(isEv) {
    this.isEv = !!isEv;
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
    this.masterGain.gain.value = this.muted ? 0 : 0.36;
    this.masterGain.connect(this.ctx.destination);

    // ---- Engine Dual Oscillators + Lowpass Filter ----
    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 320;
    this.engFilter.Q.value = 3.2;

    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0.0;
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.masterGain);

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

    // ---- Turbo Spool Whine ----
    this.turboOsc = this.ctx.createOscillator();
    this.turboOsc.type = 'sine';
    this.turboOsc.frequency.value = 900;
    this.turboGain = this.ctx.createGain();
    this.turboGain.gain.value = 0;
    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(this.masterGain);

    // ---- Shared White Noise Buffer (Tire Screech & NOS Roar) ----
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, len, sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Tire screech bandpass
    this.screechSource = this.ctx.createBufferSource();
    this.screechSource.buffer = noiseBuf;
    this.screechSource.loop = true;
    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1650;
    this.screechFilter.Q.value = 5.5;
    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;
    this.screechSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);

    // NOS jet roar
    this.nosSource = this.ctx.createBufferSource();
    this.nosSource.buffer = noiseBuf;
    this.nosSource.loop = true;
    this.nosFilter = this.ctx.createBiquadFilter();
    this.nosFilter.type = 'bandpass';
    this.nosFilter.frequency.value = 420;
    this.nosFilter.Q.value = 1.2;
    this.nosGain = this.ctx.createGain();
    this.nosGain.gain.value = 0;
    this.nosSource.connect(this.nosFilter);
    this.nosFilter.connect(this.nosGain);
    this.nosGain.connect(this.masterGain);

    this.oscSaw.start();
    this.oscSub.start();
    this.oscMid.start();
    this.turboOsc.start();
    this.screechSource.start();
    this.nosSource.start();

    this.ready = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.04);
    }
  }

  update({ rpmNorm, gear, throttle, driftAmount, isNos, speedKmh }) {
    if (!this.ready || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Engine / EV acoustic signature
    if (this.isEv) {
      // Futuristic dual-tone electric motor hum (XEV 9S & VinFast VF7)
      const evFreq = 190 + (speedKmh / 280) * 620 + (isNos ? 140 : 0);
      this.oscSaw.frequency.setTargetAtTime(evFreq * 0.5, now, 0.04);
      this.oscSub.frequency.setTargetAtTime(evFreq * 0.25, now, 0.04);
      this.oscMid.frequency.setTargetAtTime(evFreq, now, 0.04);
      this.engFilter.frequency.setTargetAtTime(600 + rpmNorm * 1400, now, 0.05);
      this.engGain.gain.setTargetAtTime(0.05 + throttle * 0.09, now, 0.05);
      this.turboOsc.frequency.setTargetAtTime(1400 + (speedKmh / 280) * 2400, now, 0.06);
      this.turboGain.gain.setTargetAtTime(0.03 + throttle * 0.05, now, 0.06);
    } else {
      // Engine fundamental frequency smoothly maps 0..1 RPM to punchy V6/I6 growl
      const baseFreq = 58 + rpmNorm * 215 + (isNos ? 32 : 0);
      this.oscSaw.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
      this.oscMid.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.04);

      const cutoff = 280 + rpmNorm * 1150 + throttle * 520 + (isNos ? 900 : 0);
      this.engFilter.frequency.setTargetAtTime(cutoff, now, 0.05);

      const engLevel = 0.08 + throttle * 0.12 + rpmNorm * 0.12;
      this.engGain.gain.setTargetAtTime(engLevel, now, 0.05);

      const turboLevel = Math.max(0, (rpmNorm - 0.55) * 0.08) * (0.4 + throttle * 0.6);
      this.turboOsc.frequency.setTargetAtTime(1100 + rpmNorm * 2200, now, 0.08);
      this.turboGain.gain.setTargetAtTime(turboLevel, now, 0.08);

      if (gear > this.lastGear && speedKmh > 35) {
        this.playShiftPop();
      }
    }
    this.lastGear = gear;

    // Tire screech on drift
    const screech = Math.min(1, driftAmount) * (speedKmh > 25 ? 0.18 : 0);
    this.screechFilter.frequency.setTargetAtTime(1450 + Math.min(700, speedKmh * 2.5), now, 0.05);
    this.screechGain.gain.setTargetAtTime(screech, now, 0.06);

    // NOS whoosh / roar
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
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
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
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playCountdownBeep(isGo = false) {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.sampleRate ? this.ctx.currentTime : 0;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) osc.frequency.exponentialRampToValueAtTime(1174, now + 0.18);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.35 : 0.18));
    osc.connect(g);
    g.connect(this.masterGain);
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
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playLapChime(isFinal = false) {
    if (!this.ready || this.muted || !this.ctx) return;
    const notes = isFinal ? [523, 659, 784, 1046] : [587, 880];
    notes.forEach((freq, i) => {
      const now = this.ctx.currentTime + i * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.28);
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
