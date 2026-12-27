import { WeaponId } from './types';

export class GameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // Create reusable white noise buffer
      const length = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public playGunshot(weapon: WeaponId, volume = 1) {
    if (this.muted || !this.ctx || !this.noiseBuffer || volume <= 0.03) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(1, volume) * 0.42;

    // Noise burst (gunpowder crack)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    let dur = 0.14;
    let freq = 1400;
    let lowStart = 170;
    let lowEnd = 48;

    if (weapon === 'ak47') {
      dur = 0.16;
      freq = 1250;
      lowStart = 185;
      lowEnd = 42;
    } else if (weapon === 'm4a1') {
      dur = 0.12;
      freq = 1750;
      lowStart = 210;
      lowEnd = 60;
    } else if (weapon === 'mp40') {
      dur = 0.085;
      freq = 2200;
      lowStart = 240;
      lowEnd = 85;
    } else if (weapon === 'm1014') {
      dur = 0.28;
      freq = 820;
      lowStart = 135;
      lowEnd = 28;
    } else if (weapon === 'awm') {
      dur = 0.55;
      freq = 1100;
      lowStart = 190;
      lowEnd = 24;
    } else if (weapon === 'deagle') {
      dur = 0.18;
      freq = 1450;
      lowStart = 210;
      lowEnd = 52;
    }

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 0.26), t + dur);
    filter.Q.value = weapon === 'awm' ? 0.65 : 1.0;

    gain.gain.setValueAtTime(vol * (weapon === 'm1014' || weapon === 'awm' ? 1.45 : 1), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);

    // Punchy low oscillator body
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(lowStart, t);
    osc.frequency.exponentialRampToValueAtTime(lowEnd, t + Math.min(0.14, dur));
    oscGain.gain.setValueAtTime(vol * (weapon === 'awm' || weapon === 'm1014' ? 1.25 : 0.72), t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.18, dur));
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + Math.min(0.2, dur) + 0.02);
  }

  public playHit(headshot: boolean) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (headshot) {
      // Iconic metallic Free Fire headshot ding!
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, t);
      osc.frequency.exponentialRampToValueAtTime(2220, t + 0.045);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);

      const osc2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(980, t);
      osc2.frequency.exponentialRampToValueAtTime(1600, t + 0.05);
      g2.gain.setValueAtTime(0.2, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc2.connect(g2);
      g2.connect(this.ctx.destination);
      osc2.start(t);
      osc2.stop(t + 0.11);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.045);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  public playKill() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.045);
      g.gain.setValueAtTime(0.18, t + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.24);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.25);
    });
  }

  public playReload() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 0.12].forEach((offset, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 520 : 880, t + offset);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 280 : 420, t + offset + 0.04);
      g.gain.setValueAtTime(0.08, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.05);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.06);
    });
  }

  public playGlooWall() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.24);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);

    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1240, t);
    osc2.frequency.exponentialRampToValueAtTime(2100, t + 0.14);
    g2.gain.setValueAtTime(0.16, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc2.connect(g2);
    g2.connect(this.ctx.destination);
    osc2.start(t);
    osc2.stop(t + 0.22);
  }

  public playPickup() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.09);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playHeal() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.08);
      g.gain.setValueAtTime(0.12, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.25);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.26);
    });
  }

  public playExplosion() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(720, t);
    f.frequency.exponentialRampToValueAtTime(80, t + 0.85);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.65, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.92);
  }

  public playStep() {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 340 + Math.random() * 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.045, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.06);
  }

  public playBooyah() {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.09);
      g.gain.setValueAtTime(0.2, t + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.9);
      osc.connect(g);
      g.connect(this.ctx!.destination);
      osc.start(t + idx * 0.09);
      osc.stop(t + idx * 0.09 + 0.92);
    });
  }

  public dispose() {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
