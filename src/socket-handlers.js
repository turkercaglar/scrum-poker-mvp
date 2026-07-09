const {
  generateRoomCode,
  createParticipant,
  createRoom
} = require("./rooms");

const {
  normalizeRoomCode,
  validateName,
  validateRoomCode,
  validateVote,
  validateTopic
} = require("./validators");

const {
  castVote,
  revealVotes,
  resetVotes,
  updateTopic,
  transferMaster
} = require("./room-actions");

const {
  isRoomMaster,
  findParticipantBySocketId,
  findParticipantByParticipantId,
  reconnectParticipant,
  removeSocketFromRoom
} = require("./room-lifecycle");

function emitSocketError(socket, code) {
  socket.emit("error_message", { code });
}

function normalizePayload(payload) {
  if (payload && typeof payload === "object") {
    return payload;
  }

  return {};
}

function getParticipantId(payload, socket) {
  const participantId = String(payload.participantId || "").trim();

  if (participantId) {
    return participantId.slice(0, 120);
  }

  return socket.id;
}

function findSingleDisconnectedParticipantByName(room, name) {
  const matchingParticipants = room.participants.filter(
    (participant) =>
      participant.name === name &&
      participant.disconnectedAt
  );

  if (matchingParticipants.length !== 1) {
    return null;
  }

  return matchingParticipants[0];
}

function registerSocketHandlers(io, rooms, emitRoomState) {
  io.on("connection", (socket) => {
    socket.on("create_room", (payload) => {
      const data = normalizePayload(payload);
      const name = String(data.name || "");
      const nameError = validateName(name);

      if (nameError) {
        emitSocketError(socket, nameError);
        return;
      }

      if (socket.data.roomCode) {
        removeSocketFromRoom({
          socket,
          rooms,
          emitRoomState,
          reason: "create_new_room",
          immediate: true
        });
      }

      const trimmedName = name.trim();
      const participantId = getParticipantId(data, socket);
      const roomCode = generateRoomCode(rooms);

      const room = createRoom({
        roomCode,
        masterSocketId: socket.id,
        masterName: trimmedName,
        masterParticipantId: participantId
      });

      rooms.set(roomCode, room);

      socket.join(roomCode);

      socket.data.roomCode = roomCode;
      socket.data.name = trimmedName;
      socket.data.participantId = participantId;

      socket.emit("room_created", {
        roomCode,
        participantId
      });

      emitRoomState(roomCode);

      console.log(`Oda oluşturuldu: ${roomCode} - Yönetici: ${trimmedName}`);
    });

    socket.on("join_room", (payload) => {
      const data = normalizePayload(payload);
      const name = String(data.name || "");
      const roomCode = normalizeRoomCode(data.roomCode);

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

      const room = rooms.get(roomCode);

      if (!room) {
        emitSocketError(socket, "ROOM_NOT_FOUND");
        return;
      }

      if (socket.data.roomCode && socket.data.roomCode !== roomCode) {
        removeSocketFromRoom({
          socket,
          rooms,
          emitRoomState,
          reason: "join_other_room",
          immediate: true
        });
      }

      const trimmedName = name.trim();
      const participantId = getParticipantId(data, socket);

      const existingParticipant = findParticipantByParticipantId(
        room,
        participantId
      );

      if (existingParticipant) {
        existingParticipant.name = trimmedName;

        reconnectParticipant({
          socket,
          room,
          participant: existingParticipant,
          roomCode
        });

        socket.emit("room_joined", {
          roomCode,
          participantId
        });

        emitRoomState(roomCode);

        console.log(`Kullanıcı yeniden bağlandı: ${trimmedName} - Oda: ${roomCode}`);

        return;
      }

      const existingSocketParticipant = findParticipantBySocketId(room, socket.id);

      if (existingSocketParticipant) {
        const previousParticipantId = existingSocketParticipant.participantId;

        existingSocketParticipant.participantId = participantId;
        existingSocketParticipant.name = trimmedName;

        if (room.masterParticipantId === previousParticipantId) {
          room.masterParticipantId = participantId;
        }

        reconnectParticipant({
          socket,
          room,
          participant: existingSocketParticipant,
          roomCode
        });

        socket.emit("room_joined", {
          roomCode,
          participantId
        });

        emitRoomState(roomCode);

        console.log(`Kullanıcı socket üzerinden güncellendi: ${trimmedName} - Oda: ${roomCode}`);

        return;
      }

      const disconnectedParticipant = findSingleDisconnectedParticipantByName(
        room,
        trimmedName
      );

      if (disconnectedParticipant) {
        const previousParticipantId = disconnectedParticipant.participantId;

        disconnectedParticipant.participantId = participantId;
        disconnectedParticipant.name = trimmedName;

        if (room.masterParticipantId === previousParticipantId) {
          room.masterParticipantId = participantId;
        }

        reconnectParticipant({
          socket,
          room,
          participant: disconnectedParticipant,
          roomCode
        });

        socket.emit("room_joined", {
          roomCode,
          participantId
        });

        emitRoomState(roomCode);

        console.log(`Kullanıcı isim eşleşmesiyle yeniden bağlandı: ${trimmedName} - Oda: ${roomCode}`);

        return;
      }

      const participant = createParticipant({
        socketId: socket.id,
        participantId,
        name: trimmedName
      });

      room.participants.push(participant);
      room.updatedAt = Date.now();

      socket.join(roomCode);

      socket.data.roomCode = roomCode;
      socket.data.name = trimmedName;
      socket.data.participantId = participantId;

      socket.emit("room_joined", {
        roomCode,
        participantId
      });

      emitRoomState(roomCode);

      console.log(`Kullanıcı katıldı: ${trimmedName} - Oda: ${roomCode}`);
    });

    socket.on("cast_vote", (payload) => {
  const data =
    typeof payload === "string"
      ? { vote: payload }
      : normalizePayload(payload);

  const vote = data.vote;

  const roomCode = socket.data.roomCode;
  const room = rooms.get(roomCode);

  if (!room) {
    emitSocketError(socket, "ROOM_NOT_FOUND");
    return;
  }

  const voteError = validateVote(vote);

  if (voteError) {
    emitSocketError(socket, voteError);
    return;
  }

  if (room.votesRevealed) {
    emitSocketError(socket, "VOTES_ALREADY_REVEALED");
    return;
  }

  const participant = castVote(
    room,
    socket.data.participantId || socket.id,
    vote
  );

  if (!participant) {
    emitSocketError(socket, "PARTICIPANT_NOT_FOUND");
    return;
  }

  emitRoomState(roomCode);

  console.log(`Oy verildi: ${participant.name} - ${vote}`);
});

    socket.on("reveal_votes", () => {
      const roomCode = socket.data.roomCode;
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
    });

    socket.on("reset_votes", () => {
      const roomCode = socket.data.roomCode;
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
    });

    socket.on("update_topic", (payload) => {
      const data =
        typeof payload === "string"
          ? { topic: payload }
          : normalizePayload(payload);

      const topic = String(data.topic || "");
      const roomCode = socket.data.roomCode;
      const room = rooms.get(roomCode);

      if (!room) {
        emitSocketError(socket, "ROOM_NOT_FOUND");
        return;
      }

      if (!isRoomMaster(socket, room)) {
        emitSocketError(socket, "ONLY_MASTER_CAN_UPDATE_TOPIC");
        return;
      }

      const topicError = validateTopic(topic);

      if (topicError) {
        emitSocketError(socket, topicError);
        return;
      }

      updateTopic(room, topic);
      emitRoomState(roomCode);
    });

    socket.on("transfer_master", (payload) => {
      const data =
        typeof payload === "string"
          ? { targetSocketId: payload }
          : normalizePayload(payload);

      const targetIdentifier =
        data.targetParticipantId ||
        data.targetSocketId ||
        data.socketId;

      const roomCode = socket.data.roomCode;
      const room = rooms.get(roomCode);

      if (!room) {
        emitSocketError(socket, "ROOM_NOT_FOUND");
        return;
      }

      if (!isRoomMaster(socket, room)) {
        emitSocketError(socket, "ONLY_MASTER_CAN_TRANSFER");
        return;
      }

      const targetParticipant = transferMaster(room, targetIdentifier);

      if (!targetParticipant) {
        emitSocketError(socket, "PARTICIPANT_NOT_FOUND");
        return;
      }

      emitRoomState(roomCode);

      console.log(`Yönetici devredildi: ${targetParticipant.name}`);
    });

    socket.on("leave_room", () => {
      removeSocketFromRoom({
        socket,
        rooms,
        emitRoomState,
        reason: "manual_leave",
        immediate: true
      });

      socket.emit("left_room");
    });

    socket.on("disconnect", () => {
      removeSocketFromRoom({
        socket,
        rooms,
        emitRoomState,
        reason: "disconnect",
        immediate: false
      });
    });
  });
}

module.exports = {
  registerSocketHandlers
};