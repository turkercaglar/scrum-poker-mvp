import {
  VALID_VOTES,
  ROOM_CODE_LENGTH,
  ROOM_CODE_CHARS
} from "./constants.js";

export function generateRoomCode(existingRooms) {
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

export function getParticipantId(payload, connectionId) {
  const participantId = String(payload.participantId || "").trim();

  if (participantId) {
    return participantId.slice(0, 120);
  }

  return connectionId;
}

export function createParticipant({ connectionId, participantId, name }) {
  return {
    socketId: connectionId,
    participantId,
    name: name.trim(),
    vote: null,
    joinedAt: Date.now(),
    disconnectedAt: null,
    reconnectTimeoutId: null
  };
}

export function createRoom({ roomCode, masterConnectionId, masterParticipantId, masterName }) {
  const participant = createParticipant({
    connectionId: masterConnectionId,
    participantId: masterParticipantId,
    name: masterName
  });

  return {
    code: roomCode,
    topic: "",
    masterSocketId: masterConnectionId,
    masterParticipantId,
    participants: [participant],
    votesRevealed: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

export function findParticipant(room, identifier) {
  return room.participants.find(
    (participant) =>
      participant.participantId === identifier ||
      participant.socketId === identifier
  );
}

export function findParticipantByParticipantId(room, participantId) {
  return room.participants.find(
    (participant) => participant.participantId === participantId
  );
}

export function findParticipantBySocketId(room, socketId) {
  return room.participants.find(
    (participant) => participant.socketId === socketId
  );
}

export function isRoomMaster(connectionData, room) {
  if (!connectionData || !room) {
    return false;
  }

  return (
    room.masterParticipantId === connectionData.participantId ||
    room.masterSocketId === connectionData.connectionId
  );
}

export function getVoteSummary(room) {
  const summary = {};

  for (const vote of VALID_VOTES) {
    summary[vote] = 0;
  }

  for (const participant of room.participants) {
    if (participant.vote) {
      summary[participant.vote] += 1;
    }
  }

  return summary;
}

export function getPublicRoomState(room) {
  const participants = room.participants.map((participant) => ({
    participantId: participant.participantId,
    socketId: participant.socketId,
    name: participant.name,
    isMaster: participant.participantId === room.masterParticipantId,
    isConnected: !participant.disconnectedAt,
    hasVoted: Boolean(participant.vote),
    vote: room.votesRevealed ? participant.vote : null
  }));

  const votedCount = participants.filter(
    (participant) => participant.hasVoted
  ).length;

  return {
    code: room.code,
    topic: room.topic,
    votesRevealed: room.votesRevealed,
    voteSummary: room.votesRevealed ? getVoteSummary(room) : null,
    voteProgress: {
      votedCount,
      totalCount: participants.length
    },
    participants
  };
}

export function clearReconnectTimeout(participant) {
  if (participant && participant.reconnectTimeoutId) {
    clearTimeout(participant.reconnectTimeoutId);
    participant.reconnectTimeoutId = null;
  }
}
