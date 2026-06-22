const path = require("path");
const http = require("http");
const express = require("express");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const rooms = new Map();

app.use(express.static(path.join(__dirname, "public")));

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

function normalizeRoomCode(roomCode) {
  if (typeof roomCode !== "string") {
    return "";
  }

  return roomCode.trim().toUpperCase();
}

function validateName(name) {
  if (typeof name !== "string") {
    return "İsim geçerli olmalıdır.";
  }

  const trimmedName = name.trim();

  if (!trimmedName) {
    return "İsim boş olamaz.";
  }

  if (trimmedName.length > 24) {
    return "İsim en fazla 24 karakter olabilir.";
  }

  return null;
}

function validateRoomCode(roomCode) {
  const normalizedRoomCode = normalizeRoomCode(roomCode);

  if (!normalizedRoomCode) {
    return "Oda kodu boş olamaz.";
  }

  if (normalizedRoomCode.length !== ROOM_CODE_LENGTH) {
    return "Oda kodu 6 karakter olmalıdır.";
  }

  const isAlphaNumeric = /^[A-Z0-9]+$/.test(normalizedRoomCode);

  if (!isAlphaNumeric) {
    return "Oda kodu geçersiz karakter içeriyor.";
  }

  return null;
}

function getPublicRoomState(room) {
  return {
    code: room.code,
    topic: room.topic,
    votesRevealed: room.votesRevealed,
    voteSummary: null,
    voteProgress: {
      votedCount: room.participants.filter((participant) => participant.vote).length,
      totalCount: room.participants.length
    },
    participants: room.participants.map((participant) => ({
      socketId: participant.socketId,
      name: participant.name,
      isMaster: participant.socketId === room.masterSocketId,
      hasVoted: Boolean(participant.vote),
      vote: null
    }))
  };
}

function emitRoomState(roomCode) {
  const room = rooms.get(roomCode);

  if (!room) {
    return;
  }

  io.to(roomCode).emit("room_state", getPublicRoomState(room));
}

io.on("connection", (socket) => {
  console.log("Yeni kullanıcı bağlandı:", socket.id);

  socket.on("create_room", (payload) => {
    const name = payload?.name;
    const nameError = validateName(name);

    if (nameError) {
      socket.emit("error_message", {
        message: nameError
      });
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

    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.name = trimmedName;

    socket.emit("room_created", {
      roomCode,
      isMaster: true
    });

    emitRoomState(roomCode);

    console.log(`Oda oluşturuldu: ${roomCode} - Master: ${trimmedName}`);
  });

  socket.on("join_room", (payload) => {
    const name = payload?.name;
    const roomCode = payload?.roomCode;

    const nameError = validateName(name);

    if (nameError) {
      socket.emit("error_message", {
        message: nameError
      });
      return;
    }

    const roomCodeError = validateRoomCode(roomCode);

    if (roomCodeError) {
      socket.emit("error_message", {
        message: roomCodeError
      });
      return;
    }

    const normalizedRoomCode = normalizeRoomCode(roomCode);
    const room = rooms.get(normalizedRoomCode);

    if (!room) {
      socket.emit("error_message", {
        message: "Oda bulunamadı."
      });
      return;
    }

    const trimmedName = name.trim();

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

  socket.on("disconnect", () => {
    console.log("Kullanıcı ayrıldı:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server çalışıyor: http://localhost:${PORT}`);
});