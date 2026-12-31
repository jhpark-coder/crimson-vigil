class RetroAudio {
  private ctx: AudioContext | null = null;
  public muted = false;
  private gemStreak = 0;
  private lastGemTime = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensure();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playGem(): void {
    const now = performance.now();
    if (now - this.lastGemTime < 360) {
      this.gemStreak = Math.min(10, this.gemStreak + 1);
    } else {
      this.gemStreak = 0;
    }
    this.lastGemTime = now;
    const base = 520 + this.gemStreak * 55;
    this.tone(base, base * 1.25, 0.075, 'triangle', 0.07);
  }

  public playWhip(): void {
    this.tone(320, 90, 0.11, 'sawtooth', 0.075);
  }

  public playDagger(): void {
    this.tone(920, 340, 0.06, 'square', 0.045);
  }

  public playFireball(): void {
    this.tone(180, 55, 0.2, 'sawtooth', 0.09);
  }

  public playLightning(): void {
    this.tone(1100, 140, 0.14, 'sawtooth', 0.08);
    this.tone(720, 90, 0.12, 'square', 0.05, 0.03);
  }

  public playAxe(): void {
    this.tone(240, 120, 0.14, 'triangle', 0.08);
  }

  public playFrost(): void {
    this.tone(1200, 680, 0.1, 'sine', 0.06);
  }

  public playHolyWater(): void {
    this.tone(420, 160, 0.16, 'triangle', 0.075);
    this.tone(620, 880, 0.1, 'sine', 0.04, 0.06);
  }

  public playKatana(): void {
    this.tone(1450, 260, 0.09, 'sawtooth', 0.065);
  }

  public playBow(): void {
    this.tone(540, 260, 0.065, 'triangle', 0.055);
  }

  public playHit(): void {
    this.tone(160, 75, 0.045, 'square', 0.04);
  }

  public playHurt(): void {
    this.tone(150, 52, 0.18, 'sawtooth', 0.12);
    this.tone(110, 40, 0.22, 'square', 0.08, 0.04);
  }

  public playLevelUp(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.14, 'square', 0.07, idx * 0.065);
    });
  }

  public playChest(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, 0.16, 'triangle', 0.09, idx * 0.07);
    });
  }

  public playBossSpawn(): void {
    this.tone(130, 55, 0.45, 'sawtooth', 0.12);
    this.tone(98, 42, 0.55, 'square', 0.1, 0.15);
  }

  public playGameOver(): void {
    const notes = [330, 293.66, 261.63, 196];
    notes.forEach((n, idx) => {
      this.tone(n, n * 0.96, 0.22, 'sawtooth', 0.08, idx * 0.14);
    });
  }
}

export const audio = new RetroAudio();
