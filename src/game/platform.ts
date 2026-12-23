/**
 * Which headset family the page runs on. PICO Browser and PICO's web view name
 * themselves in the user agent; the PICO app also adds ?pico to its address.
 */
const params = () => new URLSearchParams(location.search);

export const isPico = (): boolean => params().has('pico') || /\bpico/i.test(navigator.userAgent);

/** The bridge that the PICO app gives to the page it shows in its own panel. */
export interface PicoApp {
  /** Open the game in PICO Browser, where VR starts. */
  openBrowser(): void;
}

export const picoApp = (): PicoApp | null =>
  (window as unknown as { ShadowfolkApp?: PicoApp }).ShadowfolkApp ?? null;
