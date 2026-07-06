const DEFAULT_THEME = "light";
const SUPPORTED_THEMES = ["light", "dark"];

export function getInitialTheme() {
  const savedTheme = localStorage.getItem("scrumPokerTheme");

  if (SUPPORTED_THEMES.includes(savedTheme)) {
    return savedTheme;
  }

  if (
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }

  return DEFAULT_THEME;
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

export function getNextTheme(currentTheme) {
  return currentTheme === "dark" ? "light" : "dark";
}