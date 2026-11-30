export class Ringtone {
  private ctx: AudioContext | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private master: GainNode | null = null;

  start() {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.ctx.resume?.();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
      this.burst();
      this.interval = setInterval(() => this.burst(), 2600);
    } catch {
      /* audio unavailable */
    }
  }

  // classic double-ring: two short warbles
  private burst() {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    [0, 0.5].forEach((offset) => {
      [880, 659].forEach((freq, k) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = t0 + offset;
        const end = start + 0.38;
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(k === 0 ? 0.6 : 0.4, start + 0.03);
        g.gain.setValueAtTime(k === 0 ? 0.6 : 0.4, end - 0.06);
        g.gain.linearRampToValueAtTime(0, end);
        osc.connect(g).connect(this.master!);
        osc.start(start);
        osc.stop(end + 0.02);
      });
    });
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  }

  stop() {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    if (navigator.vibrate) navigator.vibrate(0);
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    ctx?.close().catch(() => {});
  }
}
