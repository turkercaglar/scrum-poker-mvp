export function createModalController({
  getModal,
  setModal,
  render,
  escapeHtml
}) {
  function showConfirmModal({
    title,
    message,
    confirmText,
    cancelText,
    variant = "default",
    onConfirm
  }) {
    setModal({
      title,
      message,
      confirmText,
      cancelText,
      variant,
      onConfirm
    });

    render();
  }

  function closeModal() {
    setModal(null);
    render();
  }

  function confirmModalAction() {
    const modal = getModal();

    if (!modal) {
      return;
    }

    const action = modal.onConfirm;

    setModal(null);
    render();

    if (typeof action === "function") {
      action();
    }
  }

  function renderModal() {
    const modal = getModal();

    if (!modal) {
      return "";
    }

    return `
      <div class="modal-overlay">
        <div class="modal-card modal-${escapeHtml(modal.variant)}">
          <div class="modal-icon">
            ${modal.variant === "danger" ? "!" : "?"}
          </div>

          <div class="modal-content">
            <h3>${escapeHtml(modal.title)}</h3>
            <p>${escapeHtml(modal.message)}</p>
          </div>

          <div class="modal-actions">
            <button
              id="modalCancelButton"
              class="modal-cancel-button"
              type="button"
            >
              ${escapeHtml(modal.cancelText)}
            </button>

            <button
              id="modalConfirmButton"
              class="modal-confirm-button"
              type="button"
            >
              ${escapeHtml(modal.confirmText)}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function bindModalEvents() {
    const modalCancelButton = document.getElementById("modalCancelButton");
    const modalConfirmButton = document.getElementById("modalConfirmButton");
    const modalOverlay = document.querySelector(".modal-overlay");

    if (modalCancelButton) {
      modalCancelButton.addEventListener("click", closeModal);
    }

    if (modalConfirmButton) {
      modalConfirmButton.addEventListener("click", confirmModalAction);
    }

    if (modalOverlay) {
      modalOverlay.addEventListener("click", (event) => {
        if (event.target === modalOverlay) {
          closeModal();
        }
      });
    }
  }

  return {
    showConfirmModal,
    renderModal,
    bindModalEvents
  };
}