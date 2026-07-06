export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function getInitialRoomCodeFromUrl() {
  const searchParams = new URLSearchParams(window.location.search);
  const roomCode = searchParams.get("room");

  return roomCode ? roomCode.trim().toUpperCase() : "";
}

export function getInviteLink(roomCode) {
  const url = new URL(window.location.href);

  url.searchParams.set("room", roomCode);

  return url.toString();
}

export function getParticipantInitials(name, language) {
  const safeName = typeof name === "string" ? name.trim() : "";

  if (!safeName) {
    return "?";
  }

  const parts = safeName.split(/\s+/).filter(Boolean);

  const initials = parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0] || "")
    .join("");

  return initials.toLocaleUpperCase(
    language === "tr" ? "tr-TR" : "en-US"
  );
}