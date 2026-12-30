const OPEN_EVENT = 'openpalette';

export const openPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

export function onOpenPalette(open: () => void): () => void {
  window.addEventListener(OPEN_EVENT, open);
  return () => window.removeEventListener(OPEN_EVENT, open);
}
