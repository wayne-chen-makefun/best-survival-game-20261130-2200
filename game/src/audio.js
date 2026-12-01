// audio.js — every sound in Pinehollow is synthesized live with WebAudio.
// No audio files: short oscillators and filtered noise bursts, mixed through
// one master gain so M can mute everything at once.

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this._crackleTimer = null;
  }

  // Browsers only allow audio after a user gesture; call from a key/click.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  _tone({ freq = 440, freqEnd = null, dur = 0.15, type = 'sine', vol = 0.3, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise({ dur = 0.1, vol = 0.25, filterFreq = 1200, filterEnd = null, type = 'lowpass', delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(filterFreq, t0);
    if (filterEnd !== null) filt.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  swing() {
    this._noise({ dur: 0.12, vol: 0.14, filterFreq: 2600, filterEnd: 500, type: 'bandpass' });
  }

  chop() {
    this._noise({ dur: 0.09, vol: 0.35, filterFreq: 500, filterEnd: 160 });
    this._tone({ freq: 130, freqEnd: 70, dur: 0.1, type: 'triangle', vol: 0.3 });
  }

  treeFall() {
    this._noise({ dur: 0.4, vol: 0.3, filterFreq: 900, filterEnd: 120 });
    this._tone({ freq: 90, freqEnd: 45, dur: 0.35, type: 'triangle', vol: 0.3 });
  }

  pickup() {
    this._tone({ freq: 660, dur: 0.07, vol: 0.22 });
    this._tone({ freq: 990, dur: 0.1, vol: 0.22, delay: 0.06 });
  }

  eat() {
    this._tone({ freq: 300, freqEnd: 180, dur: 0.08, type: 'triangle', vol: 0.25 });
    this._tone({ freq: 420, freqEnd: 240, dur: 0.08, type: 'triangle', vol: 0.22, delay: 0.09 });
  }

  hurt() {
    this._tone({ freq: 160, freqEnd: 60, dur: 0.22, type: 'sawtooth', vol: 0.3 });
    this._noise({ dur: 0.15, vol: 0.2, filterFreq: 400 });
  }

  wolfHit() {
    this._noise({ dur: 0.08, vol: 0.25, filterFreq: 1800, filterEnd: 700, type: 'bandpass' });
    this._tone({ freq: 220, freqEnd: 140, dur: 0.08, type: 'square', vol: 0.12 });
  }

  wolfDie() {
    this._tone({ freq: 320, freqEnd: 70, dur: 0.4, type: 'sawtooth', vol: 0.22 });
  }

  howl() {
    // A rising-falling sine with a slow wobble, like a distant wolf.
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t0);
    osc.frequency.linearRampToValueAtTime(640, t0 + 0.5);
    osc.frequency.linearRampToValueAtTime(520, t0 + 1.1);
    lfo.frequency.value = 6;
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.14, t0 + 0.25);
    g.gain.linearRampToValueAtTime(0.001, t0 + 1.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + 1.25);
    lfo.stop(t0 + 1.25);
  }

  build() {
    this._tone({ freq: 392, dur: 0.09, vol: 0.22 });
    this._tone({ freq: 523, dur: 0.09, vol: 0.22, delay: 0.08 });
    this._tone({ freq: 659, dur: 0.14, vol: 0.22, delay: 0.16 });
  }

  denied() {
    this._tone({ freq: 180, freqEnd: 120, dur: 0.15, type: 'square', vol: 0.16 });
  }

  dayChime() {
    [523, 659, 784].forEach((f, i) => this._tone({ freq: f, dur: 0.22, vol: 0.2, delay: i * 0.1 }));
  }

  nightDrone() {
    this._tone({ freq: 98, dur: 0.9, type: 'triangle', vol: 0.18 });
    this._tone({ freq: 147, dur: 0.9, type: 'triangle', vol: 0.12, delay: 0.1 });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this._tone({ freq: f, dur: 0.35, type: 'triangle', vol: 0.22, delay: i * 0.22 }));
  }

  // A soft random crackle while a campfire burns; call once per second.
  crackle() {
    if (!this.ctx || this.muted) return;
    if (Math.random() < 0.6) this._noise({ dur: 0.05, vol: 0.1, filterFreq: 2400, filterEnd: 900, type: 'highpass' });
  }
}
