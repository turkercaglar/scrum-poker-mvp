const RECONNECT_GRACE_MS = 30 * 1000;

function isRoomMaster(socket, room) {
  if (!room) {
    return false;
  }

  if (room.masterParticipantId && socket.data.participantId) {
    return room.masterParticipantId === socket.data.participantId;
  }

  return room.masterSocketId === socket.id;
}

function findParticipantBySocketId(room, socketId) {
  return room.participants.find(
    (participant) => participant.socketId === socketId
  );
}

function findParticipantByParticipantId(room, participantId) {
  return room.participants.find(
    (participant) => participant.participantId === participantId
  );
}

function clearReconnectTimeout(participant) {
  if (participant && participant.reconnectTimeoutId) {
    clearTimeout(participant.reconnectTimeoutId);
    participant.reconnectTimeoutId = null;
  }
}

function getNextMaster(room) {
  return (
    room.participants.find((participant) => !participant.disconnectedAt) ||
    room.participants[0] ||
    null
  );
}

function assignNewMasterIfNeeded(room, removedParticipant) {
  const removedParticipantId = removedParticipant.participantId;
  const removedSocketId = removedParticipant.socketId;

  const removedUserWasMaster =
    room.masterParticipantId === removedParticipantId ||
    room.masterSocketId === removedSocketId;

  if (!removedUserWasMaster) {
    return;
  }

  const nextMaster = getNextMaster(room);

  room.masterParticipantId = nextMaster ? nextMaster.participantId : null;
  room.masterSocketId = nextMaster ? nextMaster.socketId : null;
}

function clearSocketRoomData(socket) {
  socket.data.roomCode = null;
  socket.data.name = null;
  socket.data.participantId = null;
}

function removeParticipantFromRoom({
  room,
  rooms,
  roomCode,
  participant,
  emitRoomState,
  reason = "unknown"
}) {
  const participantIndex = room.participants.findIndex(
    (currentParticipant) =>
      currentParticipant.participantId === participant.participantId
  );

  if (participantIndex === -1) {
    return null;
  }

  const [removedParticipant] = room.participants.splice(participantIndex, 1);

  clearReconnectTimeout(removedParticipant);

  if (room.participants.length === 0) {
    rooms.delete(roomCode);

    return {
      roomCode,
      removedParticipant,
      roomDeleted: true,
      reason
    };
  }

  assignNewMasterIfNeeded(room, removedParticipant);

  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  return {
    roomCode,
    removedParticipant,
    roomDeleted: false,
    reason
  };
}

function reconnectParticipant({
  socket,
  room,
  participant,
  roomCode
}) {
  clearReconnectTimeout(participant);

  participant.socketId = socket.id;
  participant.disconnectedAt = null;
  participant.reconnectTimeoutId = null;

  if (room.masterParticipantId === participant.participantId) {
    room.masterSocketId = socket.id;
  }

  room.updatedAt = Date.now();

  socket.join(roomCode);

  socket.data.roomCode = roomCode;
  socket.data.name = participant.name;
  socket.data.participantId = participant.participantId;
}

function removeSocketFromRoom({
  socket,
  rooms,
  emitRoomState,
  reason = "unknown",
  immediate = false
}) {
  const roomCode = socket.data.roomCode;

  if (!roomCode) {
    return null;
  }

  const room = rooms.get(roomCode);

  if (!room) {
    clearSocketRoomData(socket);
    return null;
  }

  const participant = findParticipantBySocketId(room, socket.id);

  if (!participant) {
    socket.leave(roomCode);
    clearSocketRoomData(socket);
    return null;
  }

  if (participant.socketId !== socket.id) {
    clearSocketRoomData(socket);
    return null;
  }

  socket.leave(roomCode);

  if (immediate) {
    const result = removeParticipantFromRoom({
      room,
      rooms,
      roomCode,
      participant,
      emitRoomState,
      reason
    });

    clearSocketRoomData(socket);

    return result;
  }

  participant.disconnectedAt = Date.now();

  clearReconnectTimeout(participant);

  participant.reconnectTimeoutId = setTimeout(() => {
    const latestRoom = rooms.get(roomCode);

    if (!latestRoom) {
      return;
    }

    const latestParticipant = findParticipantByParticipantId(
      latestRoom,
      participant.participantId
    );

    if (!latestParticipant) {
      return;
    }

    if (!latestParticipant.disconnectedAt) {
      return;
    }

    if (latestParticipant.socketId !== socket.id) {
      return;
    }

    removeParticipantFromRoom({
      room: latestRoom,
      rooms,
      roomCode,
      participant: latestParticipant,
      emitRoomState,
      reason: "reconnect_timeout"
    });
  }, RECONNECT_GRACE_MS);

  room.updatedAt = Date.now();

  emitRoomState(roomCode);

  clearSocketRoomData(socket);

  return {
    roomCode,
    removedParticipant: participant,
    roomDeleted: false,
    scheduledRemoval: true,
    reason
  };
}

module.exports = {
  isRoomMaster,
  findParticipantBySocketId,
  findParticipantByParticipantId,
  reconnectParticipant,
  removeSocketFromRoom
};