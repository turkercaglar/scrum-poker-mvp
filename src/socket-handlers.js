const {
  normalizeRoomCode,
  validateName,
  validateRoomCode,
  validateVote,
  validateTopic
} = require("./validators");

const {
  generateRoomCode,
  createRoom,
  createParticipant
} = require("./rooms");

const {
  isRoomMaster,
  removeSocketFromRoom
} = require("./room-lifecycle");

const {
  findParticipant,
  castVote,
  revealVotes,
  resetVotes,
  updateTopic,
  transferMaster
} = require("./room-actions");

function emitSocketError(socket, code) {
  socket.emit("error_message", {
    code
  });
}

function registerSocketHandlers(io, rooms, emitRoomState) {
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
      
      const trimmedName = name.trim();
      const roomCode = generateRoomCode(rooms);
      const room = createRoom(roomCode, socket.id, name);
  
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
        room.participants.push(createParticipant(socket.id, name));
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
  
    const participant = castVote(room, socket.id, vote);
  
    if (!participant) {
      emitSocketError(socket, "PARTICIPANT_NOT_FOUND");
      return;
    }
  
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
  
    revealVotes(room);
  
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
  
    resetVotes(room);
  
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
  
    updateTopic(room, topic);
  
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
  
    const targetParticipant = transferMaster(room, targetSocketId);
  
    if (!targetParticipant) {
      emitSocketError(socket, "TARGET_USER_NOT_FOUND");
      return;
    }
  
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
  
    removeSocketFromRoom({
      socket,
      rooms,
      emitRoomState,
      reason: "manual_leave"
    });
  });
  
    /*
      disconnect:
      Kullanıcı sekmeyi kapatırsa, interneti koparsa veya socket bağlantısı düşerse çalışır.
      Bu durumda kullanıcı odadan temizlenir.
    */
    socket.on("disconnect", () => {
      removeSocketFromRoom({
        socket,
        rooms,
        emitRoomState,
        reason: "disconnect"
      });
      console.log("Kullanıcı bağlantısı koptu:", socket.id);
    });
  });
  };


module.exports = {
  registerSocketHandlers
};