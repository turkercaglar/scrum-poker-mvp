/*
  Frontend ana dosyası.

  Bu dosyada:
  - Socket.IO bağlantısı kurulur.
  - Uygulamanın client-side state'i tutulur.
  - Ekran render edilir.
  - Kullanıcı aksiyonları socket event'lerine dönüştürülür.
*/
import { getActiveRoomSession } from "./js/session.js";

import {
  SUPPORTED_LANGUAGES,
  getInitialLanguage,
  translate,
  translateWithParams
} from "./js/i18n.js";

import {
  getInitialTheme,
  applyTheme,
  getNextTheme
} from "./js/theme.js";

import { createToastController } from "./js/toast.js";
import { createModalController } from "./js/modal.js";

import {
  escapeHtml,
  getInitialRoomCodeFromUrl,
  getInviteLink,
  getParticipantInitials,
  getOrCreateParticipantId
} from "./js/utils.js";

import { registerSocketEvents } from "./js/socket-events.js";

import {
  VOTING_CARDS,
  IS_DEVELOPMENT
} from "./js/config.js";

import {
  renderLanguageSwitcher as renderLanguageSwitcherComponent,
  renderThemeToggle as renderThemeToggleComponent,
  renderConnectionCard as renderConnectionCardComponent
} from "./js/ui-components.js";

import {
  renderVoteSummaryComponent,
  renderParticipantListComponent,
  renderVotingCardsComponent,
  renderVotingStatusComponent,
  renderTopicPanelComponent,
  renderRoomOverviewComponent,
  renderTeamPanelComponent,
  renderRoomHeaderComponent
} from "./js/room-components.js";

const socket = io();
const appElement = document.getElementById("app");

/*
  Verilen key'e göre aktif dildeki metni döndürür.
  Çeviri eksikse önce Türkçe'ye, o da yoksa key'in kendisine döner.
*/
function t(key) {
  return translate(appState.language, key);
}

function tWithParams(key, params = {}) {
  return translateWithParams(appState.language, key, params);
}

/*
  Dil değiştirme butonlarını üretir.
*/
function renderLanguageSwitcher() {
  return renderLanguageSwitcherComponent({
    supportedLanguages: SUPPORTED_LANGUAGES,
    currentLanguage: appState.language,
    t
  });
}

function renderThemeToggle() {
  return renderThemeToggleComponent({
    currentTheme: appState.theme,
    t
  });
}

function bindThemeToggleEvents() {
  const themeToggleButton = document.getElementById("themeToggleButton");

  if (!themeToggleButton) {
    return;
  }

  themeToggleButton.addEventListener("click", () => {
    appState.theme = getNextTheme(appState.theme);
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
const savedSession = getActiveRoomSession();
const initialInviteRoomCode = savedSession ? "" : getInitialRoomCodeFromUrl();

const appState = {
  screen: savedSession ? "restoring" : "home",
  language: getInitialLanguage(),
  theme: getInitialTheme(),
  connectionStatus: "connecting",
  currentUser: {
    socketId: "",
    participantId: savedSession?.participantId || "",
    name: savedSession?.name || "",
    isMaster: false
  },
  room: null,
  selectedVote: null,
  joinRoomCode: savedSession?.roomCode || initialInviteRoomCode,
  inviteRoomCode: initialInviteRoomCode,
  errorMessage: "",
  successMessage: "",
  toast: null,
  modal: null,
  isRoomOverviewOpen: false,

  aiEstimate: {
    status: "idle",
    requestedTopic: "",
    result: null,
    error: ""
  }
};

/*
  Kısa süreli başarılı işlem mesajı göstermek için kullanılır.
  Toast sistemini ileride daha gelişmiş hale getireceğiz.
*/
function setSuccessMessage(message) {
  appState.successMessage = "";
  showToast("success", message);
}

const toastController = createToastController({
  getToast: () => appState.toast,
  setToast: (toast) => {
    appState.toast = toast;
  },
  render,
  escapeHtml
});

function showToast(type, message) {
  toastController.showToast(type, message);
}

function renderToast() {
  return toastController.renderToast();
}

function bindToastEvents() {
  toastController.bindToastEvents();
}


const modalController = createModalController({
  getModal: () => appState.modal,
  setModal: (modal) => {
    appState.modal = modal;
  },
  render,
  escapeHtml
});

function showConfirmModal(options) {
  modalController.showConfirmModal(options);
}

function renderModal() {
  return modalController.renderModal();
}

function bindModalEvents() {
  modalController.bindModalEvents();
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


        ${
          isInviteMode()
            ? ""
            : `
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
           `
        }
            


                <div class="home-card-section">
                  ${renderInviteModeNotice()}

                  <div class="home-card-heading">
                    <h2>${t("joinRoom")}</h2>
                    <p>${t("joinRoomHelp")}</p>
                </div>

                ${
                  isInviteMode()
                      ? `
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
                      `
                      : ""
                  }

                <div class="form-group">
                  <label for="roomCodeInput">${t("roomCode")}</label>

                  <input
                    id="roomCodeInput"
                    type="text"
                    maxlength="6"
                    placeholder="${t("roomCodePlaceholder")}"
                    value="${escapeHtml(appState.joinRoomCode)}"
                    ${isInviteMode() ? "readonly" : ""}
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

  if (createRoomButton) {
    createRoomButton.addEventListener("click", handleCreateRoom);
  }

  if (joinRoomButton) {
    joinRoomButton.addEventListener("click", handleJoinRoom);
  }

  bindLanguageSwitcherEvents();
  bindThemeToggleEvents();
  bindToastEvents();
  bindModalEvents();
}

function getRoomTopic() {
  return String(
    appState.room?.topic ||
      appState.room?.currentTopic ||
      appState.room?.estimationTopic ||
      ""
  ).trim();
}

function resetAiEstimateState() {
  appState.aiEstimate = {
    status: "idle",
    requestedTopic: "",
    result: null,
    error: ""
  };
}

const AI_ESTIMATE_CACHE_PREFIX = "scrumScopeAiEstimate";

function getAiEstimateCacheKey(topic) {
  const roomCode = appState.room?.code || "unknown-room";

  return `${AI_ESTIMATE_CACHE_PREFIX}:${roomCode}:${topic
    .trim()
    .toLocaleLowerCase("tr-TR")}`;
}

function getCachedAiEstimate(topic) {
  try {
    const cacheKey = getAiEstimateCacheKey(topic);
    const cachedValue = sessionStorage.getItem(cacheKey);

    if (!cachedValue) {
      return null;
    }

    const parsedValue = JSON.parse(cachedValue);

    if (!parsedValue || !parsedValue.recommendedCard) {
      return null;
    }

    return parsedValue;
  } catch {
    return null;
  }
}

function saveCachedAiEstimate(topic, result) {
  try {
    const cacheKey = getAiEstimateCacheKey(topic);

    sessionStorage.setItem(cacheKey, JSON.stringify(result));
  } catch {
    // Cache yazılamazsa uygulama çalışmaya devam eder.
  }
}

async function requestAiEstimateIfNeeded() {
  const topic = getRoomTopic();

  if (!appState.room || !appState.room.votesRevealed) {
    if (appState.aiEstimate.status !== "idle") {
      resetAiEstimateState();
    }

    return;
  }

  if (!topic) {
    return;
  }

  if (
    appState.aiEstimate.status === "loading" &&
    appState.aiEstimate.requestedTopic === topic
  ) {
    return;
  }

  if (hasCurrentAiEstimate()) {
    return;
  }

  appState.aiEstimate = {
    status: "loading",
    requestedTopic: topic,
    result: null,
    error: ""
  };

  render();

  try {
    const response = await fetch("/api/estimate-topic", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        topic,
        roomCode: appState.room.code
      })
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      throw new Error(data.error || "AI tahmini alınamadı.");
    }

    appState.aiEstimate = {
      status: "success",
      requestedTopic: topic,
      result: data,
      error: ""
    };

    render();
  } catch (error) {
    appState.aiEstimate = {
      status: "error",
      requestedTopic: topic,
      result: null,
      error:
        error instanceof Error
          ? error.message
          : "AI tahmini alınırken hata oluştu."
    };

    render();
  }
}

function renderAiEstimatePanel() {
  if (!appState.room?.votesRevealed) {
    return "";
  }

  const topic = getRoomTopic();

  if (!topic) {
    return "";
  }

  if (appState.aiEstimate.status === "loading") {
    return `
      <section class="ai-estimate-panel is-loading">
        <div class="ai-estimate-header">
          <span class="ai-estimate-icon">✨</span>
          <div>
            <span class="eyebrow">${t("aiEstimateEyebrow")}</span>
            <h3>${t("aiEstimateLoadingTitle")}</h3>
          </div>
        </div>

        <p>${t("aiEstimateLoadingDescription")}</p>
      </section>
    `;
  }

  if (appState.aiEstimate.status === "error") {
    return `
      <section class="ai-estimate-panel is-error">
        <div class="ai-estimate-header">
          <span class="ai-estimate-icon">!</span>
          <div>
            <span class="eyebrow">${t("aiEstimateEyebrow")}</span>
            <h3>${t("aiEstimateErrorTitle")}</h3>
          </div>
        </div>

        <p>${escapeHtml(appState.aiEstimate.error)}</p>
      </section>
    `;
  }

  if (!hasCurrentAiEstimate()) {
    return "";
  }

  const result = appState.aiEstimate.result;
  const similarTopics = Array.isArray(result.similarTopics)
    ? result.similarTopics
    : [];

  return `
    <section class="ai-estimate-panel is-success">
      <div class="ai-estimate-header">
        <span class="ai-estimate-icon">✨</span>

        <div>
          <span class="eyebrow">${t("aiEstimateEyebrow")}</span>
          <h3>${t("aiEstimateTitle")}</h3>
        </div>

        <strong class="ai-estimate-card">
          ${escapeHtml(result.recommendedCard)}
        </strong>
      </div>

      <p class="ai-estimate-reason">
        ${escapeHtml(result.reason || t("aiEstimateDefaultReason"))}
      </p>

      <div class="ai-estimate-meta">
        <span>
          ${t("aiEstimateConfidence")}:
          <strong>${escapeHtml(result.confidence || "medium")}</strong>
        </span>

        <span>
          ${t("aiEstimateAnalyzedCount")}:
          <strong>${result.analyzedItemCount || 0}</strong>
        </span>
      </div>

      ${
        similarTopics.length
          ? `
            <div class="ai-similar-topics">
              <strong>${t("aiEstimateSimilarTopics")}</strong>

              <ul>
                ${similarTopics
                  .slice(0, 3)
                  .map((item) => `<li>${escapeHtml(item)}</li>`)
                  .join("")}
              </ul>
            </div>
          `
          : ""
      }
    </section>
  `;
}

function hasCurrentAiEstimate() {
  const topic = getRoomTopic();

  return (
    appState.aiEstimate.status === "success" &&
    appState.aiEstimate.requestedTopic === topic &&
    appState.aiEstimate.result
  );
}

function isInviteMode() {
  return Boolean(appState.inviteRoomCode);
}

function clearInviteModeUrl() {
  appState.inviteRoomCode = "";
  appState.joinRoomCode = "";

  window.history.replaceState({}, "", window.location.pathname);
}

function renderInviteModeNotice() {
  if (!isInviteMode()) {
    return "";
  }

  return `
    <div class="invite-mode-notice">
      <div>
        <span class="eyebrow">${t("inviteModeEyebrow")}</span>
        <strong>${t("inviteModeTitle")}</strong>
        <p>${t("inviteModeDescription")}</p>
      </div>

      <span class="invite-room-code">
        ${escapeHtml(appState.inviteRoomCode)}
      </span>
    </div>
  `;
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
      ${renderRoomHeader()}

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

        <div class="room-grid">
          <div class="room-main-column">
            ${renderTopicPanel()}

            <section class="room-panel">
              <div class="panel-heading">
                <h3>${t("votingCards")}</h3>
              </div>

              
              <div class="voting-table">
                ${renderVotingCards()}

                ${renderVotingStatus()}

                ${renderVoteSummary()}
                ${renderAiEstimatePanel()}
              </div>

            </section>
          </div>

          <aside class="room-side-column">
            ${renderRoomOverview()}

            ${renderTeamPanel()}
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

setTimeout(() => {
  requestAiEstimateIfNeeded();
}, 0);

}


/*
  Oylar açıldıktan sonra kart bazlı oy dağılımını gösterir.
  Oylar kapalıyken bu bölüm render edilmez.
*/
function renderVoteSummary() {
  return renderVoteSummaryComponent({
    room: appState.room,
    votingCards: VOTING_CARDS,
    aiRecommendedCard: hasCurrentAiEstimate()
      ? appState.aiEstimate.result?.recommendedCard
      : "",
    t,
    escapeHtml
  });
}

function renderVotingCards() {
  return renderVotingCardsComponent({
    votingCards: VOTING_CARDS,
    selectedVote: appState.selectedVote,
    votesRevealed: appState.room?.votesRevealed || false,
    escapeHtml
  });
}

function renderVotingStatus() {
  return renderVotingStatusComponent({
    selectedVote: appState.selectedVote,
    votesRevealed: appState.room?.votesRevealed || false,
    isMaster: appState.currentUser.isMaster,
    t,
    escapeHtml
  });
}

function renderTopicPanel() {
  return renderTopicPanelComponent({
    room: appState.room,
    isMaster: appState.currentUser.isMaster,
    t,
    escapeHtml
  })
}

function renderRoomOverview() {
  return renderRoomOverviewComponent({
    room: appState.room,
    isOpen: appState.isRoomOverviewOpen,
    inviteLink: getInviteLink(appState.room.code),
    currentUser: appState.currentUser,
    inviteLink: getInviteLink(appState.room.code),
    t,
    escapeHtml
  });
}

function renderTeamPanel() {
  return renderTeamPanelComponent({
    participantListHtml: renderParticipantList(),
    t
  });
}

function renderRoomHeader() {
  return renderRoomHeaderComponent({
    room: appState.room,
    currentUser: appState.currentUser,
    t,
    escapeHtml
  });
}

function renderParticipantList() {
  return renderParticipantListComponent({
    room: appState.room,
    currentUser: appState.currentUser,
    language: appState.language,
    t,
    escapeHtml,
    getParticipantInitials
  });
}

/*
  Bağlantı durum kartını döndürür.
  Bu kart hem ana ekranda hem oda ekranında kullanılır.
*/
function renderConnectionCard() {
  return renderConnectionCardComponent({
    connectionStatus: appState.connectionStatus,
    t
  });
}

/*
  Ana render fonksiyonu.
  Uygulamanın hangi ekranda olduğunu appState.screen belirler.
*/
function render() {
  applyTheme(appState.theme);

  if (appState.screen === "restoring") {
    app.innerHTML = renderRestoringScreen();
    return;
  }

  if (appState.screen === "room" && appState.room) {
    renderRoomScreen();
    return;
  }

  renderHomeScreen();
}

function renderRestoringScreen() {
  return `
    <main class="page-shell">
      <header class="top-bar">
        <div class="brand-mark">
          <span class="brand-dot"></span>
          <strong>Scrum Poker</strong>
        </div>

        <div class="top-actions">
          ${renderThemeToggle()}
          ${renderLanguageSwitcher()}
        </div>
      </header>

      <section class="restore-screen card">
        <div class="restore-loader"></div>
        <h1>${t("restoringRoomTitle")}</h1>
        <p>${t("restoringRoomDescription")}</p>
      </section>
    </main>
  `;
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
    name,
    participantId: appState.currentUser.participantId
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
    roomCode,
    participantId: appState.currentUser.participantId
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
  if (!appState.currentUser.isMaster) {
    appState.errorMessage = t("topicOnlyMasterCanUpdate");
    render();
    return;
  }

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

  resetAiEstimateState();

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

registerSocketEvents({
  socket,
  appState,
  render,
  t,
  showToast
});

document.addEventListener("click", async (event) => {
  const copyInviteLinkButton = event.target.closest("#copyInviteLinkButton");

  if (copyInviteLinkButton) {
    const inviteLink = copyInviteLinkButton.dataset.inviteLink;

    if (inviteLink) {
      await navigator.clipboard.writeText(inviteLink);
      showToast("success", t("inviteLinkCopied"));
    }

    return;
  }

  const roomOverviewToggleButton = event.target.closest(
    "#roomOverviewToggleButton"
  );

  if (!roomOverviewToggleButton) {
    return;
  }

  appState.isRoomOverviewOpen = !appState.isRoomOverviewOpen;
  render();
});

/*
  Uygulama ilk açıldığında ilk ekranı çiziyoruz.
*/
render();