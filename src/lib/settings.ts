export type Theme = "light" | "dark" | "system";

const THEME_KEY = "ff_theme";
const SOUND_KEY = "ff_sound_on";

// --- Theme ---

export function getTheme(): Theme {
  // Dark is the app's default: anyone who hasn't chosen a theme gets the
  // evening palette. "system" remains available as an explicit choice.
  if (typeof window === "undefined") return "dark";
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") {
    return stored;
  }
  return "dark";
}

export function setTheme(theme: Theme): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(THEME_KEY, theme);
  if (theme === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", theme);
  }
}

// --- Sound ---

export function isSoundOn(): boolean {
  if (typeof window === "undefined") return true;
  const stored = localStorage.getItem(SOUND_KEY);
  if (stored === null) return true;
  return stored === "true";
}

export function setSoundOn(on: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SOUND_KEY, String(on));
}
