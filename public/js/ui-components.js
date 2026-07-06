export function renderLanguageSwitcher({
  supportedLanguages,
  currentLanguage,
  t
}) {
  return `
    <div class="language-switcher">
      ${supportedLanguages.map((language) => `
        <button
          class="language-button ${currentLanguage === language ? "active" : ""}"
          type="button"
          data-language="${language}"
        >
          ${language.toUpperCase()}
        </button>
      `).join("")}
    </div>
  `;
}

export function renderThemeToggle({
  currentTheme,
  t
}) {
  const isDark = currentTheme === "dark";

  return `
    <button
      id="themeToggleButton"
      class="theme-toggle"
      type="button"
      aria-label="${t("toggleTheme")}"
      title="${t("toggleTheme")}"
    >
      <span class="theme-toggle-icon">
        ${isDark ? "☾" : "☀"}
      </span>

      <span>
        ${isDark ? t("darkMode") : t("lightMode")}
      </span>
    </button>
  `;
}

export function renderConnectionCard({
  connectionStatus,
  t
}) {
  return `
    <section class="connection-card">
      <span>${t("connectionStatus")}</span>
      <strong>${t(connectionStatus)}</strong>
    </section>
  `;
}