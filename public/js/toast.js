let toastTimeoutId = null;

function getToastIcon(type) {
  if (type === "success") {
    return "✓";
  }

  if (type === "error") {
    return "!";
  }

  return "i";
}

export function createToastController({
  getToast,
  setToast,
  render,
  escapeHtml
}) {
  function showToast(type, message) {
    setToast({
      type,
      message
    });

    if (toastTimeoutId) {
      clearTimeout(toastTimeoutId);
    }

    render();

    toastTimeoutId = setTimeout(() => {
      setToast(null);
      render();
    }, 3000);
  }

  function closeToast() {
    if (toastTimeoutId) {
      clearTimeout(toastTimeoutId);
    }

    setToast(null);
    render();
  }

  function renderToast() {
    const toast = getToast();

    if (!toast) {
      return "";
    }

    return `
      <div class="toast-container">
        <div class="toast toast-${escapeHtml(toast.type)}">
          <div class="toast-icon">
            ${getToastIcon(toast.type)}
          </div>

          <div class="toast-message">
            ${escapeHtml(toast.message)}
          </div>

          <button
            class="toast-close-button"
            type="button"
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      </div>
    `;
  }

  function bindToastEvents() {
    const toastCloseButton = document.querySelector(".toast-close-button");

    if (!toastCloseButton) {
      return;
    }

    toastCloseButton.addEventListener("click", closeToast);
  }

  return {
    showToast,
    renderToast,
    bindToastEvents
  };
}