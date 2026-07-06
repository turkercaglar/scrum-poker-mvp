const {
  ROOM_CODE_LENGTH,
  VALID_VOTES,
  MAX_TOPIC_LENGTH
} = require("./constants");

function normalizeRoomCode(roomCode) {
  return String(roomCode || "")
    .trim()
    .toUpperCase();
}

function validateName(name) {
  if (typeof name !== "string" || name.trim().length === 0) {
    return "NAME_REQUIRED";
  }

  if (name.trim().length > 24) {
    return "NAME_TOO_LONG";
  }

  return null;
}

function validateRoomCode(roomCode) {
  const normalizedRoomCode = normalizeRoomCode(roomCode);

  if (!normalizedRoomCode) {
    return "ROOM_CODE_REQUIRED";
  }

  if (normalizedRoomCode.length !== ROOM_CODE_LENGTH) {
    return "ROOM_CODE_LENGTH";
  }

  if (!/^[A-Z0-9]+$/.test(normalizedRoomCode)) {
    return "ROOM_CODE_INVALID";
  }

  return null;
}

function validateVote(vote) {
  if (!VALID_VOTES.includes(vote)) {
    return "INVALID_VOTE";
  }

  return null;
}

function validateTopic(topic) {
  if (typeof topic !== "string") {
    return "TOPIC_INVALID";
  }

  if (topic.trim().length > MAX_TOPIC_LENGTH) {
    return "TOPIC_TOO_LONG";
  }

  return null;
}

module.exports = {
  normalizeRoomCode,
  validateName,
  validateRoomCode,
  validateVote,
  validateTopic
};