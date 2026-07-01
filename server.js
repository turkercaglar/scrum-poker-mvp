const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

/*
  Express uygulaması HTTP isteklerini yönetir.
  Socket.IO ise gerçek zamanlı çift yönlü iletişim için kullanılır.
*/
const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

/*
  Oda kodları için temel ayarlar.

  Not:
  Oda kodu üretirken 0, O, 1, I gibi karışabilecek karakterleri kullanmıyoruz.
  Böylece kullanıcıların kodu yanlış okuma ihtimali azalır.
*/
const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/*
  Scrum Poker'da kabul edilen oy değerleri.
  Client farklı bir değer göndermeye çalışırsa server bunu reddeder.
*/
const VALID_VOTES = ["XXS", "XS", "S", "M", "L", "XL", "?"];

/*
  Tahmin edilen iş başlığı en fazla 80 karakter olabilir.
  Başlık boş bırakılabilir.
*/
const MAX_TOPIC_LENGTH = 80;

/*
  MVP aşamasında odalar veritabanında değil, server belleğinde tutulur.

  Map yapısı:
  key   => roomCode
  value => room object
*/
const rooms = new Map();

/*
  public klasöründeki frontend dosyalarını servis ediyoruz.
  Örneğin:
  - public/index.html
  - public/style.css
  - public/app.js
*/
app.use(express.static(path.join(__dirname, "public")));

/*
  Benzersiz 6 karakterlik oda kodu üretir.
  Eğer üretilen kod daha önce kullanıldıysa yeni kod üretir.
*/
function generateRoomCode() {
  let code = "";

  do {
    code = "";

    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      const randomIndex = Math.floor(Math.random() * ROOM_CODE_CHARS.length);
      code += ROOM_CODE_CHARS[randomIndex];
    }
  } while (rooms.has(code));

  return code;
}

/*
  Kullanıcıdan gelen oda kodunu standart hale getirir.

  Örnek:
  " x7b9k2 " => "X7B9K2"
*/
function normalizeRoomCode(roomCode) {
  if (typeof roomCode !== "string") {
    return "";
  }

  return roomCode.trim().toUpperCase();
}

/*
  Kullanıcı adını doğrular.
  Bu kontrol server tarafında yapılır çünkü client tarafındaki kontroller
  tarayıcı konsolundan kolayca aşılabilir.
*/
function validateName(name) {
  if (typeof name !== "string" || !name.trim()) {
    return "NAME_REQUIRED";
  }

  if (name.trim().length > 24) {
    return "NAME_TOO_LONG";
  }

  return null;
}

/*
  Oda kodunun temel formatını doğrular.

  Burada kullanıcı girişinde alfanümerik karakterlere izin veriyoruz.
  Çünkü kullanıcı yanlış ama normal görünen bir kod yazarsa
  "Oda bulunamadı" mesajı daha anlamlıdır.
*/
function validateRoomCode(roomCode) {
  if (typeof roomCode !== "string" || !roomCode.trim()) {
    return "ROOM_CODE_REQUIRED";
  }

  const normalizedRoomCode = normalizeRoomCode(roomCode);

  if (normalizedRoomCode.length !== ROOM_CODE_LENGTH) {
    return "ROOM_CODE_LENGTH";
  }

  if (!/^[A-Z0-9]+$/.test(normalizedRoomCode)) {
    return "ROOM_CODE_INVALID";
  }

  return null;
}

/*
  Kullanıcının gönderdiği oy değerini doğrular.
  Bu kontrol server tarafında yapılır çünkü client manipüle edilebilir.
*/
function validateVote(vote) {
  if (!VALID_VOTES.includes(vote)) {
    return "INVALID_VOTE";
  }

  return null;
}

/*
  Scrum Master tarafından girilen tahmin başlığını doğrular.

  Kurallar:
  - Topic string olmalıdır.
  - Boş olabilir.
  - En fazla 80 karakter olabilir.
*/
function validateTopic(topic) {
  if (typeof topic !== "string") {
    return "TOPIC_INVALID";
  }

  if (topic.trim().length > MAX_TOPIC_LENGTH) {
    return "TOPIC_TOO_LONG";
  }

  return null;
}

/*
  Oylar açıldıktan sonra hangi kartın kaç kişi tarafından seçildiğini hesaplar.

  Örnek çıktı:
  {
    XXS: 0,
    XS: 1,
    S: 2,
    M: 3,
    L: 0,
    XL: 0,
    "?": 1
  }

  Oy vermeyen kullanıcılar dağılıma dahil edilmez.
*/
function getVoteSummary(room) {
  const summary = {
    XXS: 0,
    XS: 0,
    S: 0,
    M: 0,
    L: 0,
    XL: 0,
    "?": 0
  };

  for (const participant of room.participants) {
    if (participant.vote) {
      summary[participant.vote]++;
    }
  }

  return summary;
}

/*
  Server belleğindeki room objesini client'a güvenli şekilde gönderilecek
  public state'e dönüştürür.

  Önemli:
  votesRevealed false iken gerçek vote değerleri client'a gönderilmez.
  Böylece kullanıcılar tarayıcı konsolundan başkalarının oylarını göremez.
*/
function getPublicRoomState(room) {
  return {
    code: room.code,
    topic: room.topic,
    votesRevealed: room.votesRevealed,
    voteSummary: room.votesRevealed ? getVoteSummary(room) : null,
    voteProgress: {
      votedCount: room.participants.filter((participant) => participant.vote).length,
      totalCount: room.participants.length
    },
    participants: room.participants.map((participant) => ({
      socketId: participant.socketId,
      name: participant.name,
      isMaster: participant.socketId === room.masterSocketId,
      hasVoted: Boolean(participant.vote),
      vote: room.votesRevealed ? participant.vote : null
    }))
  };
}

/*
  Belirli bir odadaki tüm kullanıcılara güncel oda state'ini gönderir.
  io.to(roomCode) sadece ilgili socket odasındaki kullanıcılara yayın yapar.
*/
function emitRoomState(roomCode) {
  const room = rooms.get(roomCode);

  if (!room) {
    return;
  }

  io.to(roomCode).emit("room_state", getPublicRoomState(room));
}

/*
  Server artık kullanıcıya doğrudan Türkçe/İngilizce mesaj göndermek yerine
  error code gönderir. Frontend bu code'u aktif dile göre çevirir.
*/
function emitSocketError(socket, code) {
  socket.emit("error_message", {
    code
  });
}

/*
  Bir socket'in ilgili odanın Scrum Master'ı olup olmadığını kontrol eder.
  Kritik işlemlerde sadece frontend buton gizlemek yetmez;
  server tarafında da yetki kontrolü yapılmalıdır.
*/
function isRoomMaster(socket, room) {
  return room.masterSocketId === socket.id;
}

/*
  Bir socket'i bulunduğu odadan çıkarır.

  Kullanım alanları:
  - Kullanıcı "Odadan Ayrıl" butonuna bastığında
  - Kullanıcı sekmeyi kapattığında
  - Socket bağlantısı koptuğunda

  Bu fonksiyon ayrıca:
  - Oda boş kalırsa odayı siler.
  - Ayrılan kişi Scrum Master ise ilk kalan kullanıcıyı yeni Master yapar.
*/
function removeSocketFromRoom(socket, reason = "unknown") {
  const roomCode = socket.data.roomCode;

  if (!roomCode) {
    return;
  }

  const room = rooms.get(roomCode);

  if (!room) {
    socket.leave(roomCode);
    socket.data.roomCode = null;
    socket.data.name = null;
    return;
  }

  const removedParticipant = room.participants.find(
    (participant) => participant.socketId === socket.id
  );

  if (!removedParticipant) {
    socket.leave(roomCode);
    socket.data.roomCode = null;
    socket.data.name = null;
    return;
  }

  room.participants = room.participants.filter(
    (participant) => participant.socketId !== socket.id
  );

  socket.leave(roomCode);

  /*
    Eğer oda boş kaldıysa RAM'den siliyoruz.
    Bu, in-memory state'in gereksiz büyümesini engeller.
  */
  if (room.participants.length === 0) {
    rooms.delete(roomCode);

    socket.data.roomCode = null;
    socket.data.name = null;

    console.log(`Oda silindi: ${roomCode} - Sebep: son kullanıcı ayrıldı`);
    return;
  }

  /*
    Eğer ayrılan kullanıcı Scrum Master ise,
    listedeki ilk kullanıcı yeni Scrum Master olur.
  */
  if (room.masterSocketId === socket.id) {
    const newMaster = room.participants[0];
    room.masterSocketId = newMaster.socketId;

    console.log(`Yeni Scrum Master atandı: ${roomCode} - ${newMaster.name}`);
  }

  room.updatedAt = Date.now();

  socket.data.roomCode = null;
  socket.data.name = null;

  emitRoomState(roomCode);

  console.log(
    `Kullanıcı odadan çıkarıldı: ${roomCode} - ${removedParticipant.name} - Sebep: ${reason}`
  );
}

/*
  Her yeni Socket.IO bağlantısında bu callback çalışır.
  Her tarayıcı sekmesi ayrı bir socket bağlantısı olarak düşünülebilir.
*/
io.on("connection", (socket) => {
  console.log("Yeni kullanıcı bağlandı:", socket.id);

  /*
    create_room:
    Kullanıcı yeni oda oluşturmak istediğinde çalışır.
    Odayı oluşturan kişi otomatik olarak Scrum Master olur.
  */
  socket.on("create_room", (payload) => {
    const name = payload?.name;
    const nameError = validateName(name);

    if (nameError) {
      emitSocketError(socket, nameError);
      ;
      return;
    }

    const roomCode = generateRoomCode();
    const trimmedName = name.trim();

    const room = {
      code: roomCode,
      topic: "",
      masterSocketId: socket.id,
      participants: [
        {
          socketId: socket.id,
          name: trimmedName,
          vote: null,
          joinedAt: Date.now()
        }
      ],
      votesRevealed: false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    rooms.set(roomCode, room);

    /*
      socket.join(roomCode):
      Socket.IO tarafında kullanıcıyı ilgili odaya alır.
      Böylece io.to(roomCode).emit(...) ile sadece bu odadakilere mesaj gider.
    */
    socket.join(roomCode);

    /*
      socket.data:
      Bu socket'e ait küçük bilgileri saklamak için kullanılır.
      İleride disconnect/leave_room işlemlerinde işimize yarayacak.
    */
    socket.data.roomCode = roomCode;
    socket.data.name = trimmedName;

    socket.emit("room_created", {
      roomCode,
      isMaster: true
    });

    emitRoomState(roomCode);

    console.log(`Oda oluşturuldu: ${roomCode} - Master: ${trimmedName}`);
  });

  /*
    join_room:
    Kullanıcı var olan bir odaya oda kodu ile katılmak istediğinde çalışır.
  */
  socket.on("join_room", (payload) => {
    const name = payload?.name;
    const roomCode = payload?.roomCode;

    const nameError = validateName(name);

    if (nameError) {
      emitSocketError(socket, nameError);
      return;
    }

    const roomCodeError = validateRoomCode(roomCode);

    if (roomCodeError) {
      emitSocketError(socket, roomCodeError);
      return;
    }

    const normalizedRoomCode = normalizeRoomCode(roomCode);
    const room = rooms.get(normalizedRoomCode);

    if (!room) {
      emitSocketError(socket, "ROOM_NOT_FOUND");
      return;
    }

    const trimmedName = name.trim();

    /*
      Aynı socket zaten bu odadaysa tekrar eklemiyoruz.
      Bu basit kontrol duplicate participant oluşmasını engeller.
    */
    const existingParticipant = room.participants.find(
      (participant) => participant.socketId === socket.id
    );

    if (!existingParticipant) {
      room.participants.push({
        socketId: socket.id,
        name: trimmedName,
        vote: null,
        joinedAt: Date.now()
      });
    }

    room.updatedAt = Date.now();

    socket.join(normalizedRoomCode);
    socket.data.roomCode = normalizedRoomCode;
    socket.data.name = trimmedName;

    socket.emit("room_joined", {
      roomCode: normalizedRoomCode,
      isMaster: socket.id === room.masterSocketId
    });

    emitRoomState(normalizedRoomCode);

    console.log(`Odaya katıldı: ${normalizedRoomCode} - Kullanıcı: ${trimmedName}`);
  });

  /*
  cast_vote:
  Kullanıcı bir kart seçtiğinde çalışır.
  Oy değeri server tarafında doğrulanır ve room state içinde saklanır.

  Not:
  Kullanıcı oylar açılmadan önce oyunu değiştirebilir.
  Yeni oy eski oyun üzerine yazılır.
*/
socket.on("cast_vote", (payload) => {
  const roomCode = normalizeRoomCode(payload?.roomCode);
  const vote = payload?.vote;

  const roomCodeError = validateRoomCode(roomCode);

  if (roomCodeError) {
    emitSocketError(socket, roomCodeError);
    return;
  }

  const voteError = validateVote(vote);

  if (voteError) {
    emitSocketError(socket, voteError);
    return;
  }

  const room = rooms.get(roomCode);

  if (!room) {
    emitSocketError(socket, "ROOM_NOT_FOUND");
    return;
  }

  if (room.votesRevealed) {
    emitSocketError(socket, "VOTES_ALREADY_REVEALED");
    return;
  }

  const participant = room.participants.find(
    (participant) => participant.socketId === socket.id
  );

  if (!participant) {
    emitSocketError(socket, "PARTICIPANT_NOT_FOUND");
    return;
  }

  participant.vote = vote;
  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  console.log(`Oy verildi: ${roomCode} - ${participant.name}: ${vote}`);
});

/*
  reveal_votes:
  Scrum Master oyları açmak istediğinde çalışır.

  Bu işlem sonucunda votesRevealed true olur.
  getPublicRoomState fonksiyonu da artık gerçek vote değerlerini client'a gönderir.
*/
socket.on("reveal_votes", (payload) => {
  const roomCode = normalizeRoomCode(payload?.roomCode);

  const roomCodeError = validateRoomCode(roomCode);

  if (roomCodeError) {
    emitSocketError(socket, roomCodeError);
    return;
  }

  const room = rooms.get(roomCode);

  if (!room) {
    emitSocketError(socket, "ROOM_NOT_FOUND");
    return;
  }

  if (!isRoomMaster(socket, room)) {
    emitSocketError(socket, "ONLY_MASTER_CAN_REVEAL");
    return; 
  }

  room.votesRevealed = true;
  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  console.log(`Oylar açıldı: ${roomCode}`);
});

/*
  reset_votes:
  Scrum Master yeni bir tahmin turu başlatmak istediğinde çalışır.

  Bu işlem:
  - Tüm kullanıcıların oylarını temizler.
  - votesRevealed değerini false yapar.
  - Katılımcı listesini korur.
  - Oda başlığını korur.
*/
socket.on("reset_votes", (payload) => {
  const roomCode = normalizeRoomCode(payload?.roomCode);

  const roomCodeError = validateRoomCode(roomCode);

  if (roomCodeError) {
    emitSocketError(socket, roomCodeError);
    return;
  }

  const room = rooms.get(roomCode);

  if (!room) {
    emitSocketError(socket, "ROOM_NOT_FOUND");
    return;
  }

  if (!isRoomMaster(socket, room)) {
    emitSocketError(socket, "ONLY_MASTER_CAN_RESET");
    return;
}

  room.participants = room.participants.map((participant) => ({
    ...participant,
    vote: null
  }));

  room.votesRevealed = false;
  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  console.log(`Oylar sıfırlandı: ${roomCode}`);
});

/*
  update_topic:
  Scrum Master tahmin edilen iş başlığını değiştirmek istediğinde çalışır.

  Bu işlem sadece Scrum Master tarafından yapılabilir.
  Başlık değişince güncel room state tüm odaya gönderilir.
*/
socket.on("update_topic", (payload) => {
  const roomCode = normalizeRoomCode(payload?.roomCode);
  const topic = payload?.topic ?? "";

  const roomCodeError = validateRoomCode(roomCode);

  if (roomCodeError) {
    emitSocketError(socket, roomCodeError);
    return;
  }

  const topicError = validateTopic(topic);

  if (topicError) {
    emitSocketError(socket, topicError);
    return;
  }


  const room = rooms.get(roomCode);

  if (!room) {
    emitSocketError(socket, "ROOM_NOT_FOUND");
    return;
  }

  if (!isRoomMaster(socket, room)) {
    emitSocketError(socket, "ONLY_MASTER_CAN_UPDATE_TOPIC");
    return;
  }

  room.topic = topic.trim();
  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  console.log(`Tahmin başlığı güncellendi: ${roomCode} - ${room.topic || "(boş)"}`);
});

/*
  transfer_master:
  Mevcut Scrum Master, Scrum Master rolünü odadaki başka bir katılımcıya devredebilir.

  Kurallar:
  - Sadece mevcut Scrum Master bu işlemi yapabilir.
  - Aynı anda sadece 1 Scrum Master olur.
  - Yeni Master atanırsa eski Master otomatik Katılımcı olur.
*/
socket.on("transfer_master", (payload) => {
  const roomCode = normalizeRoomCode(payload?.roomCode);
  const targetSocketId = payload?.targetSocketId;

  const roomCodeError = validateRoomCode(roomCode);

  if (roomCodeError) {
    emitSocketError(socket, roomCodeError);
    return;
  }

  if (typeof targetSocketId !== "string" || !targetSocketId.trim()) {
    emitSocketError(socket, "INVALID_MASTER_TARGET");
    return;
  }


  const room = rooms.get(roomCode);

  if (!room) {
    emitSocketError(socket, "ROOM_NOT_FOUND");
    return;
  }

  if (!isRoomMaster(socket, room)) {
    emitSocketError(socket, "ONLY_MASTER_CAN_TRANSFER");
    return;
  }

  if (targetSocketId === socket.id) {
    emitSocketError(socket, "ALREADY_MASTER");
    return;
  }

  const targetParticipant = room.participants.find(
    (participant) => participant.socketId === targetSocketId
  );

  if (!targetParticipant) {
    emitSocketError(socket, "TARGET_USER_NOT_FOUND");
    return;
  }

  room.masterSocketId = targetParticipant.socketId;
  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  console.log(
    `Scrum Master devredildi: ${roomCode} - Yeni Master: ${targetParticipant.name}`
  );
});

/*
  leave_room:
  Kullanıcı bilinçli şekilde "Odadan Ayrıl" butonuna bastığında çalışır.
*/
socket.on("leave_room", (payload) => {
  console.log("leave_room event geldi:", socket.id, payload);
  const requestedRoomCode = normalizeRoomCode(payload?.roomCode || socket.data.roomCode);

  if (!socket.data.roomCode) {
    emitSocketError(socket, "ALREADY_NOT_IN_ROOM");
    return;
  }

  if (requestedRoomCode !== socket.data.roomCode) {
    emitSocketError(socket, "NOT_ALLOWED_TO_LEAVE_ROOM");
    return;
  }

  socket.emit("left_room", {
    roomCode: socket.data.roomCode
  });

  removeSocketFromRoom(socket, "manual_leave");
});

  /*
    disconnect:
    Kullanıcı sekmeyi kapatırsa, interneti koparsa veya socket bağlantısı düşerse çalışır.
    Bu durumda kullanıcı odadan temizlenir.
  */
  socket.on("disconnect", () => {
    removeSocketFromRoom(socket, "disconnect");
    console.log("Kullanıcı bağlantısı koptu:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server çalışıyor: http://localhost:${PORT}`);
});