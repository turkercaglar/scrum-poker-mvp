const socket = io();

const appElement = document.getElementById("app");

const VOTING_CARDS = ["XXS", "XS", "S", "M", "L", "XL", "?"];

const appState = {
  screen: "home",
  connectionStatus: "connecting",
  currentUser: {
    socketId: "",
    name: "",
    isMaster: false
  },
  room: null,
  selectedVote: null,
  errorMessage: ""
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getConnectionStatusText() {
  if (appState.connectionStatus === "connected") {
    return "Bağlandı";
  }

  if (appState.connectionStatus === "disconnected") {
    return "Bağlantı koptu";
  }

  if (appState.connectionStatus === "reconnecting") {
    return "Yeniden bağlanıyor...";
  }

  if (appState.connectionStatus === "error") {
    return "Bağlantı hatası";
  }

  return "Bağlanıyor...";
}

function renderHomeScreen() {
  appElement.innerHTML = `
    <section class="hero">
      <h1>Scrum Poker</h1>
      <p>Gerçek zamanlı sprint tahminleme uygulaması</p>
    </section>

    <section class="card">
      <h2>Başla</h2>

      ${
        appState.errorMessage
          ? `<div class="error-message">${escapeHtml(appState.errorMessage)}</div>`
          : ""
      }

      <div class="form-group">
        <label for="nameInput">Adınız</label>
        <input
          id="nameInput"
          type="text"
          maxlength="24"
          placeholder="Örn: Türker"
          value="${escapeHtml(appState.currentUser.name)}"
        />
      </div>

      <div class="actions">
        <button id="createRoomButton">Oda Oluştur</button>
      </div>

      <div class="divider">
        <span>veya</span>
      </div>

      <div class="form-group">
        <label for="roomCodeInput">Oda Kodu</label>
        <input
          id="roomCodeInput"
          type="text"
          maxlength="6"
          placeholder="Örn: X7B9K2"
        />
      </div>

      <div class="actions">
        <button id="joinRoomButton" class="secondary">Odaya Katıl</button>
      </div>
    </section>

    ${renderConnectionCard()}
  `;

  document.getElementById("createRoomButton").addEventListener("click", handleCreateRoom);
  document.getElementById("joinRoomButton").addEventListener("click", handleJoinRoom);
}

function renderRoomScreen() {
  const room = appState.room;
  const participantCount = room.participants.length;

  appElement.innerHTML = `
    <section class="hero">
      <h1>Scrum Poker</h1>
      <p>
        ${
          appState.currentUser.isMaster
            ? "Scrum Master olarak odayı yönetiyorsun."
            : "Odaya katıldın. Tahmin turunu bekleyebilirsin."
        }
      </p>
    </section>

    <section class="card">
      <div class="room-header">
        <div>
          <span class="muted">Oda Kodu</span>
          <h2>${escapeHtml(room.code)}</h2>
        </div>

        <span class="role-badge">
          ${appState.currentUser.isMaster ? "Scrum Master" : "Katılımcı"}
        </span>
      </div>

      <div class="room-meta">
        <div>
          <span class="muted">Katılımcı Sayısı</span>
          <strong>${participantCount}</strong>
        </div>

        <div>
          <span class="muted">Oy Durumu</span>
          <strong>${room.voteProgress.votedCount} / ${room.voteProgress.totalCount}</strong>
        </div>
      </div>

      <div class="info-box">
        Bu oda şu anda server belleğinde tutuluyor. Sayfayı yenilersen MVP kapsamında oturum korunmaz.
      </div>

      <div class="section-title">
        <h3>Oylama Kartları</h3>
      </div>

      <div class="voting-cards">
        ${VOTING_CARDS.map((card) => {
          const isSelected = appState.selectedVote === card;

          return `
            <button
              class="vote-card ${isSelected ? "selected" : ""}"
              data-vote="${escapeHtml(card)}"
              type="button"
            >
              ${escapeHtml(card)}
            </button>
          `;
        }).join("")}
      </div>

      ${
        appState.selectedVote
          ? `
            <div class="selected-vote-info">
              Seçtiğin kart: <strong>${escapeHtml(appState.selectedVote)}</strong>
            </div>
          `
          : `
            <div class="selected-vote-info muted">
              Henüz kart seçmedin.
            </div>
          `
      }

      <div class="section-title">
        <h3>Katılımcılar</h3>
      </div>

      <ul class="participant-list">
        ${room.participants
          .map((participant) => {
            const isCurrentUser = participant.socketId === socket.id;

            return `
              <li class="${isCurrentUser ? "current-user" : ""}">
                <div class="participant-main">
                  <span class="participant-name">
                    ${escapeHtml(participant.name)}
                    ${isCurrentUser ? `<small>Sen</small>` : ""}
                  </span>

                  ${
                    participant.isMaster
                      ? `<strong class="master-label">Scrum Master</strong>`
                      : `<span class="participant-label">Katılımcı</span>`
                  }
                </div>

                <span class="vote-status">
                  ${
                    participant.hasVoted
                      ? "Oy verdi"
                      : "Oy bekleniyor"
                  }
                </span>
              </li>
            `;
          })
          .join("")}
      </ul>
    </section>

    ${renderConnectionCard()}
  `;

  document.querySelectorAll(".vote-card").forEach((button) => {
    button.addEventListener("click", () => {
      handleSelectVote(button.dataset.vote);
    });
  });
}

function renderConnectionCard() {
  const statusClass =
    appState.connectionStatus === "connected"
      ? "connected"
      : appState.connectionStatus === "disconnected" || appState.connectionStatus === "error"
        ? "disconnected"
        : "";

  return `
    <section class="status-card">
      <span>Bağlantı Durumu:</span>
      <strong class="${statusClass}">
        ${getConnectionStatusText()}
      </strong>
    </section>
  `;
}

function render() {
  if (appState.screen === "room" && appState.room) {
    renderRoomScreen();
    return;
  }

  renderHomeScreen();
}

function handleCreateRoom() {
  const nameInput = document.getElementById("nameInput");
  const name = nameInput.value.trim();

  if (!name) {
    appState.errorMessage = "Lütfen adınızı girin.";
    render();
    return;
  }

  if (name.length > 24) {
    appState.errorMessage = "İsim en fazla 24 karakter olabilir.";
    render();
    return;
  }

  appState.currentUser.name = name;
  appState.errorMessage = "";

  socket.emit("create_room", {
    name
  });
}

function handleJoinRoom() {
  const nameInput = document.getElementById("nameInput");
  const roomCodeInput = document.getElementById("roomCodeInput");

  const name = nameInput.value.trim();
  const roomCode = roomCodeInput.value.trim();

  if (!name) {
    appState.errorMessage = "Lütfen adınızı girin.";
    render();
    return;
  }

  if (name.length > 24) {
    appState.errorMessage = "İsim en fazla 24 karakter olabilir.";
    render();
    return;
  }

  if (!roomCode) {
    appState.errorMessage = "Lütfen oda kodunu girin.";
    render();
    return;
  }

  appState.currentUser.name = name;
  appState.errorMessage = "";

  socket.emit("join_room", {
    name,
    roomCode
  });
}

function handleSelectVote(vote) {
  appState.selectedVote = vote;
  render();

  console.log("Seçilen kart:", vote);

  // Gün 7'de burada server'a oy göndereceğiz:
  // socket.emit("cast_vote", {
  //   roomCode: appState.room.code,
  //   vote
  // });
}

socket.on("connect", () => {
  console.log("Socket bağlandı:", socket.id);

  appState.currentUser.socketId = socket.id;
  appState.connectionStatus = "connected";

  render();
});

socket.on("disconnect", (reason) => {
  console.log("Socket bağlantısı koptu:", reason);
  appState.connectionStatus = "disconnected";
  render();
});

socket.on("connect_error", (error) => {
  console.log("Socket bağlantı hatası:", error.message);
  appState.connectionStatus = "error";
  render();
});

socket.io.on("reconnect_attempt", () => {
  console.log("Sunucuya yeniden bağlanmayı deniyor...");
  appState.connectionStatus = "reconnecting";
  render();
});

socket.io.on("reconnect", () => {
  console.log("Sunucuya yeniden bağlandı:", socket.id);
  appState.connectionStatus = "connected";
  render();
});

socket.on("room_created", ({ roomCode, isMaster }) => {
  console.log("Oda oluşturuldu:", roomCode);

  appState.currentUser.isMaster = isMaster;
  appState.selectedVote = null;
  appState.screen = "room";
  appState.errorMessage = "";
});

socket.on("room_joined", ({ roomCode, isMaster }) => {
  console.log("Odaya katıldın:", roomCode);

  appState.currentUser.isMaster = isMaster;
  appState.selectedVote = null;
  appState.screen = "room";
  appState.errorMessage = "";
});

socket.on("room_state", (roomState) => {
  console.log("Room state geldi:", roomState);

  const currentParticipant = roomState.participants.find(
    (participant) => participant.socketId === socket.id
  );

  if (currentParticipant) {
    appState.currentUser.isMaster = currentParticipant.isMaster;
  }

  appState.room = roomState;
  appState.screen = "room";

  render();
});

socket.on("error_message", ({ message }) => {
  appState.errorMessage = message || "Bir hata oluştu.";
  appState.screen = "home";
  render();
});

render();