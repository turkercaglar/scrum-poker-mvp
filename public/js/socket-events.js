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
    render();
  });

  socket.on("disconnect", () => {
    appState.connectionStatus = "disconnected";
    render();
  });

  socket.io.on("reconnect_attempt", () => {
    appState.connectionStatus = "reconnecting";
    render();
  });

  socket.io.on("reconnect", () => {
    appState.connectionStatus = "connected";
    appState.currentUser.socketId = socket.id;
    render();
  });

  socket.on("connect_error", () => {
    appState.connectionStatus = "disconnected";
    render();
  });

  socket.on("room_created", ({ roomCode }) => {
    appState.screen = "room";
    appState.joinRoomCode = roomCode;
    appState.errorMessage = "";
    appState.successMessage = "";
    appState.selectedVote = null;

    render();
  });

  socket.on("room_joined", ({ roomCode }) => {
    appState.screen = "room";
    appState.joinRoomCode = roomCode;
    appState.errorMessage = "";
    appState.successMessage = "";
    appState.selectedVote = null;

    render();
  });

  socket.on("room_state", (room) => {
    appState.room = room;

    const currentParticipant = room.participants.find(
      (participant) => participant.socketId === socket.id
    );

    if (currentParticipant) {
      appState.currentUser.name = currentParticipant.name;
      appState.currentUser.isMaster = currentParticipant.isMaster;

      if (!currentParticipant.hasVoted) {
        appState.selectedVote = null;
      }
    }

    render();
  });

  socket.on("left_room", () => {
    appState.screen = "home";
    appState.room = null;
    appState.selectedVote = null;
    appState.currentUser.isMaster = false;
    appState.joinRoomCode = "";
    appState.errorMessage = "";
    appState.successMessage = "";

    showToast("success", t("leftRoomSuccess"));
  });

  socket.on("error_message", (payload = {}) => {
    const { code, message } = payload;

    const errorMessage = code
      ? t(code)
      : message || t("GENERIC_ERROR");

    appState.errorMessage = "";
    showToast("error", errorMessage);
  });
}