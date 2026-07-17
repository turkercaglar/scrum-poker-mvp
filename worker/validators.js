import { ROOM_CODE_LENGTH, VALID_VOTES } from "./constants.js";

export function normalizePayload(payload) {
  if (payload && typeof payload === "object") {
    return payload;
  }

  return {};
}

export function normalizeRoomCode(roomCode) {
  return String(roomCode || "")
    .trim()
    .toUpperCase();
}

export function validateName(name) {
  if (typeof name !== "string" || name.trim().length === 0) {
    return "NAME_REQUIRED";
  }

  if (name.trim().length > 24) {
    return "NAME_TOO_LONG";
  }

  return null;
}

export function validateRoomCode(roomCode) {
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

export function validateVote(vote) {
  if (!VALID_VOTES.includes(vote)) {
    return "INVALID_VOTE";
  }

  return null;
}

export function validateTopic(topic) {
  if (typeof topic !== "string") {
    return "TOPIC_INVALID";
  }

  if (topic.trim().length > 80) {
    return "TOPIC_TOO_LONG";
  }

  return null;
}
