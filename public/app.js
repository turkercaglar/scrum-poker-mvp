const socket = io();

const connectionStatusElement = document.getElementById("connectionStatus");
const createRoomButton = document.getElementById("createRoomButton");
const joinRoomButton = document.getElementById("joinRoomButton");
const nameInput = document.getElementById("nameInput");
const roomCodeInput = document.getElementById("roomCodeInput");

const appState = {
  connectionStatus: "connecting",
  currentUser: {
    name: "",
    isMaster: false
  },
  room: null
};

function renderConnectionStatus() {
  connectionStatusElement.classList.remove("connected", "disconnected");

  if (appState.connectionStatus === "connected") {
    connectionStatusElement.textContent = "Bağlandı";
    connectionStatusElement.classList.add("connected");
    return;
  }

  if (appState.connectionStatus === "disconnected") {
    connectionStatusElement.textContent = "Bağlantı koptu";
    connectionStatusElement.classList.add("disconnected");
    return;
  }

  if (appState.connectionStatus === "reconnecting") {
    connectionStatusElement.textContent = "Yeniden bağlanıyor...";
    return;
  }

  if (appState.connectionStatus === "error") {
    connectionStatusElement.textContent = "Bağlantı hatası";
    connectionStatusElement.classList.add("disconnected");
    return;
  }

  connectionStatusElement.textContent = "Bağlanıyor...";
}

function setConnectionStatus(status) {
  appState.connectionStatus = status;
  renderConnectionStatus();
}

socket.on("connect", () => {
  console.log("Socket bağlandı:", socket.id);
  setConnectionStatus("connected");
});

socket.on("disconnect", (reason) => {
  console.log("Socket bağlantısı koptu:", reason);
  setConnectionStatus("disconnected");
});

socket.on("connect_error", (error) => {
  console.log("Socket bağlantı hatası:", error.message);
  setConnectionStatus("error");
});

socket.io.on("reconnect_attempt", () => {
  console.log("Sunucuya yeniden bağlanmayı deniyor...");
  setConnectionStatus("reconnecting");
});

socket.io.on("reconnect", () => {
  console.log("Sunucuya yeniden bağlandı:", socket.id);
  setConnectionStatus("connected");
});

createRoomButton.addEventListener("click", () => {
  const name = nameInput.value.trim();

  if (!name) {
    alert("Lütfen adınızı girin.");
    return;
  }

  console.log("Oda oluşturulacak. Kullanıcı:", name);
});

joinRoomButton.addEventListener("click", () => {
  const name = nameInput.value.trim();
  const roomCode = roomCodeInput.value.trim();

  if (!name) {
    alert("Lütfen adınızı girin.");
    return;
  }

  if (!roomCode) {
    alert("Lütfen oda kodunu girin.");
    return;
  }

  console.log("Odaya katılınacak:", {
    name,
    roomCode
  });
});

renderConnectionStatus();