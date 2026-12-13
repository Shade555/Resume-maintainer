"use client";

export type TactileSoundVariant = "press" | "toggle" | "success" | "latch";

let audioCtx: AudioContext | null = null;
let unlockListenerBound = false;

function resolveAudioContextClass(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

function bindGestureUnlock(): void {
  if (typeof window === "undefined" || unlockListenerBound) return;
  unlockListenerBound = true;
  const unlock = () => {
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  bindGestureUnlock();
  if (audioCtx && audioCtx.state === "closed") {
    audioCtx = null;
  }
  if (!audioCtx) {
    const Ctx = resolveAudioContextClass();
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const val = window.localStorage.getItem("commitcv_sound_enabled");
  return val === null ? true : val === "true";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("commitcv_sound_enabled", String(enabled));
}

function scheduleSound(ctx: AudioContext, variant: TactileSoundVariant): void {
  const now = ctx.currentTime + 0.004;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";

  let tickOsc: OscillatorNode | null = null;
  let tickGain: GainNode | null = null;

  const cleanup = () => {
    try {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
      tickOsc?.disconnect();
      tickGain?.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
  };
  osc.onended = cleanup;

  if (variant === "press") {
    // Punchy low-end mechanical keycap thock + crisp leaf transient
    osc.type = "triangle";
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.042);
    filter.frequency.setValueAtTime(1400, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.048);

    tickOsc = ctx.createOscillator();
    tickGain = ctx.createGain();
    tickOsc.type = "triangle";
    tickOsc.frequency.setValueAtTime(1750, now);
    tickOsc.frequency.exponentialRampToValueAtTime(750, now + 0.012);
    tickGain.gain.setValueAtTime(0.06, now);
    tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
    tickOsc.connect(tickGain);
    tickGain.connect(ctx.destination);
    tickOsc.start(now);
    tickOsc.stop(now + 0.016);
  } else if (variant === "toggle" || variant === "latch") {
    // Crisp rocker switch or metallic lock latch snap
    osc.type = "triangle";
    const startFreq = variant === "latch" ? 540 : 460;
    const endFreq = variant === "latch" ? 920 : 290;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.036);
    filter.frequency.setValueAtTime(2400, now);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.044);
  } else {
    // Warm two-note completion chime
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.055);
    filter.frequency.setValueAtTime(3200, now);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

/**
 * Synthesizes a reliable, crisp mechanical switch click using Web Audio API
 * (waits cleanly for suspended contexts and cleans up ended nodes).
 */
export function playTactileClick(variant: TactileSoundVariant = "press"): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === "running") {
      scheduleSound(ctx, variant);
    } else if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === "running") {
            scheduleSound(ctx, variant);
          }
        })
        .catch(() => {});
    }
  } catch {
    // Ignore audio context restrictions cleanly
  }
}
