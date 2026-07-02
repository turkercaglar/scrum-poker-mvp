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

const DEFAULT_LANGUAGE = "tr";
const SUPPORTED_LANGUAGES = ["tr", "en"];

const DEFAULT_THEME = "light";
const SUPPORTED_THEMES = ["light", "dark"];

const IS_DEVELOPMENT =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

/*
  Kullanıcının seçtiği dili localStorage'dan okur.
  Desteklenmeyen bir değer varsa Türkçe'ye döner.
*/
function getInitialLanguage() {
  const savedLanguage = localStorage.getItem("scrumPokerLanguage");

  if (SUPPORTED_LANGUAGES.includes(savedLanguage)) {
    return savedLanguage;
  }

  return DEFAULT_LANGUAGE;
}

function getInitialTheme() {
  const savedTheme = localStorage.getItem("scrumPokerTheme");

  if (SUPPORTED_THEMES.includes(savedTheme)) {
    return savedTheme;
  }

  if (
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }

  return DEFAULT_THEME;
}

/*
  Uygulamadaki sabit metinleri burada tutuyoruz.
  Böylece HTML içinde doğrudan Türkçe/İngilizce yazmak yerine t("key") kullanacağız.
*/
const translations = {
  tr: {
    appTitle: "Scrum Poker",
    appSubtitle: "Takımınızla gerçek zamanlı tahmin oturumu oluşturun.",
    language: "Dil",

    yourName: "Adınız",
    namePlaceholder: "Örn: Türker",
    createRoom: "Oda Oluştur",
    orJoinExistingRoom: "veya mevcut bir odaya katıl",
    roomCode: "Oda Kodu",
    roomCodePlaceholder: "Örn: ABC123",
    joinRoom: "Odaya Katıl",

    scrumMaster: "Scrum Master",
    participant: "Katılımcı",
    participants: "Katılımcılar",
    participantCount: "Katılımcı Sayısı",
    you: "Sen",
    vote: "Oy",
    noVote: "Oy yok",

    inviteLink: "Davet Linki",
    copy: "Kopyala",

    estimatedWork: "Tahmin Edilen İş",
    currentTopic: "Mevcut başlık:",
    noTopicYet: "Henüz tahmin başlığı girilmedi.",
    topicPlaceholder: "Örn: Login ekranı tasarımı",
    update: "Güncelle",

    votingCards: "Oylama Kartları",
    selectedCard: "Seçtiğin kart:",
    noCardSelected: "Henüz kart seçmedin.",
    voteHiddenInfo: "Bu değer diğer kullanıcılara oylar açılana kadar gösterilmez.",
    voteRevealedInfo: "Oylar açıldı. Bu değer artık diğer kullanıcılara görünüyor.",
    waitingForVote: "Oy bekleniyor",
    voteUsed: "Oy verdi",
    voteRevealed: "Oy açıldı",
    voteProgress: "Oy Durumu",
    voteSummary: "Oy Dağılımı",

    revealVotes: "Oyları Aç",
    resetVotes: "Oyları Sıfırla",
    voteSummary: "Oy Dağılımı",
    noVotesYet: "Henüz oy yok.",

    makeMaster: "Master Yap",
    leaveRoom: "Odadan Ayrıl",

    roomStoredInMemory:
      "Bu oda şu anda server belleğinde tutuluyor. Sayfayı yenilersen MVP kapsamında durumu korumayız.",

    masterRoomDescription:
      "Scrum Master olarak odayı yönetiyorsun. Takımı katılıma, tahmin turunu belirleyebilirsin.",
    participantRoomDescription:
      "Takıma katıldın. Tahmin turunu bekleyebilir ve kart seçebilirsin.",

    connectionStatus: "Bağlantı Durumu",
    connected: "Bağlandı",
    connecting: "Bağlanıyor",
    disconnected: "Bağlantı koptu",
    reconnecting: "Yeniden bağlanıyor",

    confirmLeaveRoom: "Odadan ayrılmak istediğine emin misin?",
    confirmTransferMaster: "yeni Scrum Master olsun mu?",

    errorActiveRoomNotFound: "Aktif oda bulunamadı.",
    errorOnlyMasterCanDoThis: "Bu işlemi sadece Scrum Master yapabilir.",
    errorSelectedUserNotFound: "Seçilen kullanıcı bulunamadı.",

    leftRoomSuccess: "Odadan ayrıldın.",
    inviteLinkCopied: "Davet linki kopyalandı.",

    GENERIC_ERROR: "Bir hata oluştu.",
    NAME_REQUIRED: "Ad alanı boş olamaz.",
    NAME_TOO_LONG: "Ad en fazla 24 karakter olabilir.",
    ROOM_CODE_REQUIRED: "Oda kodu boş olamaz.",
    ROOM_CODE_LENGTH: "Oda kodu 6 karakter olmalıdır.",
    ROOM_CODE_INVALID: "Oda kodu sadece harf ve rakamlardan oluşmalıdır.",
    ROOM_NOT_FOUND: "Oda bulunamadı.",
    INVALID_VOTE: "Geçersiz oy seçimi.",
    VOTES_ALREADY_REVEALED: "Oylar açıldıktan sonra oy değiştirilemez.",
    PARTICIPANT_NOT_FOUND: "Katılımcı bulunamadı.",
    ONLY_MASTER_CAN_REVEAL: "Oyları sadece Scrum Master açabilir.",
    ONLY_MASTER_CAN_RESET: "Oyları sadece Scrum Master sıfırlayabilir.",
    ONLY_MASTER_CAN_UPDATE_TOPIC: "Tahmin başlığını sadece Scrum Master güncelleyebilir.",
    TOPIC_INVALID: "Tahmin başlığı geçerli değil.",
    TOPIC_TOO_LONG: "Tahmin başlığı en fazla 80 karakter olabilir.",
    ALREADY_NOT_IN_ROOM: "Zaten aktif bir odada değilsin.",
    NOT_ALLOWED_TO_LEAVE_ROOM: "Bu odadan ayrılma yetkin yok.",
    INVALID_MASTER_TARGET: "Yeni Scrum Master seçimi geçerli değil.",
    ONLY_MASTER_CAN_TRANSFER: "Scrum Master rolünü sadece mevcut Scrum Master devredebilir.",
    ALREADY_MASTER: "Zaten Scrum Master sensin.",
    TARGET_USER_NOT_FOUND: "Seçilen kullanıcı odada bulunamadı.",

    homeBadge: "Gerçek zamanlı takım tahmini",
    homeFeatureRealtime: "Canlı oda",
    homeFeatureBlindVoting: "Gizli oylama",
    homeFeatureSummary: "Oy dağılımı",
    createRoomHelp: "Yeni bir tahmin oturumu başlat.",
    joinRoomHelp: "Takım arkadaşının paylaştığı oda kodunu gir.",
    sessionBoard: "Oturum Panosu",
    roomOverview: "Oda Özeti",
    teamPanel: "Takım",
    votesCompleted: "Oy Tamamlanma",
    roundStatus: "Tur Durumu",
    roundOpen: "Oylama açık",
    roundRevealed: "Oylar açıldı",
    theme: "Tema",
    darkMode: "Koyu Mod", 
    lightMode: "Açık Mod",
    toggleTheme: "Tema değiştir",
    cancel: "İptal",
    confirm: "Onayla",
    leaveRoomTitle: "Odadan Ayrıl",
    transferMasterTitle: "Scrum Master Devret",
    transferMasterConfirmButton: "Devret",
    transferMasterMessage: "{name} yeni Scrum Master olsun mu?",
  },

  en: {
    appTitle: "Scrum Poker",
    appSubtitle: "Create a real-time estimation session with your team.",
    language: "Language",

    yourName: "Your Name",
    namePlaceholder: "e.g. Alex",
    createRoom: "Create Room",
    orJoinExistingRoom: "or join an existing room",
    roomCode: "Room Code",
    roomCodePlaceholder: "e.g. ABC123",
    joinRoom: "Join Room",

    scrumMaster: "Scrum Master",
    participant: "Participant",
    participants: "Participants",
    participantCount: "Participant Count",
    you: "You",
    vote: "Vote",
    noVote: "No vote",

    inviteLink: "Invite Link",
    copy: "Copy",

    estimatedWork: "Estimated Work",
    currentTopic: "Current topic:",
    noTopicYet: "No estimation topic has been set yet.",
    topicPlaceholder: "e.g. Login screen design",
    update: "Update",

    votingCards: "Voting Cards",
    selectedCard: "Selected card:",
    noCardSelected: "You have not selected a card yet.",
    voteHiddenInfo: "This value is hidden from other users until votes are revealed.",
    voteRevealedInfo: "Votes are revealed. This value is now visible to other users.",
    waitingForVote: "Waiting for vote",
    voteUsed: "Voted",
    voteRevealed: "Vote revealed",
    voteProgress: "Vote Progress",
    voteSummary: "Vote Summary",

    revealVotes: "Reveal Votes",
    resetVotes: "Reset Votes",
    voteSummary: "Vote Summary",
    noVotesYet: "No votes yet.",

    makeMaster: "Make Master",
    leaveRoom: "Leave Room",

    roomStoredInMemory:
      "This room is currently stored in server memory. If you refresh the page, the MVP does not preserve the state.",

    masterRoomDescription:
      "You are managing this room as the Scrum Master. You can guide the team and set the estimation topic.",
    participantRoomDescription:
      "You joined the team. You can wait for the estimation round and select a card.",

    connectionStatus: "Connection Status",
    connected: "Connected",
    connecting: "Connecting",
    disconnected: "Disconnected",
    reconnecting: "Reconnecting",

    confirmLeaveRoom: "Are you sure you want to leave the room?",
    confirmTransferMaster: "become the new Scrum Master?",

    errorActiveRoomNotFound: "Active room was not found.",
    errorOnlyMasterCanDoThis: "Only the Scrum Master can do this.",
    errorSelectedUserNotFound: "Selected user was not found.",

    leftRoomSuccess: "You left the room.",
    inviteLinkCopied: "Invite link copied.",

    GENERIC_ERROR: "Something went wrong.",
    NAME_REQUIRED: "Name cannot be empty.",
    NAME_TOO_LONG: "Name can be at most 24 characters.",
    ROOM_CODE_REQUIRED: "Room code cannot be empty.",
    ROOM_CODE_LENGTH: "Room code must be 6 characters.",
    ROOM_CODE_INVALID: "Room code can only contain letters and numbers.",
    ROOM_NOT_FOUND: "Room not found.",
    INVALID_VOTE: "Invalid vote selection.",
    VOTES_ALREADY_REVEALED: "Votes cannot be changed after they are revealed.",
    PARTICIPANT_NOT_FOUND: "Participant not found.",
    ONLY_MASTER_CAN_REVEAL: "Only the Scrum Master can reveal votes.",
    ONLY_MASTER_CAN_RESET: "Only the Scrum Master can reset votes.",
    ONLY_MASTER_CAN_UPDATE_TOPIC: "Only the Scrum Master can update the estimation topic.",
    TOPIC_INVALID: "Estimation topic is invalid.",
    TOPIC_TOO_LONG: "Estimation topic can be at most 80 characters.",
    ALREADY_NOT_IN_ROOM: "You are not in an active room.",
    NOT_ALLOWED_TO_LEAVE_ROOM: "You are not allowed to leave this room.",
    INVALID_MASTER_TARGET: "New Scrum Master selection is invalid.",
    ONLY_MASTER_CAN_TRANSFER: "Only the current Scrum Master can transfer the Scrum Master role.",
    ALREADY_MASTER: "You are already the Scrum Master.",
    TARGET_USER_NOT_FOUND: "Selected user was not found in the room.",

    homeBadge: "Real-time team estimation",
    homeFeatureRealtime: "Live room",
    homeFeatureBlindVoting: "Blind voting",
    homeFeatureSummary: "Vote summary",
    createRoomHelp: "Start a new estimation session.",
    joinRoomHelp: "Enter the room code shared by your teammate.",
    sessionBoard: "Session Board",
    roomOverview: "Room Overview",
    teamPanel: "Team",
    votesCompleted: "Votes Completed",
    roundStatus: "Round Status",
    roundOpen: "Voting open",
    roundRevealed: "Votes revealed",
    theme: "Theme",
    darkMode: "Dark Mode",
    lightMode: "Light Mode",
    toggleTheme: "Toggle theme",
    cancel: "Cancel",
    confirm: "Confirm",
    leaveRoomTitle: "Leave Room",
    transferMasterTitle: "Transfer Scrum Master",
    transferMasterConfirmButton: "Transfer",
    transferMasterMessage: "Should {name} become the new Scrum Master?",
  }
};

/*
  Verilen key'e göre aktif dildeki metni döndürür.
  Çeviri eksikse önce Türkçe'ye, o da yoksa key'in kendisine döner.
*/
function t(key) {
  const selectedLanguage = translations[appState.language] || translations.tr;
  const translatedText = selectedLanguage[key];

  if (!translatedText) {
    console.warn(`Eksik çeviri anahtarı: ${key}`);
    return translations.tr[key] || key;
  }

  return translatedText;
}

function tWithParams(key, params = {}) {
  let text = t(key);

  Object.entries(params).forEach(([paramKey, paramValue]) => {
    text = text.replaceAll(`{${paramKey}}`, String(paramValue));
  });

  return text;
}

/*
  Dil değiştirme butonlarını üretir.
*/
function renderLanguageSwitcher() {
  return `
    <div class="language-switcher" aria-label="${t("language")}">
      <button
        type="button"
        class="language-button ${appState.language === "tr" ? "active" : ""}"
        data-language="tr"
      >
        TR
      </button>

      <button
        type="button"
        class="language-button ${appState.language === "en" ? "active" : ""}"
        data-language="en"
      >
        EN
      </button>
    </div>
  `;
}

function applyTheme() {
  document.documentElement.dataset.theme = appState.theme;
}

function renderThemeToggle() {
  const isDark = appState.theme === "dark";

  return `
    <button
      id="themeToggleButton"
      class="theme-toggle"
      type="button"
      aria-label="${t("toggleTheme")}"
      title="${t("toggleTheme")}"
    >
      <span class="theme-toggle-icon">
        ${isDark ? "☾" : "☀"}
      </span>

      <span>
        ${isDark ? t("darkMode") : t("lightMode")}
      </span>
    </button>
  `;
}

function bindThemeToggleEvents() {
  const themeToggleButton = document.getElementById("themeToggleButton");

  if (!themeToggleButton) {
    return;
  }

  themeToggleButton.addEventListener("click", () => {
    appState.theme = appState.theme === "dark" ? "light" : "dark";

    localStorage.setItem("scrumPokerTheme", appState.theme);

    applyTheme();
    render();
  });
}

/*
  Dil butonlarına click event'i bağlar.
*/
function bindLanguageSwitcherEvents() {
  document.querySelectorAll(".language-button").forEach((button) => {
    button.addEventListener("click", () => {
      const selectedLanguage = button.dataset.language;

      if (!SUPPORTED_LANGUAGES.includes(selectedLanguage)) {
        return;
      }

      appState.language = selectedLanguage;
      localStorage.setItem("scrumPokerLanguage", selectedLanguage);

      render();
    });
  });
}

/*
  Merkezi frontend state.

  Bu yapı sayesinde DOM'u parça parça ve dağınık şekilde değiştirmek yerine
  state'i güncelliyoruz ve render() fonksiyonu ekranı yeniden çiziyor.
*/
const appState = {
  screen: "home",
  language: getInitialLanguage(),
  theme: getInitialTheme(),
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
  successMessage: "",
  toast: null,
  modal: null,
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
  appState.successMessage = "";
  showToast("success", message);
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

let toastTimeoutId = null;

function showToast(type, message) {
  appState.toast = {
    type,
    message
  };

  if (toastTimeoutId) {
    clearTimeout(toastTimeoutId);
  }

  render();

  toastTimeoutId = setTimeout(() => {
    appState.toast = null;
    render();
  }, 3000);
}

function closeToast() {
  if (toastTimeoutId) {
    clearTimeout(toastTimeoutId);
  }

  appState.toast = null;
  render();
}

function getToastIcon(type) {
  if (type === "success") {
    return "✓";
  }

  if (type === "error") {
    return "!";
  }

  return "i";
}

function renderToast() {
  if (!appState.toast) {
    return "";
  }

  return `
    <div class="toast-container">
      <div class="toast toast-${escapeHtml(appState.toast.type)}">
        <div class="toast-icon">
          ${getToastIcon(appState.toast.type)}
        </div>

        <div class="toast-message">
          ${escapeHtml(appState.toast.message)}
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

function getParticipantInitials(name) {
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
    appState.language === "tr" ? "tr-TR" : "en-US"
  );
}

function showConfirmModal({
  title,
  message,
  confirmText = t("confirm"),
  cancelText = t("cancel"),
  variant = "default",
  onConfirm
}) {
  appState.modal = {
    title,
    message,
    confirmText,
    cancelText,
    variant,
    onConfirm
  };

  render();
}

function closeModal() {
  appState.modal = null;
  render();
}

function confirmModalAction() {
  if (!appState.modal) {
    return;
  }

  const action = appState.modal.onConfirm;

  appState.modal = null;
  render();

  if (typeof action === "function") {
    action();
  }
}

function renderModal() {
  if (!appState.modal) {
    return "";
  }

  return `
    <div class="modal-overlay">
      <div class="modal-card modal-${escapeHtml(appState.modal.variant)}">
        <div class="modal-icon">
          ${appState.modal.variant === "danger" ? "!" : "?"}
        </div>

        <div class="modal-content">
          <h3>${escapeHtml(appState.modal.title)}</h3>
          <p>${escapeHtml(appState.modal.message)}</p>
        </div>

        <div class="modal-actions">
          <button
            id="modalCancelButton"
            class="modal-cancel-button"
            type="button"
          >
            ${escapeHtml(appState.modal.cancelText)}
          </button>

          <button
            id="modalConfirmButton"
            class="modal-confirm-button"
            type="button"
          >
            ${escapeHtml(appState.modal.confirmText)}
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

/*
  Bağlantı state'ini kullanıcıya gösterilecek Türkçe metne dönüştürür.
*/
function getConnectionStatusText() {
  switch (appState.connectionStatus) {
    case "connected":
      return t("connected");

    case "connecting":
      return t("connecting");

    case "reconnecting":
      return t("reconnecting");

    case "disconnected":
      return t("disconnected");

    default:
      return appState.connectionStatus;
  }
}

/*
  Ana ekranı çizer.
  Kullanıcı buradan oda oluşturabilir veya var olan bir odaya katılabilir.
*/
function renderHomeScreen() {
  appElement.innerHTML = `
    <div class="topbar">
      <div class="brand-mini">
        <span class="brand-dot"></span>
        <span>${t("appTitle")}</span>
      </div>

      <div class="topbar-actions">
        ${renderThemeToggle()}
        ${renderLanguageSwitcher()}
      </div>
    </div>

    ${renderToast()}
    ${renderModal()}

    <section class="home-layout">
      <div class="home-hero">
        <div class="eyebrow">
          ${t("homeBadge")}
        </div>

        <h1>${t("appTitle")}</h1>
        <p>${t("appSubtitle")}</p>

        <div class="feature-pills">
          <span>${t("homeFeatureRealtime")}</span>
          <span>${t("homeFeatureBlindVoting")}</span>
          <span>${t("homeFeatureSummary")}</span>
        </div>
      </div>

      <section class="card home-card">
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

        <div class="home-card-section">
          <div class="home-card-heading">
            <h2>${t("createRoom")}</h2>
            <p>${t("createRoomHelp")}</p>
          </div>

          <div class="form-group">
            <label for="nameInput">${t("yourName")}</label>

            <input
              id="nameInput"
              type="text"
              maxlength="24"
              placeholder="${t("namePlaceholder")}"
              value="${escapeHtml(appState.currentUser.name || "")}"
            />
          </div>

          <button id="createRoomButton" class="primary-action" type="button">
            ${t("createRoom")}
          </button>
        </div>

        <div class="divider">
          ${t("or")}
        </div>

        <div class="home-card-section">
          <div class="home-card-heading">
            <h2>${t("joinRoom")}</h2>
            <p>${t("joinRoomHelp")}</p>
          </div>

          <div class="form-group">
            <label for="roomCodeInput">${t("roomCode")}</label>

            <input
              id="roomCodeInput"
              type="text"
              maxlength="6"
              placeholder="${t("roomCodePlaceholder")}"
              value="${escapeHtml(appState.joinRoomCode)}"
            />
          </div>

          <button id="joinRoomButton" class="join-button secondary-action" type="button">
            ${t("joinRoom")}
          </button>
        </div>
      </section>
    </section>

    ${IS_DEVELOPMENT ? renderConnectionCard() : ""}
  `;

  const createRoomButton = document.getElementById("createRoomButton");
  const joinRoomButton = document.getElementById("joinRoomButton");

  createRoomButton.addEventListener("click", handleCreateRoom);
  joinRoomButton.addEventListener("click", handleJoinRoom);

  bindLanguageSwitcherEvents();
  bindThemeToggleEvents();
  bindToastEvents();
  bindModalEvents();
}

/*
  Oda ekranını çizer.
  Burada oda kodu, rol bilgisi, katılımcılar ve oylama kartları gösterilir.
*/
function renderRoomScreen() {
  const room = appState.room;
  const participantCount = room.participants.length;
  const votedCount = room.voteProgress?.votedCount || 0;
  const voteProgressPercent =
    participantCount > 0 ? Math.round((votedCount / participantCount) * 100) : 0;

  appElement.innerHTML = `
    <div class="topbar">
      <div class="brand-mini">
        <span class="brand-dot"></span>
        <span>${t("appTitle")}</span>
      </div>

      <div class="topbar-actions">
        ${renderThemeToggle()}
        ${renderLanguageSwitcher()}
      </div>
    </div>

    ${renderToast()}
    ${renderModal()}

    <section class="room-dashboard">
      <div class="room-dashboard-header">
        <div>
          <div class="eyebrow">${t("sessionBoard")}</div>

          <h1>${t("appTitle")}</h1>

          <p>
            ${
              appState.currentUser.isMaster
                ? t("masterRoomDescription")
                : t("participantRoomDescription")
            }
          </p>
        </div>
      </div>

      <section class="card room-card">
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

        <div class="room-banner">
          <div class="room-header">
            <div>
              <span class="muted">${t("roomCode")}</span>
              <h2>${escapeHtml(room.code)}</h2>
            </div>

            <span class="role-badge">
              ${appState.currentUser.isMaster ? t("scrumMaster") : t("participant")}
            </span>
          </div>
        </div>

        <div class="room-grid">
          <div class="room-main-column">
            <section class="room-panel">
              <div class="panel-heading">
                <h3>${t("estimatedWork")}</h3>
              </div>

              <div class="topic-box">
                ${
                  appState.currentUser.isMaster
                    ? `
                      <div class="topic-display">
                        ${
                          room.topic
                            ? `
                              <span class="muted">${t("currentTopic")}</span>
                              <strong>${escapeHtml(room.topic)}</strong>
                            `
                            : `<span class="muted">${t("noTopicYet")}</span>`
                        }
                      </div>

                      <div class="topic-form">
                        <input
                          id="topicInput"
                          type="text"
                          maxlength="80"
                          placeholder="${t("topicPlaceholder")}"
                          value="${escapeHtml(room.topic || "")}"
                        />

                        <button id="updateTopicButton" type="button">
                          ${t("update")}
                        </button>
                      </div>
                    `
                    : `
                      <div class="topic-display">
                        ${
                          room.topic
                            ? escapeHtml(room.topic)
                            : `<span class="muted">${t("noTopicYet")}</span>`
                        }
                      </div>
                    `
                }
              </div>
            </section>

            <section class="room-panel">
              <div class="panel-heading">
                <h3>${t("votingCards")}</h3>
              </div>

              
              <div class="voting-table">
                <div class="vote-grid">
                  ${VOTING_CARDS.map((card) => {
                    const isSelected = appState.selectedVote === card;

                   return `
                    <button
                      class="vote-card ${isSelected ? "selected" : ""} ${
                        card === "?" ? "special-card" : ""
                      }"
                      type="button"
                      data-vote="${escapeHtml(card)}"
                      ${room.votesRevealed ? "disabled" : ""}
                  >
                    <span class="card-corner top-left">${escapeHtml(card)}</span>

                    <span class="card-center-wrap">
                      <span class="card-center">${escapeHtml(card)}</span>
                      <span class="card-subtitle">SP</span>
                    </span>

                    <span class="card-corner bottom-right">${escapeHtml(card)}</span>
                  </button>
                `;
              }).join("")}
            </div>

          ${
            appState.selectedVote
              ? `
                <div class="selected-vote-info">
                  ${t("selectedCard")} <strong>${escapeHtml(appState.selectedVote)}</strong>
                  <br />
                  <span class="muted">
                    ${
                      room.votesRevealed
                        ? t("voteRevealedInfo")
                        : t("voteHiddenInfo")
                    }
                  </span>
                </div>
              `
              : `
                <div class="selected-vote-info muted">
                  ${t("noCardSelected")}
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
                    ${t("revealVotes")}
                  </button>

                  <button id="resetVotesButton" class="reset-button" type="button">
                    ${t("resetVotes")}
                  </button>
                </div>
              `
              : ""
          }

          ${renderVoteSummary()}
        </div>

            </section>
          </div>

          <aside class="room-side-column">
            <section class="room-panel side-panel">
              <div class="panel-heading">
                <h3>${t("roomOverview")}</h3>
              </div>

              ${
                appState.currentUser.isMaster
                  ? `
                    <div class="invite-box">
                      <label for="inviteLinkInput">${t("inviteLink")}</label>

                      <div class="invite-row">
                        <input
                          id="inviteLinkInput"
                          type="text"
                          readonly
                          value="${escapeHtml(getInviteLink(room.code))}"
                        />

                        <button id="copyInviteLinkButton" type="button">
                          ${t("copy")}
                        </button>
                      </div>
                    </div>
                  `
                  : ""
              }

              <div class="room-meta">
                <div>
                  <span class="muted">${t("participantCount")}</span>
                  <strong>${participantCount}</strong>
                </div>

                <div>
                  <span class="muted">${t("voteProgress")}</span>
                  <strong>${votedCount} / ${participantCount}</strong>
                </div>
              </div>

              <div class="progress-card">
                <div class="progress-header">
                  <span>${t("votesCompleted")}</span>
                  <strong>${voteProgressPercent}%</strong>
                </div>

                <div class="progress-track">
                  <div
                    class="progress-fill"
                    style="width: ${voteProgressPercent}%"
                  ></div>
                </div>

                <div class="round-status">
                  <span>${t("roundStatus")}</span>
                  <strong>
                    ${room.votesRevealed ? t("roundRevealed") : t("roundOpen")}
                  </strong>
                </div>
              </div>

              <div class="info-box">
                ${t("roomStoredInMemory")}
              </div>
            </section>

            <section class="room-panel side-panel">
              <div class="panel-heading">
                <h3>${t("teamPanel")}</h3>
              </div>

              <ul class="participant-list">
                ${room.participants
                  .map((participant) => {
                    const isCurrentUser =
                      participant.socketId === appState.currentUser.socketId;

                    const participantInitials = getParticipantInitials(participant.name);  

                    return `
                      <li class="${isCurrentUser ? "current-user" : ""}">
                        <div class="participant-main">
                          <div class="participant-identity">
                            <div class="participant-avatar">
                              ${escapeHtml(participantInitials)}
                            </div>

                            <div class="participant-info">
                              <span class="participant-name">
                                ${escapeHtml(participant.name)}
                                ${isCurrentUser ? `<small>${t("you")}</small>` : ""}
                              </span>

                              <span class="vote-status">
                                ${
                                  room.votesRevealed
                                    ? participant.vote
                                      ? `${t("vote")}: ${escapeHtml(participant.vote)}`
                                      : t("noVote")
                                    : participant.hasVoted
                                      ? t("voteUsed")
                                      : t("waitingForVote")
                                }
                              </span>
                            </div>
                          </div>

                          <div class="participant-role-actions">
                            ${
                              participant.isMaster
                                ? `<strong class="master-label">${t("scrumMaster")}</strong>`
                                : `<span class="participant-label">${t("participant")}</span>`
                            }

                            ${
                              appState.currentUser.isMaster && !participant.isMaster
                                ? `
                                  <button
                                    class="transfer-master-button"
                                    type="button"
                                    data-target-socket-id="${escapeHtml(participant.socketId)}"
                                  >
                                    ${t("makeMaster")}
                                  </button>
                                `
                                : ""
                            }
                          </div>
                        </div>
                      </li>
                    `;
                  })
                  .join("")}
              </ul>

              <div class="room-actions">
                <button id="leaveRoomButton" class="leave-button" type="button">
                  ${t("leaveRoom")}
                </button>
              </div>
            </section>
          </aside>
        </div>
      </section>
    </section>

    ${IS_DEVELOPMENT ? renderConnectionCard() : ""}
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

bindLanguageSwitcherEvents();
bindThemeToggleEvents();
bindToastEvents();
bindModalEvents();

}


/*
  Oylar açıldıktan sonra kart bazlı oy dağılımını gösterir.
  Oylar kapalıyken bu bölüm render edilmez.
*/
function renderVoteSummary() {
  if (!appState.room || !appState.room.votesRevealed || !appState.room.voteSummary) {
    return "";
  }

  const summary = appState.room.voteSummary;

  const maxVoteCount = Math.max(
    ...VOTING_CARDS.map((card) => summary[card] || 0)
  );

  return `
    <div class="vote-summary">
      <div class="panel-heading vote-summary-heading">
        <h3>${t("voteSummary")}</h3>
      </div>

      <div class="vote-summary-list">
        ${VOTING_CARDS.map((card) => {
          const count = summary[card] || 0;

          const percentage =
            appState.room.voteProgress.totalCount > 0
              ? Math.round((count / appState.room.voteProgress.totalCount) * 100)
              : 0;

          const isLeading = count > 0 && count === maxVoteCount;

          return `
            <div class="vote-summary-row ${isLeading ? "is-leading" : ""}">
              <span class="vote-summary-label">
                ${escapeHtml(card)}
              </span>

              <div class="vote-summary-bar">
                <div
                  class="vote-summary-bar-fill"
                  style="width: ${percentage}%"
                ></div>
              </div>

              <span class="vote-summary-count">
                ${count}
              </span>
            </div>
          `;
        }).join("")}
      </div>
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
      <span>${t("connectionStatus")}:</span>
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
  applyTheme();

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
    appState.errorMessage = t("errorActiveRoomNotFound");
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
    appState.errorMessage = t("errorActiveRoomNotFound");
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
    appState.errorMessage = t("errorActiveRoomNotFound");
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
    appState.errorMessage = t("errorActiveRoomNotFound");
    render();
    return;
  }

  const inviteLink = getInviteLink(appState.room.code);

  try {
    await navigator.clipboard.writeText(inviteLink);
    appState.errorMessage = "";
    setSuccessMessage(t("inviteLinkCopied"));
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
    setSuccessMessage(t("inviteLinkCopied"));
  }
}

/*
  Kullanıcı "Odadan Ayrıl" butonuna bastığında çalışır.
  Server'a leave_room event'i gönderir.
*/
function handleLeaveRoom() {
  if (!appState.room) {
    showToast("error", t("errorActiveRoomNotFound"));
    return;
  }

  const roomCode = appState.room.code;

  showConfirmModal({
    title: t("leaveRoomTitle"),
    message: t("confirmLeaveRoom"),
    confirmText: t("leaveRoom"),
    cancelText: t("cancel"),
    variant: "danger",
    onConfirm: () => {
      socket.emit("leave_room", {
        roomCode
      });

      console.log("Odadan ayrılma isteği gönderildi.");
    }
  });
}

/*
  Scrum Master rolünü başka bir katılımcıya devretmek için çalışır.
  Gerçek yetki kontrolü server tarafında transfer_master event'i içinde yapılır.
*/
function handleTransferMaster(targetSocketId) {
  if (!appState.room) {
    showToast("error", t("errorActiveRoomNotFound"));
    return;
  }

  if (!appState.currentUser.isMaster) {
    showToast("error", t("errorOnlyMasterCanDoThis"));
    return;
  }

  const targetParticipant = appState.room.participants.find(
    (participant) => participant.socketId === targetSocketId
  );

  if (!targetParticipant) {
    showToast("error", t("errorSelectedUserNotFound"));
    return;
  }

  showConfirmModal({
    title: t("transferMasterTitle"),
    message: tWithParams("transferMasterMessage", {
      name: targetParticipant.name
    }),
    confirmText: t("transferMasterConfirmButton"),
    cancelText: t("cancel"),
    variant: "default",
    onConfirm: () => {
      socket.emit("transfer_master", {
        roomCode: appState.room.code,
        targetSocketId
      });

      console.log(
        "Scrum Master devretme isteği gönderildi:",
        targetParticipant.name
      );
    }
  });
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
socket.on("error_message", (payload = {}) => {
  const { code, message } = payload;

  const errorMessage = code
    ? t(code)
    : message || t("GENERIC_ERROR");

  appState.errorMessage = "";
  showToast("error", errorMessage);
});

/*
  Server kullanıcının odadan başarıyla ayrıldığını bildirdiğinde çalışır.
  Kullanıcı ana ekrana döner.
*/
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

/*
  Uygulama ilk açıldığında ilk ekranı çiziyoruz.
*/
render();