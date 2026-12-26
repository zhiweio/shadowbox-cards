/**
 * @parallax-cards/ui — 14-Cue Procedural Tactile Foley Synthesizer
 * Faithfully recreates all 14 foil-pack, cardstock, shimmer, and ultrasonic slab audio moments
 * with zero external MP3 dependencies (DynamicsCompressor + StereoPanner + sculpted noise/resonators).
 */

type MuteListener = (muted: boolean) => void;

export class ParallaxFoleySynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private swipeToggle = false;
  private listeners = new Set<MuteListener>();
  private lastCreakAt = 0;
  private lastTearAt = 0;
  private lastSlideAt = 0;
  private lastFlexAt = 0;
  private lastHissAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.94, this.ctx.currentTime, 0.015);
    }
    this.listeners.forEach((fn) => fn(muted));
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public subscribe(listener: MuteListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): { ctx: AudioContext; out: AudioNode; noise: AudioBuffer } | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtor();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -9;
      compressor.knee.value = 12;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.085;

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.94;
      compressor.connect(gain);
      gain.connect(this.ctx.destination);
      this.masterGain = gain;

      // Pre-bake 1.2s stereo-ready crisp white/pink hybrid noise buffer
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.85 * b0 + 0.15 * white;
        b1 = 0.55 * b1 + 0.45 * white;
        data[i] = Math.max(-1, Math.min(1, white * 0.65 + b1 * 0.25 + b0 * 0.1));
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain || !this.noiseBuffer) return null;
    return { ctx: this.ctx, out: this.masterGain, noise: this.noiseBuffer };
  }

  private createPanner(ctx: AudioContext, out: AudioNode, pan: number): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.75, Math.min(0.75, pan));
      p.connect(out);
      return p;
    }
    return out;
  }

  private playFilteredNoise(opts: {
    freq: number;
    freqEnd?: number;
    q: number;
    duration: number;
    gain: number;
    filterType?: BiquadFilterType;
    pan?: number;
    attack?: number;
    delay?: number;
  }): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out, noise } = audio;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.015, opts.duration);
    const attack = opts.attack ?? 0.004;

    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const offset = Math.random() * Math.max(0.05, noise.duration - dur);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.freqEnd), t0 + dur);
    }
    filter.Q.value = opts.q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(opts.gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const dest = this.createPanner(ctx, out, opts.pan ?? 0);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);

    src.start(t0, offset, dur + 0.02);
    src.stop(t0 + dur + 0.03);
  }

  private playTone(opts: {
    freq: number;
    freqEnd?: number;
    type?: OscillatorType;
    duration: number;
    gain: number;
    pan?: number;
    delay?: number;
  }): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.02, opts.duration);

    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), t0 + dur);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(opts.gain, t0 + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const dest = this.createPanner(ctx, out, opts.pan ?? 0);
    osc.connect(env);
    env.connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** 1. Belly press — hollow nitrogen-filled Mylar pillow crinkle + soft pneumatic thump */
  public playBellyPress(pan = 0): void {
    this.playFilteredNoise({
      freq: 2900,
      freqEnd: 2050,
      q: 3.0,
      duration: 0.088,
      gain: 0.24,
      pan,
    });
    this.playTone({
      freq: 158,
      freqEnd: 92,
      type: 'sine',
      duration: 0.08,
      gain: 0.14,
      pan,
    });
  }

  /** 1b. Belly release rebound — elastic nitrogen cushion bounce-back pop */
  public playBellyRebound(pan = 0): void {
    this.playFilteredNoise({
      freq: 2250,
      freqEnd: 3150,
      q: 3.4,
      duration: 0.068,
      gain: 0.15,
      attack: 0.008,
      pan,
    });
    this.playTone({
      freq: 108,
      freqEnd: 164,
      type: 'sine',
      duration: 0.075,
      gain: 0.09,
      pan,
    });
  }

  /** 1c. Corner fingertip pinch — crisp Mylar edge crimp crinkle */
  public playCornerPinch(pan = 0): void {
    this.playFilteredNoise({
      freq: 4600,
      freqEnd: 3100,
      q: 3.8,
      duration: 0.052,
      gain: 0.19,
      pan,
    });
    this.playTone({
      freq: 420,
      freqEnd: 260,
      type: 'triangle',
      duration: 0.036,
      gain: 0.06,
      pan,
    });
  }

  /** 1d. Continuous Mylar flex / squish rustle while twisting or rolling thumb on taut pillow */
  public playFoilFlex(intensity = 0.5, pan = 0): void {
    const now = performance.now();
    if (now - this.lastFlexAt < 68) return;
    this.lastFlexAt = now;
    const s = Math.max(0.15, Math.min(1, intensity));
    this.playFilteredNoise({
      freq: 3100 + s * 1700,
      freqEnd: 2400 + s * 1100,
      q: 4.0,
      duration: 0.048,
      gain: 0.075 + s * 0.09,
      pan,
    });
  }

  /** 2. Pinch tension creak — tight metallic stress before notch yields */
  public playCreak(tension = 0.5, pan = 0): void {
    const now = performance.now();
    if (now - this.lastCreakAt < 55) return;
    this.lastCreakAt = now;
    const s = Math.max(0, Math.min(1, tension));
    this.playFilteredNoise({
      freq: 4200 + s * 2000,
      freqEnd: 3600 + s * 1600,
      q: 4.5,
      duration: 0.038,
      gain: 0.14 + s * 0.1,
      pan,
    });
  }

  /** 3. Notch yield snap — crisp Mylar micro-pop at 28px threshold */
  public playNotchSnap(pan = 0): void {
    this.playFilteredNoise({
      freq: 5400,
      freqEnd: 2900,
      q: 1.8,
      duration: 0.06,
      gain: 0.36,
      pan,
    });
    this.playTone({
      freq: 820,
      freqEnd: 310,
      type: 'triangle',
      duration: 0.032,
      gain: 0.15,
      pan,
    });
  }

  /** 4. Continuous foil tear — grainy high-frequency rip modulated by progress & speed */
  public playTear(progress = 0.5, pan = 0): void {
    const now = performance.now();
    if (now - this.lastTearAt < 34) return;
    this.lastTearAt = now;
    const l = Math.max(0, Math.min(1, progress));
    this.playFilteredNoise({
      freq: 4200 + l * 2200,
      freqEnd: 3400 + l * 1500,
      q: 2.4,
      duration: 0.048,
      gain: 0.24,
      pan,
    });
  }

  /** 5. Nitrogen exhale — sustained pressurized gas decompression hiss sweeping gently down */
  public playAirExhale(pan = 0): void {
    // High breathy initial orifice hiss
    this.playFilteredNoise({
      freq: 2700,
      freqEnd: 920,
      q: 1.5,
      duration: 0.78,
      gain: 0.2,
      attack: 0.025,
      pan,
    });
    // Low pillow body sigh as taut Mylar relaxes
    this.playFilteredNoise({
      freq: 980,
      freqEnd: 460,
      q: 1.1,
      duration: 0.96,
      gain: 0.16,
      attack: 0.06,
      delay: 0.04,
      pan,
    });
  }

  /** 5b. Continuous nitrogen leak micro-hiss modulated by active deflation velocity */
  public playNitrogenHiss(intensity = 0.5, pan = 0): void {
    const now = performance.now();
    if (now - this.lastHissAt < 110) return;
    this.lastHissAt = now;
    const s = Math.max(0.1, Math.min(1, intensity));
    this.playFilteredNoise({
      freq: 1500 + s * 1650,
      freqEnd: 780 + s * 620,
      q: 1.6,
      duration: 0.22,
      gain: 0.065 + s * 0.11,
      attack: 0.02,
      pan,
    });
  }

  /** 6. Tear strip complete detach — whip snap + high shimmer */
  public playStripOff(pan = 0): void {
    this.playFilteredNoise({
      freq: 5600,
      freqEnd: 2400,
      q: 2.0,
      duration: 0.165,
      gain: 0.32,
      pan,
    });
    this.playFilteredNoise({
      freq: 1900,
      freqEnd: 900,
      q: 1.5,
      duration: 0.12,
      gain: 0.16,
      delay: 0.02,
      pan,
    });
  }

  /** 7. Silver mouth card stack slide — glossy laminated cardstock friction */
  public playSlide(extractProgress = 0.5, pan = 0): void {
    const now = performance.now();
    if (now - this.lastSlideAt < 46) return;
    this.lastSlideAt = now;
    const a = Math.max(0, Math.min(1, extractProgress));
    this.playFilteredNoise({
      freq: 2400 + a * 900,
      freqEnd: 1900 + a * 700,
      q: 3.0,
      duration: 0.058,
      gain: 0.17,
      pan,
    });
  }

  /** 8 & 9. Alternating cardstock flick / swipe (swipeA / swipeB) */
  public playCardSwipe(speedNorm = 0.5, pan = 0): void {
    this.swipeToggle = !this.swipeToggle;
    const s = Math.max(0, Math.min(1, speedNorm));
    const base = this.swipeToggle ? 1600 : 1840;
    this.playFilteredNoise({
      freq: base + s * 700,
      freqEnd: 980 + s * 300,
      q: 2.1,
      duration: 0.055,
      gain: 0.28,
      pan,
    });
    this.playTone({
      freq: this.swipeToggle ? 240 : 275,
      freqEnd: 120,
      type: 'triangle',
      duration: 0.045,
      gain: 0.1,
      pan,
    });
  }

  /** 10. Inspect zoom pop / grid card flip swoosh */
  public playInspectPop(pan = 0): void {
    this.playFilteredNoise({
      freq: 2150,
      freqEnd: 3400,
      q: 2.3,
      duration: 0.058,
      gain: 0.22,
      pan,
    });
    this.playTone({
      freq: 520,
      freqEnd: 740,
      type: 'sine',
      duration: 0.075,
      gain: 0.09,
      pan,
    });
  }

  /** 11. Card drop-back settle (exit inspect or flip back) */
  public playDropBack(pan = 0): void {
    this.playFilteredNoise({
      freq: 1300,
      freqEnd: 820,
      q: 2.2,
      duration: 0.048,
      gain: 0.2,
      pan,
    });
    this.playTone({
      freq: 310,
      freqEnd: 185,
      type: 'sine',
      duration: 0.055,
      gain: 0.08,
      pan,
    });
  }

  /** 12. Prismatic / Chase Shimmer chime */
  public playShimmer(isChase = false, delay = 0): void {
    const f1 = isChase ? 1568 : 1318.5;
    const f2 = isChase ? 2093 : 1760;
    this.playTone({ freq: f1, type: 'sine', duration: 0.42, gain: 0.12, delay });
    this.playTone({
      freq: f2,
      type: 'sine',
      duration: 0.46,
      gain: 0.085,
      delay: delay + 0.055,
    });
    if (isChase) {
      this.playTone({
        freq: 2637,
        type: 'sine',
        duration: 0.55,
        gain: 0.06,
        delay: delay + 0.11,
      });
    }
  }

  /** 13. Ultrasonic acrylic slab snap-lock + delayed chase shimmer (95ms) */
  public playSlabLock(): void {
    this.playFilteredNoise({
      freq: 2600,
      freqEnd: 1450,
      q: 1.8,
      duration: 0.065,
      gain: 0.34,
    });
    this.playTone({
      freq: 1180,
      freqEnd: 540,
      type: 'triangle',
      duration: 0.055,
      gain: 0.2,
    });
    this.playTone({
      freq: 210,
      freqEnd: 92,
      type: 'sine',
      duration: 0.09,
      gain: 0.22,
    });
    this.playShimmer(true, 0.095);
  }

  /** 14. Reseal pack — crisp reverse foil zip */
  public playReseal(): void {
    this.playFilteredNoise({
      freq: 2200,
      freqEnd: 3800,
      q: 2.8,
      duration: 0.06,
      gain: 0.22,
    });
  }

  /** 15. Tear-charge crystalline energy shimmer modulated by rip progress */
  public playTearCharge(progress: number, pan = 0): void {
    const p = Math.max(0, Math.min(1, progress));
    this.playTone({
      freq: 520 + p * 980,
      type: 'sine',
      duration: 0.055,
      gain: 0.03 + p * 0.045,
      pan,
    });
  }

  /** 16. Archetype `slash` — katana steel unsheathe ring -> vacuum -> razor cleave */
  public playSlashCut(): void {
    this.playTone({ freq: 1680, freqEnd: 2860, type: 'sine', duration: 0.16, gain: 0.11 });
    this.playFilteredNoise({
      freq: 6400,
      freqEnd: 1200,
      q: 1.6,
      duration: 0.15,
      gain: 0.38,
      delay: 0.13,
    });
    this.playTone({
      freq: 132,
      freqEnd: 42,
      type: 'sawtooth',
      duration: 0.34,
      gain: 0.18,
      delay: 0.14,
    });
    this.playTone({
      freq: 1980,
      freqEnd: 1320,
      type: 'triangle',
      duration: 0.42,
      gain: 0.1,
      delay: 0.15,
    });
  }

  /** 17. Archetype `lightning` — 3 staggered 3D fractal thunderbolts + sub-drop */
  public playLightningStrikes(count = 3): void {
    for (let i = 0; i < count; i++) {
      const d = i * 0.11;
      this.playFilteredNoise({
        freq: 5200,
        freqEnd: 980,
        q: 1.4,
        duration: 0.15,
        gain: 0.34,
        delay: d,
        pan: (i - 1) * 0.35,
      });
      this.playTone({
        freq: 135 + i * 24,
        freqEnd: 48,
        type: 'sawtooth',
        duration: 0.28,
        gain: 0.15,
        delay: d,
      });
      this.playTone({
        freq: 1480 + i * 260,
        freqEnd: 640,
        type: 'triangle',
        duration: 0.09,
        gain: 0.09,
        delay: d + 0.01,
      });
    }
  }

  /** 18. Archetype `voxel` — 352-cube shatter + ascending digital reconstruction chimes */
  public playVoxelRebuild(): void {
    this.playFilteredNoise({ freq: 4200, freqEnd: 1800, q: 2.2, duration: 0.18, gain: 0.28 });
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51, 1760];
    notes.forEach((f, i) => {
      this.playTone({ freq: f, type: 'square', duration: 0.18, gain: 0.048, delay: 0.16 + i * 0.08 });
      this.playTone({ freq: f * 1.5, type: 'sine', duration: 0.24, gain: 0.06, delay: 0.19 + i * 0.08 });
    });
  }

  /** 19. Archetype `crystal` — fissure crackle -> bright 72-shard glass burst + chime */
  public playCrystalShatter(): void {
    for (let i = 0; i < 4; i++) {
      this.playTone({
        freq: 1220 + i * 340,
        freqEnd: 980 + i * 280,
        type: 'triangle',
        duration: 0.07,
        gain: 0.075,
        delay: i * 0.042,
      });
    }
    this.playFilteredNoise({
      freq: 7200,
      freqEnd: 2200,
      q: 1.2,
      duration: 0.28,
      gain: 0.34,
      delay: 0.17,
    });
    this.playTone({ freq: 104, freqEnd: 46, type: 'sine', duration: 0.45, gain: 0.24, delay: 0.18 });
    [1318.5, 1760, 2349.3, 3135.9].forEach((f, idx) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.44, gain: 0.07, delay: 0.2 + idx * 0.035 });
    });
  }

  /** 20. Archetype `vortex` — reverse suction sweep -> silence dip -> starlight implosion pop */
  public playVortexImplode(): void {
    this.playFilteredNoise({
      freq: 420,
      freqEnd: 3200,
      q: 3.2,
      duration: 0.34,
      gain: 0.22,
      attack: 0.04,
    });
    this.playTone({ freq: 160, freqEnd: 680, type: 'sine', duration: 0.34, gain: 0.14 });
    this.playTone({ freq: 96, freqEnd: 42, type: 'sine', duration: 0.56, gain: 0.26, delay: 0.42 });
    [523.25, 783.99, 1046.5, 1567.98, 2093.0].forEach((f, idx) => {
      this.playTone({
        freq: f,
        type: 'triangle',
        duration: 0.62,
        gain: 0.085,
        delay: 0.43 + idx * 0.038,
      });
    });
  }

  /** 21. Chase Fake-out Upgrade — tense rising shiver -> frame shatter fanfare! */
  public playFakeoutCharge(): void {
    for (let i = 0; i < 6; i++) {
      this.playTone({
        freq: 250 + i * 72,
        type: 'sawtooth',
        duration: 0.085,
        gain: 0.075,
        delay: i * 0.06,
      });
    }
    this.playFilteredNoise({ freq: 1400, freqEnd: 4800, q: 2.8, duration: 0.34, gain: 0.18 });
  }

  public playFakeoutBreak(): void {
    this.playFilteredNoise({ freq: 6200, freqEnd: 1600, q: 1.4, duration: 0.24, gain: 0.36 });
    this.playTone({ freq: 112, freqEnd: 50, type: 'sine', duration: 0.48, gain: 0.26 });
    this.playShimmer(true, 0.04);
  }

  /** 22. GEM MT 10 Ultrasonic Laser Grading Scan sweep */
  public playGradeLaserScan(): void {
    this.playTone({ freq: 880, freqEnd: 1760, type: 'sine', duration: 0.22, gain: 0.095 });
    this.playTone({ freq: 1174.66, freqEnd: 2349.32, type: 'sine', duration: 0.24, gain: 0.1, delay: 0.21 });
    this.playTone({ freq: 1567.98, type: 'triangle', duration: 0.48, gain: 0.13, delay: 0.44 });
    this.playTone({ freq: 2093.0, type: 'sine', duration: 0.65, gain: 0.11, delay: 0.5 });
  }

  /** 23. Optical Camera-Lens Detent Click (subtle tactile tick on zoom snap / preset) */
  public playZoomDetent(zoom = 1.0): void {
    const pitch = Math.max(520, Math.min(1480, 680 + zoom * 240));
    this.playTone({
      freq: pitch,
      freqEnd: pitch * 1.18,
      type: 'sine',
      duration: 0.042,
      gain: 0.045,
    });
    this.playFilteredNoise({
      freq: 2600 + zoom * 520,
      q: 4.5,
      duration: 0.022,
      gain: 0.035,
    });
  }
}

export const defaultParallaxFoley = new ParallaxFoleySynth();
