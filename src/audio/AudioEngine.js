/**
 * @fileoverview Zero-asset procedural WebAudio engine: tether tension hum,
 * perfect release chord, near-miss whoosh, death crash, and ambient synth pad.
 */

export class AudioEngine {
  /**
   * @param {boolean} [muted]
   */
  constructor(muted = false) {
    this.muted = !!muted;
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {GainNode | null} */
    this.master = null;
    /** @type {AudioBuffer | null} */
    this.noiseBuf = null;
    this.humOsc = null;
    this.humGain = null;
    this.padOscA = null;
    this.padOscB = null;
    this.padGain = null;
    this.padFilter = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.ctx.destination);

        // Pre-build 1s noise buffer for whooshes and crash
        const sr = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, sr, sr);
        const ch = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

        this.#initContinuousNodes();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  #initContinuousNodes() {
    if (!this.ctx || !this.master) return;
    // Tether tension hum
    this.humOsc = this.ctx.createOscillator();
    this.humOsc.type = 'triangle';
    this.humOsc.frequency.value = 140;
    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 700;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0;
    this.humOsc.connect(humFilter);
    humFilter.connect(this.humGain);
    this.humGain.connect(this.master);
    this.humOsc.start();

    // Subtle reactive ambient synth pad
    this.padOscA = this.ctx.createOscillator();
    this.padOscB = this.ctx.createOscillator();
    this.padOscA.type = 'sine';
    this.padOscB.type = 'triangle';
    this.padOscA.frequency.value = 110;
    this.padOscB.frequency.value = 164.81; // Fifth above A2
    this.padFilter = this.ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 320;
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.032;
    this.padOscA.connect(this.padFilter);
    this.padOscB.connect(this.padFilter);
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.master);
    this.padOscA.start();
    this.padOscB.start();
  }

  /**
   * @param {boolean} m
   */
  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Modulate continuous tether hum and ambient pad based on live kinematics.
   * @param {boolean} attached
   * @param {number} tension 0..1
   * @param {number} speedRatio 0..1
   */
  updateContinuous(attached, tension, speedRatio) {
    if (!this.ctx || !this.humGain || !this.humOsc || !this.padFilter) return;
    const t = this.ctx.currentTime;
    const targetHum = attached && !this.muted ? 0.04 + tension * 0.11 : 0;
    this.humGain.gain.setTargetAtTime(targetHum, t, 0.03);
    this.humOsc.frequency.setTargetAtTime(135 + tension * 210, t, 0.04);
    this.padFilter.frequency.setTargetAtTime(280 + speedRatio * 750, t, 0.12);
    if (this.padGain) {
      this.padGain.gain.setTargetAtTime(this.muted ? 0 : 0.025 + speedRatio * 0.025, t, 0.12);
    }
  }

  playGrapple() {
    if (!this.ctx || this.muted || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.07);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.09);
  }

  /**
   * @param {number} combo
   */
  playPerfectRelease(combo) {
    if (!this.ctx || this.muted || !this.master) return;
    const base = 523.25 * Math.pow(1.06, Math.min(combo, 12));
    [1, 1.5, 2].forEach((mult, idx) => {
      const t = this.ctx.currentTime + idx * 0.035;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = idx === 2 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(base * mult, t);
      g.gain.setValueAtTime(0.16 / (idx + 1), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.3);
    });
  }

  playNearMiss() {
    if (!this.ctx || this.muted || !this.master || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 3.2;
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(3400, t + 0.09);
    f.frequency.exponentialRampToValueAtTime(900, t + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.23);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t);
    s.stop(t + 0.24);
  }

  playDeath() {
    if (!this.ctx || this.muted || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.42);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(140, t + 0.42);
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);
    o.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.45);

    if (this.noiseBuf) {
      const ns = this.ctx.createBufferSource();
      ns.buffer = this.noiseBuf;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      ns.connect(ng);
      ng.connect(this.master);
      ns.start(t);
      ns.stop(t + 0.24);
    }
  }
}
