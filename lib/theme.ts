export const THEME_KEY = "vpd.theme";

const listeners = new Set<() => void>();

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const isLight = () => !document.documentElement.classList.contains("dark");

export function setLight(light: boolean): void {
  document.documentElement.classList.toggle("dark", !light);
  try {
    localStorage.setItem(THEME_KEY, light ? "light" : "dark");
  } catch {
    // Still changes for this visit.
  }
  listeners.forEach((listener) => listener());
}
