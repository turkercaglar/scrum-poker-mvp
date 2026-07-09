export function escapeHtml(value) {
  return String(value || "")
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
  const normalizedName = String(name || "").trim();

  if (!normalizedName) {
    return language === "tr" ? "K" : "U";
  }

  const words = normalizedName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2);

  return words
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export function getOrCreateParticipantId() {
  const storageKey = "scrumPokerParticipantId";
  const existingParticipantId = sessionStorage.getItem(storageKey);

  if (existingParticipantId) {
    return existingParticipantId;
  }

  const participantId =
    window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  sessionStorage.setItem(storageKey, participantId);

  return participantId;
}

export function saveActiveRoomSession({ roomCode, name, participantId }) {
  if (!roomCode || !name || !participantId) {
    return;
  }

  sessionStorage.setItem(
    "scrumPokerActiveRoom",
    JSON.stringify({
      roomCode,
      name,
      participantId
    })
  );
}

export function getActiveRoomSession() {
  const rawSession = sessionStorage.getItem("scrumPokerActiveRoom");

  if (!rawSession) {
    return null;
  }

  try {
    const session = JSON.parse(rawSession);

    if (!session.roomCode || !session.name || !session.participantId) {
      return null;
    }

    return {
      roomCode: String(session.roomCode).trim().toUpperCase(),
      name: String(session.name).trim(),
      participantId: String(session.participantId).trim()
    };
  } catch {
    return null;
  }
}

export function clearActiveRoomSession() {
  sessionStorage.removeItem("scrumPokerActiveRoom");
}