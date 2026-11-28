// Screenshot scaffolding: ?shot=start|play|sky|end&seed=7 puts the game into a
// fixed pose, then two paints later sets window.__shotReady for the harness.

const SHOTS = new Set(['start', 'play', 'sky', 'end']);

export function readParams() {
  const params = new URLSearchParams(window.location.search);
  const shotRaw = (params.get('shot') || '').toLowerCase();
  const shot = SHOTS.has(shotRaw) ? shotRaw : null;
  const seedRaw = Number(params.get('seed'));
  const seed = Number.isFinite(seedRaw) && params.get('seed') !== null ? seedRaw : 7;
  return { shot, seed };
}

/**
 * Paint the current frame twice, then announce readiness. Two rAFs keep the
 * first frame from landing before the DOM overlay has its fonts applied.
 */
export function signalReady(renderOnce) {
  let frame = 0;
  const step = () => {
    renderOnce();
    frame++;
    if (frame < 2) {
      requestAnimationFrame(step);
      return;
    }
    // One more turn so the browser has actually composited the frame.
    requestAnimationFrame(() => {
      window.__shotReady = true;
      document.documentElement.dataset.shotReady = '1';
    });
  };
  requestAnimationFrame(step);
}

export function waitForFonts() {
  if (document.fonts && document.fonts.ready) {
    return document.fonts.ready.catch(() => {});
  }
  return Promise.resolve();
}
