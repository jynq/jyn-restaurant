const STORAGE_KEY = "chunk-reload";
const MIN_INTERVAL_MS = 60_000;

export function reloadOnStaleChunks() {
  addEventListener("vite:preloadError", (event) => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(STORAGE_KEY)) < MIN_INTERVAL_MS) return;
      sessionStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch {
      return;
    }
    event.preventDefault();
    location.reload();
  });
}
