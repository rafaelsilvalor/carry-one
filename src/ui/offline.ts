/**
 * Keeps the game on the device, to open without a network: docs/adr/0033. Only the published one, because
 * in `npm run dev` the files change all the time. Without it, or with an error, the game only needs the network.
 */
export function keepForOffline(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const worker = navigator.serviceWorker;
  const start = () => void worker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  // An installed game can stay for days without opening again: it only comes back to the screen.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) worker.getRegistration().then((registration) => registration?.update()).catch(() => {});
  });
  // After the first screen, which goes first on a slow network.
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
