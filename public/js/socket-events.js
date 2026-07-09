import {
  getActiveRoomSession,
  saveActiveRoomSession,
  clearActiveRoomSession
} from "./utils.js";

export function registerSocketEvents({
  socket,
  appState,
  render,
  t,
  showToast
}) {
  socket.on("connect", () => {
    appState.connectionStatus = "connected";
    appState.currentUser.socketId = socket.id;

    const activeSession = getActiveRoomSession();

    if (
      activeSession &&
      activeSession.roomCode &&
      activeSession.name &&
      activeSession.participantId
    ) {
      appState.currentUser.name = activeSession.name;
      appState.currentUser.participantId = activeSession.participantId;

      socket.emit("join_room", {
        roomCode: activeSession.roomCode,
        name: activeSession.name,
        participantId: activeSession.participantId
      });
    }

    render();
  });

  socket.on("disconnect", () => {
    appState.connectionStatus = "disconnected";
    render();
  });

  socket.on("connect_error", () => {
    appState.connectionStatus = "disconnected";
    render();
  });

  socket.on("room_created", ({ roomCode, participantId }) => {
    appState.screen = "room";
    appState.joinRoomCode = roomCode;
    appState.errorMessage = "";
    appState.successMessage = "";

    if (participantId) {
      appState.currentUser.participantId = participantId;
    }

    saveActiveRoomSession({
      roomCode,
      name: appState.currentUser.name,
      participantId: appState.currentUser.participantId
    });

    render();
  });

  socket.on("room_joined", ({ roomCode, participantId }) => {
    appState.screen = "room";
    appState.joinRoomCode = roomCode;
    appState.errorMessage = "";
    appState.successMessage = "";

    if (participantId) {
      appState.currentUser.participantId = participantId;
    }

    saveActiveRoomSession({
      roomCode,
      name: appState.currentUser.name,
      participantId: appState.currentUser.participantId
    });

    render();
  });

  socket.on("room_state", (room) => {
    appState.room = room;

    const currentParticipant =
      room.participants.find(
        (participant) =>
          participant.participantId === appState.currentUser.participantId
      ) ||
      room.participants.find(
        (participant) => participant.socketId === socket.id
      );

    if (currentParticipant) {
      appState.currentUser.socketId = currentParticipant.socketId;
      appState.currentUser.name = currentParticipant.name;
      appState.currentUser.isMaster = currentParticipant.isMaster;

      if (!currentParticipant.hasVoted) {
        appState.selectedVote = null;
      }
    }

    render();
  });

  socket.on("left_room", () => {
    clearActiveRoomSession();

    appState.screen = "home";
    appState.room = null;
    appState.selectedVote = null;
    appState.errorMessage = "";
    appState.successMessage = "";

    render();
  });

  socket.on("error_message", ({ code }) => {
    if (code === "ROOM_NOT_FOUND") {
      clearActiveRoomSession();
    }

    const message = t(code);

    appState.errorMessage = message;

    if (showToast) {
      showToast("error", message);
    }

    render();
  });
}