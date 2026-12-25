import { useEffect, useState } from "react";

const ctx = typeof AudioContext === "undefined" ? null : new AudioContext();

/** Przeglądarka pozwala na dźwięk dopiero po pierwszym dotknięciu strony. */
export function useSoundReady() {
  const [ready, setReady] = useState(ctx?.state === "running");
  useEffect(() => {
    if (!ctx) return;
    const update = () => setReady(ctx.state === "running");
    const unlock = () => void ctx.resume();
    ctx.addEventListener("statechange", update);
    addEventListener("pointerdown", unlock);
    return () => {
      ctx.removeEventListener("statechange", update);
      removeEventListener("pointerdown", unlock);
    };
  }, []);
  return ctx === null || ready;
}

/** Dwa krótkie tony, jak dzwonek na wydawce. */
export function ring() {
  if (ctx?.state !== "running") return;
  [880, 1320].forEach((frequency, i) => {
    const start = ctx.currentTime + i * 0.18;
    const tone = ctx.createOscillator();
    const volume = ctx.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    tone.connect(volume).connect(ctx.destination);
    tone.start(start);
    tone.stop(start + 0.5);
  });
}
