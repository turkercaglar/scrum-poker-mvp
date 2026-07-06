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

function createParticipant(socketId, name) {
  return {
    socketId,
    name: name.trim(),
    vote: null,
    joinedAt: Date.now()
  };
}

function createRoom(roomCode, masterSocketId, masterName) {
  return {
    code: roomCode,
    topic: "",
    masterSocketId,
    participants: [
      createParticipant(masterSocketId, masterName)
    ],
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