class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Continuous sound nodes
  private driftNoiseSource: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;

  // Background music
  private musicOscs: OscillatorNode[] = [];
  private musicGains: GainNode[] = [];
  private musicPlaying = false;
  private musicTimers: ReturnType<typeof setTimeout>[] = [];

  // Reusable noise buffer
  private noiseBuffer: AudioBuffer | null = null;

  // ─── Lifecycle ───────────────────────────────────────────────

  init(): void {
    if (this.ctx) return;

    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(2);
  }

  dispose(): void {
    this.stopDrift();
    this.stopMusic();
    this.ctx?.close();
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
  }

  setVolume(v: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, v));
    }
  }

  // ─── Helpers ─────────────────────────────────────────────────

  private ensureCtx(): AudioContext {
    if (!this.ctx || !this.masterGain) {
      throw new Error("GameAudioEngine not initialised. Call init() first.");
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(durationSeconds: number): AudioBuffer {
    const ctx = this.ensureCtx();
    const length = ctx.sampleRate * durationSeconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createNoiseSource(): AudioBufferSourceNode {
    const ctx = this.ensureCtx();
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    return source;
  }

  private scheduleOsc(
    type: OscillatorType,
    frequency: number,
    duration: number,
    startTime: number,
    gainValue: number = 0.3,
    destination?: AudioNode,
  ): OscillatorNode {
    const ctx = this.ensureCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.value = gainValue;
    osc.connect(gain);
    gain.connect(destination ?? this.masterGain!);
    osc.start(startTime);
    osc.stop(startTime + duration);
    // Fade out to avoid clicks
    gain.gain.setValueAtTime(gainValue, startTime + duration - 0.01);
    gain.gain.linearRampToValueAtTime(0, startTime + duration);
    return osc;
  }

  private playNoiseBurst(
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType = "lowpass",
    gainValue: number = 0.4,
  ): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;

    const source = this.createNoiseSource();
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = 1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.linearRampToValueAtTime(0, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    source.start(now);
    source.stop(now + duration);
  }

  updateEngineSpeed(_speed: number): void {
    // Engine hum disabled
  }

  // ─── 2. Drift Screech ───────────────────────────────────────

  startDrift(): void {
    if (this.driftNoiseSource) return;
    const ctx = this.ensureCtx();

    this.driftNoiseSource = this.createNoiseSource();
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 3000;
    filter.Q.value = 5;

    this.driftGain = ctx.createGain();
    this.driftGain.gain.value = 0.25;

    this.driftNoiseSource.connect(filter);
    filter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain!);
    this.driftNoiseSource.start();
  }

  stopDrift(): void {
    if (!this.driftNoiseSource) return;
    try {
      this.driftNoiseSource.stop();
    } catch {
      // Already stopped
    }
    this.driftNoiseSource.disconnect();
    this.driftNoiseSource = null;
    this.driftGain?.disconnect();
    this.driftGain = null;
  }

  // ─── 3. Boost Roar ──────────────────────────────────────────

  playBoost(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const duration = 0.5;

    // Low sawtooth oscillator
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 80;

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.35, now);
    oscGain.gain.linearRampToValueAtTime(0, now + duration);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + duration);

    // Noise burst
    this.playNoiseBurst(duration, 1000, "lowpass", 0.3);
  }

  // ─── 4. Missile Launch ──────────────────────────────────────

  playMissileLaunch(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const duration = 0.3;

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(2000, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.linearRampToValueAtTime(0, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + duration);
  }

  // ─── 5. Missile Explosion ───────────────────────────────────

  playExplosion(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const duration = 0.6;

    // Pitch-drop oscillator
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + duration);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.3, now);
    oscGain.gain.linearRampToValueAtTime(0, now + duration);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + duration);

    // Noise burst
    this.playNoiseBurst(duration, 2000, "lowpass", 0.5);
  }

  // ─── 6. Shield Activate ─────────────────────────────────────

  playShieldActivate(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const noteDuration = 0.08;
    const gap = 0.06;

    // C5, E5, G5
    const frequencies = [523.25, 659.25, 783.99];
    frequencies.forEach((freq, i) => {
      const t = now + i * (noteDuration + gap);
      this.scheduleOsc("square", freq, noteDuration, t, 0.2);
    });
  }

  // ─── 7. Item Pickup Chime ───────────────────────────────────

  playItemPickup(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const noteDuration = 0.1;

    // Two ascending triangle notes (E5, A5)
    this.scheduleOsc("triangle", 659.25, noteDuration, now, 0.3);
    this.scheduleOsc("triangle", 880, noteDuration, now + 0.12, 0.3);
  }

  // ─── 8. Collision Thud ──────────────────────────────────────

  playCollision(): void {
    this.playNoiseBurst(0.1, 300, "lowpass", 0.5);
  }

  // ─── 9. Spin-Out Whirl ─────────────────────────────────────

  playSpinOut(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const duration = 0.5;

    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.linearRampToValueAtTime(0, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + duration);
  }

  // ─── 10. Lap Complete Jingle ────────────────────────────────

  playLapComplete(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const noteDuration = 0.12;
    const gap = 0.04;

    // 4 ascending square wave notes (C5, E5, G5, C6)
    const frequencies = [523.25, 659.25, 783.99, 1046.5];
    frequencies.forEach((freq, i) => {
      const t = now + i * (noteDuration + gap);
      this.scheduleOsc("square", freq, noteDuration, t, 0.2);
    });
  }

  // ─── 11. Countdown Beeps ───────────────────────────────────

  playCountdownBeep(value: number): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const freq = value === 0 ? 880 : 440;
    const duration = 0.15;

    this.scheduleOsc("sine", freq, duration, now, 0.35);
  }

  // ─── 12. Lightning Crackle ─────────────────────────────────

  playLightningStrike(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const duration = 0.4;

    const source = this.createNoiseSource();
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 2000;

    const gain = ctx.createGain();
    // Rapid gain modulation for crackle effect
    const steps = 20;
    for (let i = 0; i < steps; i++) {
      const t = now + (i / steps) * duration;
      const amplitude = Math.random() * 0.5;
      gain.gain.setValueAtTime(amplitude, t);
    }
    gain.gain.setValueAtTime(0, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    source.start(now);
    source.stop(now + duration);
  }

  // ─── 13. Swap Whoosh ───────────────────────────────────────

  playSwap(): void {
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;
    const duration = 0.4;
    const halfDuration = duration / 2;

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + halfDuration);
    osc.frequency.exponentialRampToValueAtTime(100, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.setValueAtTime(0.25, now + duration - 0.02);
    gain.gain.linearRampToValueAtTime(0, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + duration);
  }
  // ─── 14. Background Music ─────────────────────────────────

  startMusic(): void {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.playMusicLoop();
  }

  stopMusic(): void {
    this.musicPlaying = false;
    for (const osc of this.musicOscs) {
      try { osc.stop(); } catch { /* already stopped */ }
      osc.disconnect();
    }
    for (const g of this.musicGains) {
      g.disconnect();
    }
    for (const t of this.musicTimers) {
      clearTimeout(t);
    }
    this.musicOscs = [];
    this.musicGains = [];
    this.musicTimers = [];
  }

  private playMusicLoop(): void {
    if (!this.musicPlaying) return;
    const ctx = this.ensureCtx();
    const now = ctx.currentTime;

    // Tempo: 140 BPM, so one beat = ~0.428s
    const beat = 60 / 140;
    const loopLength = beat * 16; // 16 beats per loop

    // Bass line (triangle wave, low)
    const bassNotes = [
      { note: 65.41, start: 0 },      // C2
      { note: 65.41, start: 2 },
      { note: 87.31, start: 4 },      // F2
      { note: 87.31, start: 6 },
      { note: 73.42, start: 8 },      // D2
      { note: 73.42, start: 10 },
      { note: 97.99, start: 12 },     // G2
      { note: 97.99, start: 14 },
    ];
    for (const b of bassNotes) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = b.note;
      const gain = ctx.createGain();
      gain.gain.value = 0.12;
      const t = now + b.start * beat;
      const dur = beat * 1.8;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.setValueAtTime(0.12, t + dur - 0.02);
      gain.gain.linearRampToValueAtTime(0, t + dur);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + dur);
      this.musicOscs.push(osc);
      this.musicGains.push(gain);
    }

    // Melody (square wave, mid-high)
    const melodyNotes = [
      { note: 523.25, start: 0, dur: 1 },    // C5
      { note: 587.33, start: 1, dur: 0.5 },  // D5
      { note: 659.25, start: 1.5, dur: 1.5 },// E5
      { note: 523.25, start: 3, dur: 1 },    // C5
      { note: 698.46, start: 4, dur: 1 },    // F5
      { note: 659.25, start: 5, dur: 1 },    // E5
      { note: 587.33, start: 6, dur: 2 },    // D5
      { note: 783.99, start: 8, dur: 1 },    // G5
      { note: 698.46, start: 9, dur: 0.5 },  // F5
      { note: 659.25, start: 9.5, dur: 1.5 },// E5
      { note: 587.33, start: 11, dur: 1 },   // D5
      { note: 523.25, start: 12, dur: 2 },   // C5
      { note: 493.88, start: 14, dur: 1 },   // B4
      { note: 523.25, start: 15, dur: 1 },   // C5
    ];
    for (const m of melodyNotes) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = m.note;
      const gain = ctx.createGain();
      const t = now + m.start * beat;
      const dur = m.dur * beat;
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.setValueAtTime(0.06, t + dur - 0.02);
      gain.gain.linearRampToValueAtTime(0, t + dur);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + dur);
      this.musicOscs.push(osc);
      this.musicGains.push(gain);
    }

    // Hi-hat pattern (noise bursts)
    for (let i = 0; i < 16; i++) {
      const t = now + i * beat;
      const source = this.createNoiseSource();
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 8000;
      const gain = ctx.createGain();
      const vol = i % 2 === 0 ? 0.04 : 0.02;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.linearRampToValueAtTime(0, t + 0.05);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      source.start(t);
      source.stop(t + 0.05);
    }

    // Schedule next loop
    const timer = setTimeout(() => {
      this.musicOscs = [];
      this.musicGains = [];
      this.playMusicLoop();
    }, loopLength * 1000);
    this.musicTimers.push(timer);
  }
}

export default GameAudioEngine;
