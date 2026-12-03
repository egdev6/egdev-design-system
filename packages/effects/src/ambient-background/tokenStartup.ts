/** Keep startup diagnostics distinct from development-only prop and geometry warnings. */
export function warnStartupOnce(warned: { current: boolean }, message: string, cause?: unknown) {
  if (warned.current) {
    return;
  }
  warned.current = true;
  if (cause === undefined) {
    console.warn(message);
  } else {
    console.warn(message, cause);
  }
}

/** Read once now, then at most once per readiness opportunity. The renderer is not part of the retry. */
export function whenTokensReady<Colors>(
  root: HTMLElement,
  resolve: (style: CSSStyleDeclaration) => Colors | undefined,
  start: (colors: Colors) => void,
  unavailable: (cause: unknown) => void
): () => void {
  const document = root.ownerDocument;
  const view = document.defaultView ?? window;
  let active = true;
  let frame: number | null = null;
  let waitingForLoad = false;
  let readError: unknown;
  const read = () => {
    readError = undefined;
    try {
      return resolve(getComputedStyle(root));
    } catch (error) {
      readError = error;
      return undefined;
    }
  };
  const cancel = () => {
    active = false;
    if (frame !== null) {
      view.cancelAnimationFrame(frame);
      frame = null;
    }
    if (waitingForLoad) {
      view.removeEventListener('load', onLoad);
      waitingForLoad = false;
    }
  };
  const retry = () => {
    if (!active) {
      return;
    }
    const colors = read();
    if (colors !== undefined) {
      cancel();
      start(colors);
    } else if (frame === null && !waitingForLoad) {
      cancel();
      unavailable(readError);
    }
  };
  const onLoad = () => {
    waitingForLoad = false;
    retry();
  };

  const colors = read();
  if (colors !== undefined) {
    start(colors);
  } else {
    frame = view.requestAnimationFrame(() => {
      frame = null;
      retry();
    });
    if (document.readyState !== 'complete') {
      waitingForLoad = true;
      view.addEventListener('load', onLoad, { once: true });
    }
  }
  return cancel;
}
