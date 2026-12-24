/**
 * Runs in the page. Nothing holds back a page without a graphics card: it asks for pictures faster than they are drawn, and
 * captures or gestures then wait behind minutes of them. Reading one pixel waits for the picture to be finished before
 * asking for the next.
 */
export function steady() {
  const gl = window.mandat.view.r.getContext(),
    px = new Uint8Array(4),
    beat = () => {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      requestAnimationFrame(beat);
    };
  beat();
}
