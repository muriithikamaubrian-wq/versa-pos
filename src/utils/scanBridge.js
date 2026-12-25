// React Navigation warns about (and can silently drop) non-serializable
// values like functions passed through route params. BarcodeScanScreen needs
// to hand its result back to whichever screen opened it, so instead of
// passing a callback through navigation params, the caller registers it here
// right before navigating, and BarcodeScanScreen reads it back out.

let pendingHandler = null;

export function setScanHandler(fn) {
  pendingHandler = fn;
}

export function consumeScanHandler() {
  const fn = pendingHandler;
  pendingHandler = null;
  return fn;
}
