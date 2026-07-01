/*
  Frontend ana dosyası.

  Bu dosyada:
  - Socket.IO bağlantısı kurulur.
  - Uygulamanın client-side state'i tutulur.
  - Ekran render edilir.
  - Kullanıcı aksiyonları socket event'lerine dönüştürülür.
*/

const socket = io();

const appElement = document.getElementById("app");

/*
  Scrum Poker'da kullanılacak kart değerleri.
  Şimdilik bu kartlar sadece arayüzde seçiliyor.
  Gün 7'de bu seçim server'a cast_vote event'i ile gönderilecek.
*/
const VOTING_CARDS = ["XXS", "XS", "S", "M", "L", "XL", "?"];

/*
  Merkezi frontend state.

  Bu yapı sayesinde DOM'u parça parça ve dağınık şekilde değiştirmek yerine
  state'i güncelliyoruz ve render() fonksiyonu ekranı yeniden çiziyor.
*/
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
  joinRoomCode: getInitialRoomCodeFromUrl(),
  errorMessage: "",
  successMessage: ""
};

/*
  URL içindeki ?room= parametresini okur.
  Davet linkiyle gelen kullanıcıda oda kodu inputunu otomatik doldurmak için kullanılır.
*/
function getInitialRoomCodeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const roomCode = params.get("room");

  if (!roomCode) {
    return "";
  }

  return roomCode.trim().toUpperCase();
}

/*
  Mevcut oda koduna göre paylaşılabilir davet linki üretir.
*/
function getInviteLink(roomCode) {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set("room", roomCode);

  return url.toString();
}

/*
  Kısa süreli başarılı işlem mesajı göstermek için kullanılır.
  Toast sistemini ileride daha gelişmiş hale getireceğiz.
*/
function setSuccessMessage(message) {
  appState.successMessage = message;
  render();

  setTimeout(() => {
    if (appState.successMessage === message) {
      appState.successMessage = "";
      render();
    }
  }, 2500);
}

/*
  HTML içine kullanıcıdan gelen metinleri basmadan önce güvenli hale getirir.
  Böylece basit XSS risklerini azaltmış oluruz.
*/
function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/*
  Bağlantı state'ini kullanıcıya gösterilecek Türkçe metne dönüştürür.
*/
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

/*
  Ana ekranı çizer.
  Kullanıcı buradan oda oluşturabilir veya var olan bir odaya katılabilir.
*/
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

      ${
        appState.successMessage
          ? `<div class="success-message">${escapeHtml(appState.successMessage)}</div>`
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
          value="${escapeHtml(appState.joinRoomCode)}"
        />
      </div>

      <div class="actions">
        <button id="joinRoomButton" class="secondary">Odaya Katıl</button>
      </div>
    </section>

    ${renderConnectionCard()}
  `;

  /*
    innerHTML ile ekran yeniden çizildiği için event listener'ları
    her render sonrası tekrar bağlamamız gerekir.
  */
  document.getElementById("createRoomButton").addEventListener("click", handleCreateRoom);
  document.getElementById("joinRoomButton").addEventListener("click", handleJoinRoom);
}

/*
  Oda ekranını çizer.
  Burada oda kodu, rol bilgisi, katılımcılar ve oylama kartları gösterilir.
*/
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
      ${
        appState.errorMessage
          ? `<div class="error-message">${escapeHtml(appState.errorMessage)}</div>`
          : ""
      }

      ${
       appState.successMessage
         ? `<div class="success-message">${escapeHtml(appState.successMessage)}</div>`
         : ""
      }

      <div class="room-header">
        <div>
          <span class="muted">Oda Kodu</span>
          <h2>${escapeHtml(room.code)}</h2>
        </div>

        <span class="role-badge">
          ${appState.currentUser.isMaster ? "Scrum Master" : "Katılımcı"}
        </span>
      </div>

      ${
        appState.currentUser.isMaster
          ? `
            <div class="invite-box">
              <label for="inviteLinkInput">Davet Linki</label>

              <div class="invite-row">
                <input
                  id="inviteLinkInput"
                  type="text"
                  readonly
                  value="${escapeHtml(getInviteLink(room.code))}"
                />

                <button id="copyInviteLinkButton" type="button">
                  Kopyala
                </button>
              </div>
            </div>
          `
          : ""
      }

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

      <div class="topic-box">
        <div class="section-title topic-title">
          <h3>Tahmin Edilen İş</h3>
        </div>

        ${
          appState.currentUser.isMaster
            ? `
              <div class="topic-display">
                ${
                  room.topic
                    ? `
                      <span class="muted">Mevcut başlık:</span>
                      <strong>${escapeHtml(room.topic)}</strong>
                    `
                    : `<span class="muted">Henüz tahmin başlığı girilmedi.</span>`
                }
              </div>

              <div class="topic-form">
                <input
                  id="topicInput"
                  type="text"
                  maxlength="80"
                  placeholder="Örn: Login ekranı tasarımı"
                  value="${escapeHtml(room.topic || "")}"
                />

                <button id="updateTopicButton" type="button">
                  Güncelle
                </button>
              </div>
            `
            : `
              <div class="topic-display">
                ${
                  room.topic
                    ? escapeHtml(room.topic)
                    : `<span class="muted">Henüz tahmin başlığı girilmedi.</span>`
                }
              </div>
            `
        }
      </div>
      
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
              ${room.votesRevealed ? "disabled" : ""}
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
              <br />
              <span class="muted">
                ${
                  room.votesRevealed
                    ? "Oylar açıldı. Bu değer artık diğer kullanıcılara görünüyor."
                    : "Bu değer diğer kullanıcılara oylar açılana kadar gösterilmez."
                }
              </span>
            </div>
          `
          : `
            <div class="selected-vote-info muted">
              Henüz kart seçmedin.
            </div>
          `
      }

      ${
        appState.currentUser.isMaster
          ? `
            <div class="master-controls">
              <button
                id="revealVotesButton"
                type="button"
                ${room.votesRevealed ? "disabled" : ""}
              >
                Oyları Aç
              </button>

              <button
                id="resetVotesButton"
                class="reset-button"
                type="button"
              >
                Sıfırla
              </button>
            </div>
          `
          : ""
      }

      ${renderVoteSummary()}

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

                  <div class="participant-role-actions">
                    ${
                      participant.isMaster
                      ? `<strong class="master-label">Scrum Master</strong>`
                      : `<span class="participant-label">Katılımcı</span>`
                    }

                    ${
                      appState.currentUser.isMaster && !participant.isMaster
                        ? `
                          <button
                            class="transfer-master-button"
                            type="button"
                            data-target-socket-id="${escapeHtml(participant.socketId)}"
                          >
                            Master Yap
                          </button>
                        `
                        : ""
                    }
                  </div>
                </div>

                <span class="vote-status">
                  ${
                    room.votesRevealed
                      ? participant.vote || "Oy vermedi"
                      : participant.hasVoted
                        ? "Oy verdi"
                        : "Oy bekleniyor"
                  }
                </span>
              </li>
            `;
          })
          .join("")}
      </ul>
      <div class="room-actions">
        <button id="leaveRoomButton" class="leave-button" type="button">
          Odadan Ayrıl
        </button>
      </div>
    </section>

    ${renderConnectionCard()}
  `;

  /*
    Kartlar render edildikten sonra her karta click event'i bağlıyoruz.
    Gün 6'da sadece frontend seçimini tutuyoruz.
  */
  document.querySelectorAll(".vote-card").forEach((button) => {
    button.addEventListener("click", () => {
      handleSelectVote(button.dataset.vote);
    });
  });

  const revealVotesButton = document.getElementById("revealVotesButton");

  if (revealVotesButton) {
    revealVotesButton.addEventListener("click", handleRevealVotes);
  }

  const resetVotesButton = document.getElementById("resetVotesButton");

if (resetVotesButton) {
  resetVotesButton.addEventListener("click", handleResetVotes);
}

const updateTopicButton = document.getElementById("updateTopicButton");
const topicInput = document.getElementById("topicInput");

const copyInviteLinkButton = document.getElementById("copyInviteLinkButton");

if (copyInviteLinkButton) {
  copyInviteLinkButton.addEventListener("click", handleCopyInviteLink);
}

if (updateTopicButton) {
  updateTopicButton.addEventListener("click", handleUpdateTopic);
}

if (topicInput) {
  topicInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      handleUpdateTopic();
    }
  });
}

const leaveRoomButton = document.getElementById("leaveRoomButton");

if (leaveRoomButton) {
  leaveRoomButton.addEventListener("click", handleLeaveRoom);
}

document.querySelectorAll(".transfer-master-button").forEach((button) => {
  button.addEventListener("click", () => {
    handleTransferMaster(button.dataset.targetSocketId);
  });
});

}


/*
  Oylar açıldıktan sonra kart bazlı oy dağılımını gösterir.
  Oylar kapalıyken bu bölüm render edilmez.
*/
function renderVoteSummary() {
  const room = appState.room;

  if (!room.votesRevealed || !room.voteSummary) {
    return "";
  }

  const maxVoteCount = Math.max(...Object.values(room.voteSummary), 1);

  return `
    <div class="section-title">
      <h3>Oy Dağılımı</h3>
    </div>

    <div class="vote-summary">
      ${VOTING_CARDS.map((card) => {
        const count = room.voteSummary[card] || 0;
        const widthPercent = (count / maxVoteCount) * 100;

        return `
          <div class="vote-summary-row">
            <span class="vote-summary-card">${escapeHtml(card)}</span>

            <div class="vote-summary-bar-wrapper">
              <div
                class="vote-summary-bar"
                style="width: ${widthPercent}%"
              ></div>
            </div>

            <strong>${count}</strong>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

/*
  Bağlantı durum kartını döndürür.
  Bu kart hem ana ekranda hem oda ekranında kullanılır.
*/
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

/*
  Ana render fonksiyonu.
  Uygulamanın hangi ekranda olduğunu appState.screen belirler.
*/
function render() {
  if (appState.screen === "room" && appState.room) {
    renderRoomScreen();
    return;
  }

  renderHomeScreen();
}

/*
  Kullanıcı "Oda Oluştur" butonuna bastığında çalışır.
  Önce client tarafında basit doğrulama yapar,
  sonra server'a create_room event'i gönderir.
*/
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

/*
  Kullanıcı "Odaya Katıl" butonuna bastığında çalışır.
  Oda kodu server tarafında normalize ve validate edilir.
*/
function handleJoinRoom() {
  const nameInput = document.getElementById("nameInput");
  const roomCodeInput = document.getElementById("roomCodeInput");

  const name = nameInput.value.trim();
  const roomCode = roomCodeInput.value.trim();
  appState.joinRoomCode = roomCode.toUpperCase();

  socket.emit("join_room", {
  name,
  roomCode: appState.joinRoomCode
  });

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

/*
  Kullanıcı bir kart seçtiğinde çalışır.
  Seçim önce frontend state'e yazılır, sonra server'a cast_vote event'i gönderilir.
*/
function handleSelectVote(vote) {
  if (!appState.room) {
    appState.errorMessage = "Önce bir odaya katılmalısın.";
    render();
    return;
  }

  if (appState.room.votesRevealed) {
    appState.errorMessage = "Oylar açıldıktan sonra oy değiştirilemez.";
    render();
    return;
  }

  appState.selectedVote = vote;
  render();

  socket.emit("cast_vote", {
    roomCode: appState.room.code,
    vote
  });

  console.log("Seçilen kart server'a gönderildi:", vote);
}

/*
  Scrum Master "Oyları Aç" butonuna bastığında çalışır.
  Gerçek yetki kontrolü server tarafında reveal_votes event'i içinde yapılır.
*/
function handleRevealVotes() {
  if (!appState.room) {
    appState.errorMessage = "Aktif oda bulunamadı.";
    render();
    return;
  }

  socket.emit("reveal_votes", {
    roomCode: appState.room.code
  });

  console.log("Oyları açma isteği gönderildi.");
}

/*
  Scrum Master "Sıfırla" butonuna bastığında çalışır.
  Yeni tahmin turu başlatmak için server'a reset_votes event'i gönderir.
*/
function handleResetVotes() {
  if (!appState.room) {
    appState.errorMessage = "Aktif oda bulunamadı.";
    render();
    return;
  }

  socket.emit("reset_votes", {
    roomCode: appState.room.code
  });

  console.log("Oyları sıfırlama isteği gönderildi.");
}

/*
  Scrum Master tahmin edilen iş başlığını güncellemek istediğinde çalışır.
  Gerçek yetki kontrolü server tarafında update_topic event'i içinde yapılır.
*/
function handleUpdateTopic() {
  if (!appState.room) {
    appState.errorMessage = "Aktif oda bulunamadı.";
    render();
    return;
  }

  const topicInput = document.getElementById("topicInput");
  const topic = topicInput.value.trim();

  if (topic.length > 80) {
    appState.errorMessage = "Tahmin başlığı en fazla 80 karakter olabilir.";
    render();
    return;
  }

  socket.emit("update_topic", {
    roomCode: appState.room.code,
    topic
  });

  console.log("Tahmin başlığı güncelleme isteği gönderildi:", topic);
}

/*
  Scrum Master davet linkini kopyalamak istediğinde çalışır.
*/
async function handleCopyInviteLink() {
  if (!appState.room) {
    appState.errorMessage = "Aktif oda bulunamadı.";
    render();
    return;
  }

  const inviteLink = getInviteLink(appState.room.code);

  try {
    await navigator.clipboard.writeText(inviteLink);
    appState.errorMessage = "";
    setSuccessMessage("Davet linki kopyalandı.");
  } catch (error) {
    /*
      Bazı tarayıcılarda veya güvenli olmayan ortamlarda clipboard API çalışmayabilir.
      Bu durumda basit fallback yöntemini kullanıyoruz.
    */
    const temporaryInput = document.createElement("input");
    temporaryInput.value = inviteLink;
    document.body.appendChild(temporaryInput);
    temporaryInput.select();
    document.execCommand("copy");
    document.body.removeChild(temporaryInput);

    appState.errorMessage = "";
    setSuccessMessage("Davet linki kopyalandı.");
  }
}

/*
  Kullanıcı "Odadan Ayrıl" butonuna bastığında çalışır.
  Server'a leave_room event'i gönderir.
*/
function handleLeaveRoom() {
  if (!appState.room) {
    appState.errorMessage = "Aktif oda bulunamadı.";
    render();
    return;
  }

  const shouldLeave = window.confirm("Odadan ayrılmak istediğine emin misin?");

  if (!shouldLeave) {
    return;
  }

  socket.emit("leave_room", {
    roomCode: appState.room.code
  });

  console.log("Odadan ayrılma isteği gönderildi.");
}

/*
  Scrum Master rolünü başka bir katılımcıya devretmek için çalışır.
  Gerçek yetki kontrolü server tarafında transfer_master event'i içinde yapılır.
*/
function handleTransferMaster(targetSocketId) {
  if (!appState.room) {
    appState.errorMessage = "Aktif oda bulunamadı.";
    render();
    return;
  }

  if (!appState.currentUser.isMaster) {
    appState.errorMessage = "Bu işlemi sadece Scrum Master yapabilir.";
    render();
    return;
  }

  const targetParticipant = appState.room.participants.find(
    (participant) => participant.socketId === targetSocketId
  );

  if (!targetParticipant) {
    appState.errorMessage = "Seçilen kullanıcı bulunamadı.";
    render();
    return;
  }

  const shouldTransfer = window.confirm(
    `${targetParticipant.name} yeni Scrum Master olsun mu?`
  );

  if (!shouldTransfer) {
    return;
  }

  socket.emit("transfer_master", {
    roomCode: appState.room.code,
    targetSocketId
  });

  console.log("Scrum Master devretme isteği gönderildi:", targetParticipant.name);
}

/*
  Socket bağlantısı başarılı olduğunda çalışır.
  socket.id mevcut tarayıcı sekmesinin geçici kimliğidir.
*/
socket.on("connect", () => {
  console.log("Socket bağlandı:", socket.id);

  appState.currentUser.socketId = socket.id;
  appState.connectionStatus = "connected";

  render();
});

/*
  Socket bağlantısı koptuğunda çalışır.
*/
socket.on("disconnect", (reason) => {
  console.log("Socket bağlantısı koptu:", reason);
  appState.connectionStatus = "disconnected";
  render();
});

/*
  Bağlantı kurulurken hata olursa çalışır.
*/
socket.on("connect_error", (error) => {
  console.log("Socket bağlantı hatası:", error.message);
  appState.connectionStatus = "error";
  render();
});

/*
  Socket.IO yeniden bağlanmayı denediğinde çalışır.
*/
socket.io.on("reconnect_attempt", () => {
  console.log("Sunucuya yeniden bağlanmayı deniyor...");
  appState.connectionStatus = "reconnecting";
  render();
});

/*
  Socket.IO yeniden bağlandığında çalışır.
*/
socket.io.on("reconnect", () => {
  console.log("Sunucuya yeniden bağlandı:", socket.id);
  appState.connectionStatus = "connected";
  render();
});

/*
  Server oda oluşturma işlemini başarıyla tamamladığında çalışır.
*/
socket.on("room_created", ({ roomCode, isMaster }) => {
  console.log("Oda oluşturuldu:", roomCode);

  appState.currentUser.isMaster = isMaster;
  appState.selectedVote = null;
  appState.screen = "room";
  appState.errorMessage = "";
});

/*
  Server odaya katılma işlemini başarıyla tamamladığında çalışır.
*/
socket.on("room_joined", ({ roomCode, isMaster }) => {
  console.log("Odaya katıldın:", roomCode);

  appState.currentUser.isMaster = isMaster;
  appState.selectedVote = null;
  appState.screen = "room";
  appState.errorMessage = "";
});

/*
  Oda state'i server'dan her geldiğinde çalışır.
  Katılımcı listesi, rol bilgisi ve oy durumu buradan güncellenir.
*/
socket.on("room_state", (roomState) => {
  console.log("Room state geldi:", roomState);

  const currentParticipant = roomState.participants.find(
    (participant) => participant.socketId === socket.id
  );

  /*
    Kullanıcının Scrum Master olup olmadığını room_state üzerinden güncelliyoruz.
    Bu ileride Master ayrılınca yeni Master atanması için önemli olacak.
  */
  if (currentParticipant) {
  appState.currentUser.isMaster = currentParticipant.isMaster;

  /*
    Reset sonrası server current participant için hasVoted false gönderir.
    Bu durumda frontend'deki seçili kartı da temizliyoruz.
  */
  if (!currentParticipant.hasVoted) {
    appState.selectedVote = null;
  }
}

  appState.room = roomState;
  appState.screen = "room";
  appState.errorMessage = "";

  render();
});

/*
  Server'dan hata mesajı geldiğinde çalışır.
  Kullanıcı oda ekranındaysa oda ekranında kalır, sadece hata mesajı state'e yazılır.
*/
socket.on("error_message", ({ message }) => {
  appState.errorMessage = message || "Bir hata oluştu.";
  render();
});

/*
  Server kullanıcının odadan başarıyla ayrıldığını bildirdiğinde çalışır.
  Kullanıcı ana ekrana döner.
*/
socket.on("left_room", () => {
  console.log("Odadan ayrılma onayı geldi.");

  appState.screen = "home";
  appState.room = null;
  appState.selectedVote = null;
  appState.currentUser.isMaster = false;
  appState.joinRoomCode = "";
  appState.errorMessage = "";
  appState.successMessage = "Odadan ayrıldın.";

  render();
});

/*
  Uygulama ilk açıldığında ilk ekranı çiziyoruz.
*/
render();