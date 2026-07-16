const ACTIVE_SESSION_KEY = "scrumPokerActiveSession";

export function getActiveRoomSession() {
  try {
    const savedSession = sessionStorage.getItem(ACTIVE_SESSION_KEY);

    if (!savedSession) {
      return null;
    }

    const parsedSession = JSON.parse(savedSession);

    if (!parsedSession.roomCode || !parsedSession.name) {
      return null;
    }

    return {
      roomCode: String(parsedSession.roomCode).trim().toUpperCase(),
      name: String(parsedSession.name).trim(),
      participantId: String(parsedSession.participantId || "").trim()
    };
  } catch {
    return null;
  }
}

export function saveActiveRoomSession({ roomCode, name, participantId }) {
  if (!roomCode || !name) {
    return;
  }

  sessionStorage.setItem(
    ACTIVE_SESSION_KEY,
    JSON.stringify({
      roomCode: String(roomCode).trim().toUpperCase(),
      name: String(name).trim(),
      participantId: String(participantId || "").trim()
    })
  );
}

export function clearActiveRoomSession() {
  sessionStorage.removeItem(ACTIVE_SESSION_KEY);
}