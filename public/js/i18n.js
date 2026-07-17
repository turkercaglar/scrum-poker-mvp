export const DEFAULT_LANGUAGE = "tr";
export const SUPPORTED_LANGUAGES = ["tr", "en"];

export const translations = {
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

    scrumMaster: "Yönetici",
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

    makeMaster: "Yönetici Yap",
    leaveRoom: "Odadan Ayrıl",

    roomStoredInMemory:
      "Bu oda şu anda server belleğinde tutuluyor. Sayfayı yenilersen MVP kapsamında durumu korumayız.",

    masterRoomDescription:
      "Yönetici olarak odayı yönetiyorsun. Takımı katılıma, tahmin turunu belirleyebilirsin.",
    participantRoomDescription:
      "Takıma katıldın. Tahmin turunu bekleyebilir ve kart seçebilirsin.",

    connectionStatus: "Bağlantı Durumu",
    connected: "Bağlandı",
    connecting: "Bağlanıyor",
    disconnected: "Bağlantı koptu",
    reconnecting: "Yeniden bağlanıyor",

    confirmLeaveRoom: "Odadan ayrılmak istediğine emin misin?",
    confirmTransferMaster: "yeni Yönetici olsun mu?",

    errorActiveRoomNotFound: "Aktif oda bulunamadı.",
    errorOnlyMasterCanDoThis: "Bu işlemi sadece Yönetici yapabilir.",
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
    ONLY_MASTER_CAN_REVEAL: "Oyları sadece Yönetici açabilir.",
    ONLY_MASTER_CAN_RESET: "Oyları sadece Yönetici sıfırlayabilir.",
    ONLY_MASTER_CAN_UPDATE_TOPIC: "Tahmin başlığını sadece Yönetici güncelleyebilir.",
    TOPIC_INVALID: "Tahmin başlığı geçerli değil.",
    TOPIC_TOO_LONG: "Tahmin başlığı en fazla 80 karakter olabilir.",
    ALREADY_NOT_IN_ROOM: "Zaten aktif bir odada değilsin.",
    NOT_ALLOWED_TO_LEAVE_ROOM: "Bu odadan ayrılma yetkin yok.",
    INVALID_MASTER_TARGET: "Yeni Yönetici seçimi geçerli değil.",
    ONLY_MASTER_CAN_TRANSFER: "Yönetici rolünü sadece mevcut Yönetici devredebilir.",
    ALREADY_MASTER: "Zaten Yönetici sensin.",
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
    transferMasterTitle: "Yönetici Devret",
    transferMasterConfirmButton: "Devret",
    transferMasterMessage: "{name} yeni Yönetici olsun mu?",
    restoringRoomTitle: "Odaya yeniden bağlanılıyor",
    restoringRoomDescription: "Oturumun geri yükleniyor, lütfen bekle.",
    roomOverviewTitle: "Oda bilgileri",
    roomCode: "Oda Kodu",
    participants: "Katılımcılar",
    voted: "Oy Veren",
    status: "Durum",
    revealed: "Açıklandı",
    voting: "Oylama sürüyor",
    inviteLink: "Davet Linki",
    copyInviteLink: "Kopyala",
    aiEstimateEyebrow: "AI Destekli Tahmin",
    aiEstimateTitle: "AI Önerisi",
    aiEstimateLoadingTitle: "AI geçmiş backlog’u inceliyor",
    aiEstimateLoadingDescription: "Son 18 ayda eforlanmış benzer işler analiz ediliyor.",
    aiEstimateErrorTitle: "AI tahmini alınamadı",
    aiEstimateDefaultReason: "AI geçmiş backlog verilerine göre bu kartı önerdi.",
    aiEstimateConfidence: "Güven",
    aiEstimateAnalyzedCount: "İncelenen iş",
    aiEstimateSimilarTopics: "Benzer geçmiş işler",
    aiRecommendedBadge: "✨ AI Önerisi",
    inviteModeEyebrow: "Davet Linki",
    inviteModeTitle: "Bu odaya davet edildin",
    inviteModeDescription: "Odaya katılmak için sadece adını girmen yeterli.",
    topicOnlyMasterCanUpdate: "Tahmin başlığını yalnızca Yönetici güncelleyebilir.",
    currentTopicLabel: "Mevcut başlık",
    editTopicLabel: "Başlığı düzenle",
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

    scrumMaster: "Admin",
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

    makeMaster: "Make Admin",
    leaveRoom: "Leave Room",

    roomStoredInMemory:
      "This room is currently stored in server memory. If you refresh the page, the MVP does not preserve the state.",

    masterRoomDescription:
      "You are managing this room as the Admin. You can guide the team and set the estimation topic.",
    participantRoomDescription:
      "You joined the team. You can wait for the estimation round and select a card.",

    connectionStatus: "Connection Status",
    connected: "Connected",
    connecting: "Connecting",
    disconnected: "Disconnected",
    reconnecting: "Reconnecting",

    confirmLeaveRoom: "Are you sure you want to leave the room?",
    confirmTransferMaster: "become the new Admin?",

    errorActiveRoomNotFound: "Active room was not found.",
    errorOnlyMasterCanDoThis: "Only the Admin can do this.",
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
    ONLY_MASTER_CAN_REVEAL: "Only the Admin can reveal votes.",
    ONLY_MASTER_CAN_RESET: "Only the Admin can reset votes.",
    ONLY_MASTER_CAN_UPDATE_TOPIC: "Only the Admin can update the estimation topic.",
    TOPIC_INVALID: "Estimation topic is invalid.",
    TOPIC_TOO_LONG: "Estimation topic can be at most 80 characters.",
    ALREADY_NOT_IN_ROOM: "You are not in an active room.",
    NOT_ALLOWED_TO_LEAVE_ROOM: "You are not allowed to leave this room.",
    INVALID_MASTER_TARGET: "New Admin selection is invalid.",
    ONLY_MASTER_CAN_TRANSFER: "Only the current Admin can transfer the Admin role.",
    ALREADY_MASTER: "You are already the Admin.",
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
    transferMasterTitle: "Transfer Admin",
    transferMasterConfirmButton: "Transfer",
    transferMasterMessage: "Should {name} become the new Admin?",
    restoringRoomTitle: "Reconnecting to room",
    restoringRoomDescription: "Your session is being restored, please wait.",
    roomOverviewTitle: "Room details",
    roomCode: "Room Code",
    participants: "Participants",
    voted: "Voted",
    status: "Status",
    revealed: "Revealed",
    voting: "Voting",
    inviteLink: "Invite Link",
    copyInviteLink: "Copy",
    aiEstimateEyebrow: "AI-assisted estimate",
    aiEstimateTitle: "AI Recommendation",
    aiEstimateLoadingTitle: "AI is checking backlog history",
    aiEstimateLoadingDescription: "Similar estimated work items from the last 18 months are being analyzed.",
    aiEstimateErrorTitle: "AI estimate could not be loaded",
    aiEstimateDefaultReason: "AI recommended this card based on backlog history.",
    aiEstimateConfidence: "Confidence",
    aiEstimateAnalyzedCount: "Analyzed items",
    aiEstimateSimilarTopics: "Similar historical topics",
    aiRecommendedBadge: "✨ AI Pick",
    inviteModeEyebrow: "Invite Link",
    inviteModeTitle: "You were invited to this room",
    inviteModeDescription: "Enter your name to join this room.",
    topicOnlyMasterCanUpdate: "Only the Admin can update the estimation topic.",
    currentTopicLabel: "Current topic",
    editTopicLabel: "Edit topic",
  }
};

export function getInitialLanguage() {
  const savedLanguage = localStorage.getItem("scrumPokerLanguage");

  if (SUPPORTED_LANGUAGES.includes(savedLanguage)) {
    return savedLanguage;
  }

  return DEFAULT_LANGUAGE;
}

export function translate(language, key) {
  const activeLanguage = SUPPORTED_LANGUAGES.includes(language)
    ? language
    : DEFAULT_LANGUAGE;

  const translatedText =
    translations[activeLanguage]?.[key] ||
    translations[DEFAULT_LANGUAGE]?.[key];

  if (!translatedText) {
    console.warn(`Eksik çeviri anahtarı: ${key}`);
    return key;
  }

  return translatedText;
}

export function translateWithParams(language, key, params = {}) {
  let text = translate(language, key);

  Object.entries(params).forEach(([paramKey, paramValue]) => {
    text = text.replaceAll(`{${paramKey}}`, String(paramValue));
  });

  return text;
}