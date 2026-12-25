// Procedural Web Audio SFX for the Giant Google T-Rex (zero audio file downloads)

export class DinoAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = !!m;
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  _noiseBuffer(duration = 0.5) {
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  playStep(intensity = 0.7) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Deep sub-bass stomp thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(78, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 0.24);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.32 * intensity, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.30);

    // Asphalt crunch
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(0.18);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, t);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.12 * intensity, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(t);
  }

  playSplash() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(0.55);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.45);
    filter.Q.value = 0.85;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);
    this.playStep(0.55);
  }

  playSlam() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(20, t + 0.48);
    gain.gain.setValueAtTime(0.52, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.55);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this._noiseBuffer(0.45);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(520, t);
    f.frequency.exponentialRampToValueAtTime(90, t + 0.42);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    noise.connect(f);
    f.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(t);
  }

  playRoar() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Growling low sawtooth + formant bandpass sweep
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'square';
    o1.frequency.setValueAtTime(155, t);
    o1.frequency.linearRampToValueAtTime(215, t + 0.22);
    o1.frequency.exponentialRampToValueAtTime(58, t + 1.25);
    o2.frequency.setValueAtTime(77, t);
    o2.frequency.linearRampToValueAtTime(108, t + 0.25);
    o2.frequency.exponentialRampToValueAtTime(34, t + 1.25);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.linearRampToValueAtTime(860, t + 0.28);
    bp.frequency.exponentialRampToValueAtTime(210, t + 1.25);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.30, t + 0.08);
    g.gain.setValueAtTime(0.28, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.28);

    o1.connect(bp);
    o2.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    o1.start(t);
    o2.start(t);
    o1.stop(t + 1.32);
    o2.stop(t + 1.32);

    // Breathy roar noise layer
    const n = this.ctx.createBufferSource();
    n.buffer = this._noiseBuffer(1.25);
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(700, t);
    nf.frequency.exponentialRampToValueAtTime(240, t + 1.2);
    nf.Q.value = 0.9;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.22, t + 0.12);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1.22);
    n.connect(nf);
    nf.connect(ng);
    ng.connect(this.ctx.destination);
    n.start(t);
  }
}
