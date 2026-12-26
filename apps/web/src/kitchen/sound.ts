import { useEffect, useState } from "react";

const audioContext = typeof AudioContext === "undefined" ? null : new AudioContext();
// Browsers do not treat a touch "pointerdown" as a user gesture, so audio must be unlocked on these events.
const UNLOCK_EVENTS = ["click", "touchend", "keydown"] as const;

export function useSoundReady() {
  const [ready, setReady] = useState(audioContext?.state === "running");
  useEffect(() => {
    if (!audioContext) return;
    const update = () => setReady(audioContext.state === "running");
    const unlock = () => void audioContext.resume();
    audioContext.addEventListener("statechange", update);
    for (const name of UNLOCK_EVENTS) addEventListener(name, unlock);
    return () => {
      audioContext.removeEventListener("statechange", update);
      for (const name of UNLOCK_EVENTS) removeEventListener(name, unlock);
    };
  }, []);
  return audioContext === null || ready;
}

export function ring() {
  if (audioContext?.state !== "running") return;
  [880, 1320].forEach((frequency, index) => {
    const start = audioContext.currentTime + index * 0.18;
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    tone.connect(volume).connect(audioContext.destination);
    tone.start(start);
    tone.stop(start + 0.5);
  });
}
