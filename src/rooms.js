const {
  ROOM_CODE_LENGTH,
  ROOM_CODE_CHARS
} = require("./constants");

function generateRoomCode(existingRooms) {
  let code = "";

  do {
    code = "";

    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      const randomIndex = Math.floor(Math.random() * ROOM_CODE_CHARS.length);
      code += ROOM_CODE_CHARS[randomIndex];
    }
  } while (existingRooms.has(code));

  return code;
}

function createParticipant(socketIdOrOptions, name) {
  const options =
    typeof socketIdOrOptions === "object"
      ? socketIdOrOptions
      : {
          socketId: socketIdOrOptions,
          participantId: socketIdOrOptions,
          name
        };

  return {
    participantId: options.participantId || options.socketId,
    socketId: options.socketId,
    name: options.name.trim(),
    vote: null,
    joinedAt: Date.now(),
    disconnectedAt: null,
    reconnectTimeoutId: null
  };
}

function createRoom(roomCodeOrOptions, masterSocketId, masterName, masterParticipantId) {
  const options =
    typeof roomCodeOrOptions === "object"
      ? roomCodeOrOptions
      : {
          roomCode: roomCodeOrOptions,
          masterSocketId,
          masterName,
          masterParticipantId
        };

  const participant = createParticipant({
    socketId: options.masterSocketId,
    participantId: options.masterParticipantId || options.masterSocketId,
    name: options.masterName
  });

  return {
    code: options.roomCode,
    topic: "",
    masterSocketId: options.masterSocketId,
    masterParticipantId: participant.participantId,
    participants: [participant],
    votesRevealed: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

module.exports = {
  generateRoomCode,
  createParticipant,
  createRoom
};